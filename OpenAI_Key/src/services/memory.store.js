import mongoose from "mongoose";
import Memory from "../models/memory.model.js";

const validateUserId = (userId) => {
  if (!userId) {
    throw new Error("Authenticated user ID is required");
  }
};

const escapeRegex = (text) => {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};


const getActiveMemoryFilter = (userId) => ({
  userId,
  $or: [
    // Permanent memories and legacy records.
    {
      memoryType: { $ne: "temporary" }
    },

    // Temporary memories that have not expired.
    {
      memoryType: "temporary",
      expiresAt: { $gt: new Date() }
    }
  ]
});


// Retrieve all memories belonging to one user.

export const listMemories = async (userId) => {
  validateUserId(userId);

  return Memory.find(getActiveMemoryFilter(userId))
    .sort({ createdAt: -1 })
    .lean();
};


// Retrieve relevant memories belonging to one user.


export const getMemories = async (
  userId,
  query,
  limit = 5
) => {
  validateUserId(userId);

  if (typeof query !== "string" || !query.trim()) {
    return [];
  }

  const memories = await Memory.find(
    getActiveMemoryFilter(userId)
  )
    .sort({ updatedAt: -1 })
    .lean();

  const stopWords = new Set([
    "the", "is", "are", "was", "were",
    "what", "when", "where", "which",
    "who", "why", "how", "can", "could",
    "would", "should", "do", "does",
    "did", "have", "has", "had",
    "my", "me", "i", "you", "your",
    "about", "for", "from", "with",
    "and", "but", "not", "this", "that",
    "tell", "explain", "help", "please"
  ]);

  const getKeywords = (text) => {
    return (
      text
        .toLowerCase()
        .match(/[a-z0-9]+/g)
        ?.filter(
          (word) =>
            word.length > 2 &&
            !stopWords.has(word)
        ) || []
    );
  };

  const queryKeywords = [
    ...new Set(getKeywords(query))
  ];

  if (!queryKeywords.length) {
    return [];
  }

  const importanceScores = {
    high: 6,
    medium: 4,
    low: 2
  };

  const now = Date.now();
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

  const scoredMemories = memories.map((memory) => {
    const memoryText =
      `${memory.content} ${memory.category || ""}`;

    const memoryKeywords = new Set(
      getKeywords(memoryText)
    );

    const relevanceScore = queryKeywords.reduce(
      (total, keyword) =>
        total + (memoryKeywords.has(keyword) ? 1 : 0),
      0
    );

    const importanceScore =
      importanceScores[memory.importance] ?? 4;

    const memoryDate = new Date(
      memory.updatedAt || memory.createdAt
    ).getTime();

    const ageInMs = Math.max(
      0,
      now - memoryDate
    );

    const recencyScore = Math.max(
      0,
      1 - ageInMs / THIRTY_DAYS
    );

    // Relevance has the highest influence.
    // Importance and recency break comparable relevance.
    const priorityScore =
      relevanceScore * 100 +
      importanceScore * 2 +
      recencyScore;

    return {
      ...memory,
      relevanceScore,
      priorityScore,
      memoryDate
    };
  });

  const safeLimit = Number.isInteger(limit)
    ? Math.min(Math.max(limit, 1), 20)
    : 5;

  return scoredMemories
    .filter((memory) => memory.relevanceScore > 0)
    .sort((a, b) => {
      return (
        b.priorityScore - a.priorityScore ||
        b.memoryDate - a.memoryDate
      );
    })
    .slice(0, safeLimit)
    .map(({
      relevanceScore,
      priorityScore,
      memoryDate,
      ...memory
    }) => memory);
};


const getDefaultImportance = (category, memoryType) => {
  // Temporary memories should not outrank permanent memories.
  if (memoryType === "temporary") {
    return "low";
  }

  const importanceMap = {
    personal: "high",
    profession: "high",
    skills: "high",
    experience: "high",

    learning: "medium",
    projects: "medium",
    work: "medium",

    other: "low"
  };

  return importanceMap[category] || "medium";
};

export const saveMemory = async (
  userId,
  content,
  category = "other",
  memoryKey = null,
  options = {}
) => {
  validateUserId(userId);

  if (typeof content !== "string") {
    throw new Error("Memory content must be a string");
  }

  const normalizedContent = content
    .trim()
    .replace(/\s+/g, " ");

  if (!normalizedContent) {
    return null;
  }

  const {
    memoryType = "permanent",
    expiresAt = null
  } = options;

  if (!["permanent", "temporary"].includes(memoryType)) {
    throw new Error("Invalid memory type");
  }

  const importance =
    options.importance ||
    getDefaultImportance(category, memoryType);

  if (!["high", "medium", "low"].includes(importance)) {
    throw new Error("Invalid memory importance");
  }

  let normalizedExpiry = null;

  if (memoryType === "temporary") {
    normalizedExpiry = new Date(expiresAt);

    if (
      !expiresAt ||
      Number.isNaN(normalizedExpiry.getTime()) ||
      normalizedExpiry <= new Date()
    ) {
      throw new Error(
        "Temporary memories require a future expiration date"
      );
    }
  }

  const memoryFields = {
    content: normalizedContent,
    category,
    memoryType,
    importance,
    expiresAt: normalizedExpiry
  };

  // Keyed memory upsert.
  if (memoryKey) {
    return Memory.findOneAndUpdate(
      {
        userId,
        memoryKey
      },
      {
        $set: {
          ...memoryFields,
          memoryKey
        }
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true
      }
    ).lean();
  }

  const escapedContent = escapeRegex(normalizedContent);

  const memoryTypeFilter =
    memoryType === "permanent"
      ? {
          $or: [
            { memoryType: "permanent" },
            { memoryType: { $exists: false } },
            { memoryType: null }
          ]
        }
      : {
          memoryType: "temporary"
        };

  return Memory.findOneAndUpdate(
    {
      userId,
      category,
      content: {
        $regex: `^${escapedContent}$`,
        $options: "i"
      },
      ...memoryTypeFilter
    },
    {
      $set: memoryFields,
      $setOnInsert: {
        userId
      }
    },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true
    }
  ).lean();
};


// Delete a memory using its key and matching content.
export const deleteMemory = async (
  userId,
  memoryKey,
  target
) => {
  validateUserId(userId);

  if (
    !memoryKey ||
    typeof target !== "string" ||
    !target.trim()
  ) {
    return null;
  }

  const escapedTarget = escapeRegex(target.trim());

  return Memory.findOneAndDelete({
    userId,
    memoryKey,
    content: {
      $regex: escapedTarget,
      $options: "i"
    }
  }).lean();
};

// Delete one memory using its MongoDB ID.
export const deleteMemoryById = async (
  userId,
  memoryId
) => {
  validateUserId(userId);

  if (!mongoose.isValidObjectId(memoryId)) {
    return null;
  }

  return Memory.findOneAndDelete({
    _id: memoryId,
    userId
  }).lean();
};

// Delete all memories belonging to one user.
export const deleteAllMemories = async (userId) => {
  validateUserId(userId);

  return Memory.deleteMany({ userId });
};


export const deleteMemoryByContent = async (userId, target) => {
  validateUserId(userId);

  if (typeof target !== "string" || !target.trim()) {
    return null;
  }

  const normalizedTarget = target.trim();
  const escapedTarget = escapeRegex(normalizedTarget);

  // Only search skill memories.
  // Match the complete skill name in the expected memory format.
  const matchingMemories = await Memory.find({
    userId,
    category: "skills",
    content: {
      $regex: `^I know\\s+${escapedTarget}[.!?]*$`,
      $options: "i"
    }
  })
    .select("_id")
    .limit(2)
    .lean();

  // Never guess if multiple memories match.
  if (matchingMemories.length > 1) {
    return { ambiguous: true };
  }

  // Nothing to delete.
  if (matchingMemories.length === 0) {
    return null;
  }

  // Delete only the exact matching user's memory.
  return Memory.findOneAndDelete({
    _id: matchingMemories[0]._id,
    userId,
    category: "skills"
  }).lean();
};


export const updateMemoryByCategory = async (
  userId,
  content,
  category,
  memoryKey = null
) => {
  validateUserId(userId);

  if (typeof content !== "string" || !content.trim()) {
    return null;
  }

  let existingMemories = [];

  // 1. Search by exact memory key first.
  if (memoryKey) {
    existingMemories = await Memory.find({
      userId,
      memoryKey
    })
      .select("_id")
      .limit(2)
      .lean();
  }

  // 2. If no keyed memory exists, search the exact category.
  if (existingMemories.length === 0) {
    existingMemories = await Memory.find({
      userId,
      category
    })
      .select("_id")
      .limit(2)
      .lean();
  }

  // 3. For experience only, support older records saved as "other".
  // Never select an unrelated "other" memory.
  if (
    existingMemories.length === 0 &&
    category === "experience"
  ) {
    existingMemories = await Memory.find({
      userId,
      category: "other",
      content: {
        $regex:
          /\b\d+(?:\.\d+)?\s*(?:years?|yrs?)\b.*\b(?:experience|exp)\b|\b(?:experience|exp)\b.*\b\d+(?:\.\d+)?\s*(?:years?|yrs?)\b/i
      }
    })
      .select("_id")
      .limit(2)
      .lean();
  }

  // 4. Never guess when multiple records match.
  if (existingMemories.length > 1) {
    return { ambiguous: true };
  }

  const normalizedContent = content.trim().replace(/\s+/g, " ");

  // 5. Update the single matching memory.
  if (existingMemories.length === 1) {
    return Memory.findOneAndUpdate(
      {
        _id: existingMemories[0]._id,
        userId
      },
      {
        $set: {
          content: normalizedContent,
          category,
          ...(memoryKey ? { memoryKey } : {})
        }
      },
      {
        returnDocument: "after",
        runValidators: true
      }
    ).lean();
  }

  // 6. No matching memory: create a new one.
  return saveMemory(
    userId,
    normalizedContent,
    category,
    memoryKey
  );
};


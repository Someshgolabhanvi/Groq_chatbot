import mongoose from "mongoose";
import Memory from "../models/memory.model.js";
import { generateEmbedding } from "./embedding.service.js";
import config from "../config/config.js";
import logger, {
  getSafeErrorMetadata
} from "../utils/logger.js";

const validateUserId = (userId) => {
  if (!userId) {
    throw new Error("Authenticated user ID is required");
  }
};

const escapeRegex = (text) => {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};


const getEmbeddingUpdate = async (
  content,
  existingMemory = null
) => {
  const embeddingProvider = config.embeddings.provider;
  const providerConfig = config.embeddings[embeddingProvider];

  const embeddingModel = providerConfig.model;
  const embeddingDimensions = providerConfig.dimensions;

  const hasValidEmbedding =
    Array.isArray(existingMemory?.embedding) &&
    existingMemory.embedding.length === embeddingDimensions &&
    existingMemory.embedding.every(Number.isFinite);

  // Reuse only when content, provider and model are unchanged.
  if (
    existingMemory?.content === content &&
    hasValidEmbedding &&
    existingMemory.embeddingModel === embeddingModel &&
    existingMemory.embeddingProvider === embeddingProvider
  ) {
    return {
      set: {},
      unset: {}
    };
  }

  try {
    const embedding = await generateEmbedding(content);

    return {
      set: {
        embedding,
        embeddingModel,
        embeddingProvider
      },
      unset: {}
    };
  } catch (error) {
    logger.warn(
      {
        ...getSafeErrorMetadata(error),
        embeddingProvider,
        embeddingModel
      },
      "Memory embedding generation failed; continuing without embedding"
    );

    return {
      set: {},
      unset: {
        embedding: 1,
        embeddingModel: 1,
        embeddingProvider: 1
      }
    };
  }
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


export const listMemories = async (
  userId,
  { page = 1, limit = 50 } = {}
) => {
  validateUserId(userId);

  const filter = getActiveMemoryFilter(userId);
  const skip = (page - 1) * limit;

  const [memories, total] = await Promise.all([
    Memory.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Memory.countDocuments(filter)
  ]);

  return {
    memories,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  };
};



// Retrieve relevant memories belonging to one user.




export const getMemories = async (
  userId,
  query,
  limit = 5,
  { signal } = {}
) => {
  validateUserId(userId);

  if (typeof query !== "string" || !query.trim()) {
    return [];
  }

  const normalizedQuery = query.trim();

  const safeLimit = Number.isInteger(limit)
    ? Math.min(Math.max(limit, 1), 20)
    : 5;

  const embeddingProvider = config.embeddings.provider;
  const providerConfig = config.embeddings[embeddingProvider];
  const embeddingModel = providerConfig.model;

  // Generate query embedding and retrieve keyword candidates in parallel.
  const embeddingPromise = generateEmbedding(normalizedQuery, { signal })
    .catch((error) => {
      if (!signal?.aborted) {
        logger.warn(
          getSafeErrorMetadata(error),
          "Query embedding generation failed"
        );
      }
      return null;
    });

  const memoriesPromise = Memory.find(
    getActiveMemoryFilter(userId)
  )
    .select(
      "_id content category importance updatedAt createdAt memoryType expiresAt"
    )
    .maxTimeMS(10000)
    .lean();

  const [queryEmbedding, memories] = await Promise.all([
    embeddingPromise,
    memoriesPromise
  ]);

  if (signal?.aborted) return [];

  if (!memories.length) {
    return [];
  }

  // Primary semantic retrieval using Atlas Vector Search.
  const vectorScores = new Map();

  if (queryEmbedding) {
    try {
      const vectorResults = await Memory.aggregate([
        {
          $vectorSearch: {
            index: "vector_index",
            path: "embedding",
            queryVector: queryEmbedding,
            numCandidates: 100,
            limit: 50,
            filter: {
              userId: new mongoose.Types.ObjectId(String(userId)),
              embeddingProvider: { $eq: embeddingProvider },
              embeddingModel: { $eq: embeddingModel }
            }
          }
        },
        {
          $project: {
            _id: 1,
            score: {
              $meta: "vectorSearchScore"
            }
          }
        }
      ]).option({ maxTimeMS: 5000 });

      for (const item of vectorResults) {
        vectorScores.set(String(item._id), item.score);
      }
    } catch (error) {
      logger.error(
        getSafeErrorMetadata(error),
        "Vector memory search failed"
      );
    }

    if (signal?.aborted) return [];

    // Fallback for recently saved memories not yet indexed by Atlas.
    try {
      const recentMemories = await Memory.collection
        .find({
          ...getActiveMemoryFilter(userId),
          embeddingProvider,
          embeddingModel
        })
        .project({
          _id: 1,
          embedding: 1
        })
        .sort({ updatedAt: -1 })
        .limit(50)
        .toArray();

      const cosineSimilarity = (a, b) => {
        if (
          !Array.isArray(a) ||
          !Array.isArray(b) ||
          a.length !== b.length
        ) {
          return 0;
        }

        let dotProduct = 0;
        let magnitudeA = 0;
        let magnitudeB = 0;

        for (let i = 0; i < a.length; i++) {
          dotProduct += a[i] * b[i];
          magnitudeA += a[i] * a[i];
          magnitudeB += b[i] * b[i];
        }

        const denominator =
          Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB);

        if (!denominator) return 0;

        const cosine = dotProduct / denominator;

        // Convert cosine similarity to the Atlas score scale.
        return (Math.max(-1, Math.min(1, cosine)) + 1) / 2;
      };

      for (const memory of recentMemories) {
        const id = String(memory._id);

        // Preserve Atlas scores when available.
        if (vectorScores.has(id)) continue;

        if (
          !Array.isArray(memory.embedding) ||
          memory.embedding.length !== queryEmbedding.length ||
          !memory.embedding.every(Number.isFinite)
        ) {
          continue;
        }

        vectorScores.set(
          id,
          cosineSimilarity(queryEmbedding, memory.embedding)
        );
      }
    } catch (error) {
      logger.warn(
        getSafeErrorMetadata(error),
        "Recent memory vector fallback failed"
      );
    }
  }

  if (signal?.aborted) return [];

  // Extract meaningful keywords.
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
    ...new Set(getKeywords(normalizedQuery))
  ];

  // Calculate hybrid relevance scores.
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

    const semanticScore =
      vectorScores.get(String(memory._id)) ?? 0;

    const importanceScore =
      importanceScores[memory.importance] ?? 4;

    const memoryDate = new Date(
      memory.updatedAt || memory.createdAt
    ).getTime();

    const ageInMs = Math.max(0, now - memoryDate);

    const recencyScore = Math.max(
      0,
      1 - ageInMs / THIRTY_DAYS
    );

    const priorityScore =
      relevanceScore * 50 +
      semanticScore * 100 +
      importanceScore * 2 +
      recencyScore;

    return {
      ...memory,
      relevanceScore,
      semanticScore,
      priorityScore,
      memoryDate
    };
  });

  // Return memories matching either retrieval method.
  return scoredMemories
    .filter(
      (memory) =>
        memory.relevanceScore > 0 ||
        memory.semanticScore > 0
    )
    .sort((a, b) => {
      return (
        b.priorityScore - a.priorityScore ||
        b.memoryDate - a.memoryDate
      );
    })
    .slice(0, safeLimit)
    .map(({
      relevanceScore,
      semanticScore,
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
    const filter = {
      userId,
      memoryKey
    };

    const existingMemory = await Memory.findOne(filter)
      .select("content embedding embeddingModel embeddingProvider")
      .lean();

      const embeddingUpdate = await getEmbeddingUpdate(
        normalizedContent,
        existingMemory
      );
    const update = {
      $set: {
        ...memoryFields,
        memoryKey,
        ...embeddingUpdate.set
      }
    };

    if (Object.keys(embeddingUpdate.unset).length > 0) {
      update.$unset = embeddingUpdate.unset;
    }

    return Memory.findOneAndUpdate(
      filter,
      update,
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

  const filter = {
    userId,
    category,
    content: {
      $regex: `^${escapedContent}$`,
      $options: "i"
    },
    ...memoryTypeFilter
  };

  const existingMemory = await Memory.findOne(filter)
    .select("content embedding embeddingModel embeddingProvider")
    .lean();

  const embeddingUpdate = await getEmbeddingUpdate(
    normalizedContent,
    existingMemory
  );

  const update = {
    $set: {
      ...memoryFields,
      ...embeddingUpdate.set
    },
    $setOnInsert: {
      userId
    }
  };

  if (Object.keys(embeddingUpdate.unset).length > 0) {
    update.$unset = embeddingUpdate.unset;
  }

  return Memory.findOneAndUpdate(
    filter,
    update,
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

  const escapedTarget = escapeRegex(target.trim());

  // Search across all memory categories for this user.
  const matchingMemories = await Memory.find({
    userId,
    content: {
      $regex: escapedTarget,
      $options: "i"
    }
  })
    .select("_id")
    .limit(2)
    .lean();

  // Avoid deleting the wrong memory when multiple records match.
  if (matchingMemories.length > 1) {
    return { ambiguous: true };
  }

  if (matchingMemories.length === 0) {
    return null;
  }

  return Memory.findOneAndDelete({
    _id: matchingMemories[0]._id,
    userId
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
      .select("_id content embedding embeddingModel embeddingProvider")
      .limit(2)
      .lean();
  }

  // 2. If no keyed memory exists, search the exact category.
  if (existingMemories.length === 0) {
    existingMemories = await Memory.find({
      userId,
      category
    })
      .select("_id content embedding embeddingModel embeddingProvider")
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
      .select("_id content embedding embeddingModel embeddingProvider")
      .limit(2)
      .lean();
  }

  // 4. Never guess when multiple records match.
  if (existingMemories.length > 1) {
    return { ambiguous: true };
  }

  const normalizedContent = content.trim().replace(/\s+/g, " ");

  // 5. Update the single matching memory..
  if (existingMemories.length === 1) {
    const existingMemory = existingMemories[0];

    const embeddingUpdate = await getEmbeddingUpdate(
      normalizedContent,
      existingMemory
    );

    const update = {
      $set: {
        content: normalizedContent,
        category,
        ...(memoryKey ? { memoryKey } : {}),
        ...embeddingUpdate.set
      }
    };

    if (Object.keys(embeddingUpdate.unset).length > 0) {
      update.$unset = embeddingUpdate.unset;
    }

    return Memory.findOneAndUpdate(
      {
        _id: existingMemory._id,
        userId
      },
      update,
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


export const replaceMemoryValue = async (
  userId,
  oldValue,
  newValue
) => {
  validateUserId(userId);

  const escapedValue = escapeRegex(oldValue);

  const matches = await Memory.find({
    userId,
    content: {
      $regex: `\\bis\\s+${escapedValue}[.!?]*$`,
      $options: "i"
    }
  })
    .select("_id content embedding embeddingModel embeddingProvider")
    .limit(2)
    .lean();

  if (matches.length > 1) {
    return { ambiguous: true };
  }

  if (matches.length === 0) {
    return null;
  }

  const existingMemory = matches[0];

  const updatedContent = existingMemory.content.replace(
    new RegExp(escapedValue, "i"),
    newValue
  );

  const embeddingUpdate = await getEmbeddingUpdate(
    updatedContent,
    existingMemory
  );

  const update = {
    $set: {
      content: updatedContent,
      ...embeddingUpdate.set
    }
  };

  if (Object.keys(embeddingUpdate.unset).length > 0) {
    update.$unset = embeddingUpdate.unset;
  }

  return Memory.findOneAndUpdate(
    { _id: existingMemory._id, userId },
    update,
    {
      returnDocument: "after",
      runValidators: true
    }
  ).lean();
};



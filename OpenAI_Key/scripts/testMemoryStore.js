
import mongoose from "mongoose";
import connectDB from "../src/config/database.js";
import Memory from "../src/models/memory.model.js";
import config from "../src/config/config.js";
import { generateEmbedding } from "../src/services/embedding.service.js";
import {
  saveMemory,
  listMemories,
  getMemories,
  deleteMemory,
  deleteMemoryById,
  deleteMemoryByContent,
  deleteAllMemories
} from "../src/services/memory.store.js";

const userA = new mongoose.Types.ObjectId();
const userB = new mongoose.Types.ObjectId();

let passed = 0;
let failed = 0;

const test = async (name, callback) => {
  try {
    await callback();
    passed++;
    console.log(`PASSED: ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAILED: ${name}`);
    console.error(error.message);
  }
};

const assert = (condition, message) => {
  if (!condition) {
    throw new Error(message);
  }
};

const runTests = async () => {
  await connectDB();

  console.log("\n========== MEMORY STORE TESTS ==========\n");

  try {
    // TEST 1: Save and normalize memory
    await test("Save memory and normalize whitespace", async () => {
      const memory = await saveMemory(
        userA,
        "  I am   learning JavaScript.  ",
        "learning"
      );

      assert(memory, "Memory was not saved");
      assert(
        memory.content === "I am learning JavaScript.",
        "Whitespace normalization failed"
      );
      assert(
        memory.importance === "medium",
        "Default importance is incorrect"
      );
    });

    // TEST 2: Duplicate handling
    await test("Prevent duplicate unkeyed memories", async () => {
      await saveMemory(
        userA,
        "I am learning JavaScript.",
        "learning"
      );

      const memories = await Memory.find({
        userId: userA,
        category: "learning",
        content: "I am learning JavaScript."
      });

      assert(
        memories.length === 1,
        `Expected 1 memory, found ${memories.length}`
      );
    });

    // TEST 3: Keyed memory update
    await test("Update existing keyed memory", async () => {
      await saveMemory(
        userA,
        "I use React.",
        "skills",
        "frontend"
      );

      const updated = await saveMemory(
        userA,
        "I use React and TypeScript.",
        "skills",
        "frontend"
      );

      assert(
        updated.content === "I use React and TypeScript.",
        "Keyed memory was not updated"
      );

      const count = await Memory.countDocuments({
        userId: userA,
        memoryKey: "frontend"
      });

      assert(count === 1, "Duplicate keyed memory created");
    });

    // TEST 4: Importance levels
    await test("Save explicit memory importance", async () => {
      const high = await saveMemory(
        userA,
        "I work as a developer.",
        "profession",
        "profession",
        { importance: "high" }
      );

      const low = await saveMemory(
        userA,
        "I like casual games.",
        "other",
        "hobby",
        { importance: "low" }
      );

      assert(high.importance === "high", "High importance failed");
      assert(low.importance === "low", "Low importance failed");
    });

    // TEST 5: Temporary memory
    await test("Save active temporary memory", async () => {
      const memory = await saveMemory(
        userA,
        "I have a project meeting tomorrow.",
        "work",
        "test_meeting",
        {
          memoryType: "temporary",
          expiresAt: new Date(Date.now() + 86400000)
        }
      );

      assert(memory.memoryType === "temporary", "Wrong memory type");
      assert(memory.expiresAt > new Date(), "Expiry is not in the future");
    });

    // TEST 6: Expired memory exclusion
    await test("Exclude expired temporary memories", async () => {
      await Memory.create({
        userId: userA,
        content: "This is an expired test memory.",
        category: "work",
        memoryType: "temporary",
        importance: "low",
        expiresAt: new Date(Date.now() - 60000)
      });

      const { memories } = await listMemories(userA);

      assert(
        !memories.some(
          (memory) =>
            memory.content === "This is an expired test memory."
        ),
        "Expired memory was returned"
      );
    });

    // TEST 7: User isolation
    await test("Keep memories isolated between users", async () => {
      await saveMemory(
        userB,
        "I am learning Python.",
        "learning",
        "language"
      );

      const { memories: memoriesA } = await listMemories(userA);
      const { memories: memoriesB } = await listMemories(userB);

      assert(
        !memoriesA.some((memory) => memory.userId.equals(userB)),
        "User A received User B's memory"
      );

      assert(
        memoriesB.some((memory) => memory.content === "I am learning Python."),
        "User B cannot retrieve their own memory"
      );
    });

    // TEST 8: Keyword and semantic retrieval
    await test("Retrieve relevant memories", async () => {
      const results = await getMemories(
        userA,
        "What programming language am I learning?"
      );

      assert(
        results.some((memory) =>
          memory.content.includes("JavaScript")
        ),
        "Relevant JavaScript memory was not retrieved"
      );
    });


   // TEST 9: Direct Atlas Vector Search diagnostic
await test("Diagnose Atlas semantic vector retrieval", async () => {
  const savedMemory = await saveMemory(
    userA,
    "I enjoy growing tomatoes and herbs in my backyard garden.",
    "other",
    "semantic_vector_test"
  );

  const provider = config.embeddings.provider;
  const model = config.embeddings[provider].model;

  console.log("\nSaved memory:", {
    id: String(savedMemory._id),
    embeddingLength: savedMemory.embedding?.length,
    provider: savedMemory.embeddingProvider,
    model: savedMemory.embeddingModel
  });

  const persistedMemory = await Memory.findById(savedMemory._id)
  .select("+embedding embeddingProvider embeddingModel content")
  .lean();

console.log("\nPersisted memory check:", {
  found: Boolean(persistedMemory),
  embeddingLength: persistedMemory?.embedding?.length,
  provider: persistedMemory?.embeddingProvider,
  model: persistedMemory?.embeddingModel,
  vectorsExactlyMatch:
    JSON.stringify(persistedMemory?.embedding) ===
    JSON.stringify(savedMemory.embedding),
  savedVectorFirstFive: savedMemory.embedding?.slice(0, 5),
  persistedVectorFirstFive: persistedMemory?.embedding?.slice(0, 5)
});

const rawPersistedMemory = await Memory.collection.findOne(
  { _id: savedMemory._id },
  {
    projection: {
      content: 1,
      embedding: 1,
      embeddingProvider: 1,
      embeddingModel: 1
    }
  }
);

console.log("\nRaw MongoDB document check:", {
  found: Boolean(rawPersistedMemory),
  embeddingLength: rawPersistedMemory?.embedding?.length,
  provider: rawPersistedMemory?.embeddingProvider,
  model: rawPersistedMemory?.embeddingModel,
  firstFive: rawPersistedMemory?.embedding?.slice(0, 5)
});

  // Test 1: Search using the memory's own embedding.
  // This checks whether Atlas can find the stored vector itself.
  // await new Promise((resolve) => setTimeout(resolve, 30000));
  const selfVectorResults = await Memory.aggregate([
    {
      $vectorSearch: {
        index: "vector_index",
        path: "embedding",
        queryVector: savedMemory.embedding,
        numCandidates: 100,
        limit: 10,
        filter: {
          userId: userA,
          embeddingProvider: { $eq: provider },
          embeddingModel: { $eq: model }
        }
      }
    },
    {
      $project: {
        _id: 1,
        content: 1,
        score: { $meta: "vectorSearchScore" }
      }
    }
  ]).option({ maxTimeMS: 10000 });

  console.log("\nSelf-vector search results:", selfVectorResults);

  const results = await getMemories(
  userA,
  "What hobby do I have involving plants?"
);

console.log(
  "Hybrid retrieval results:",
  results.map((memory) => ({
    id: String(memory._id),
    content: memory.content
  }))
);

assert(
  results.some(
    (memory) =>
      String(memory._id) === String(savedMemory._id)
  ),
  "Hybrid retrieval failed to find the newly saved memory"
);

  // Test 2: Search using a semantically related question.
  const queryEmbedding = await generateEmbedding(
    "What hobby do I have involving plants?"
  );

  const semanticResults = await Memory.aggregate([
    {
      $vectorSearch: {
        index: "vector_index",
        path: "embedding",
        queryVector: queryEmbedding,
        numCandidates: 100,
        limit: 10,
        filter: {
          userId: userA,
          embeddingProvider: { $eq: provider },
          embeddingModel: { $eq: model }
        }
      }
    },
    {
      $project: {
        _id: 1,
        content: 1,
        score: { $meta: "vectorSearchScore" }
      }
    }
  ]).option({ maxTimeMS: 10000 });

  console.log("\nSemantic query search results:", semanticResults);
});


    // TEST 10: Delete by ID
    await test("Delete memory by MongoDB ID", async () => {
      const memory = await saveMemory(
        userA,
        "Memory for ID deletion.",
        "other",
        "delete_by_id"
      );

      const deleted = await deleteMemoryById(
        userA,
        memory._id
      );

      assert(deleted, "Memory was not deleted by ID");
    });

    // TEST 11: Delete by content
    await test("Delete memory by content", async () => {
      await saveMemory(
        userA,
        "I enjoy reading technical books.",
        "other",
        "reading"
      );

      const deleted = await deleteMemoryByContent(
        userA,
        "technical books"
      );

      assert(deleted, "Memory was not deleted by content");
    });

    // TEST 12: Delete all user memories
    await test("Delete all memories for one user", async () => {
      await saveMemory(
        userA,
        "Temporary test record for cleanup.",
        "other",
        "cleanup_test"
      );

      const result = await deleteAllMemories(userA);

      assert(result.deletedCount > 0, "No memories were deleted");

      const remaining = await Memory.countDocuments({
        userId: userA
      });

      assert(remaining === 0, "User A still has test memories");

      const userBCount = await Memory.countDocuments({
        userId: userB
      });

      assert(userBCount > 0, "User B's memories were deleted");
    });

  } finally {
    // Clean up only the two generated test users.
    await Memory.deleteMany({
      userId: { $in: [userA, userB] }
    });

    console.log("\n========== TEST SUMMARY ==========");
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log("Test records cleaned up.");

    await mongoose.disconnect();
  }

  if (failed > 0) {
    process.exitCode = 1;
  }
};

runTests().catch(async (error) => {
  console.error("Regression test setup failed:", error);
  await Memory.deleteMany({
    userId: { $in: [userA, userB] }
  }).catch(() => {});
  await mongoose.disconnect();
  process.exitCode = 1;
});


import assert from "node:assert/strict";
import mongoose from "mongoose";

import connectDB from "../src/config/database.js";
import Memory from "../src/models/memory.model.js";

import {
  extractMemoryFromMessage,
  persistExtractedMemories
} from "../src/controllers/chat.controller.js";

const userId = new mongoose.Types.ObjectId();

const runTest = async () => {
  try {
    await connectDB();

    // Persist an extracted memory.
    const extracted = await persistExtractedMemories(
      userId,
      "My name is PersistenceTestUser",
      extractMemoryFromMessage
    );

    assert.equal(extracted.length, 1);
    console.log("PASS: Memory extracted");

    // Verify the actual MongoDB document.
    const savedMemories = await Memory.find({ userId });

    assert.equal(savedMemories.length, 1);

    const saved = savedMemories[0];

    assert.equal(saved.content, "My name is PersistenceTestUser.");
    assert.equal(saved.category, "personal");
    assert.equal(saved.memoryKey, "name");
    assert.equal(saved.memoryType, "permanent");
    assert.equal(saved.importance, "high");

    console.log("PASS: Memory persisted in MongoDB");
    console.log("PASS: Content, category, key and type verified");
    console.log("PASS: Importance verified");

    console.log("\nMemory Extraction Persistence Results");
    console.log("Passed: 4");
    console.log("Failed: 0");
  } catch (error) {
    console.error("FAIL:", error.message);
    process.exitCode = 1;
  } finally {
    await Memory.deleteMany({ userId });
    await mongoose.disconnect();
    console.log("Test data cleaned up.");
  }
};

runTest();

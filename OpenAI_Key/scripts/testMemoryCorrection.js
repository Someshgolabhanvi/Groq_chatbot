
import mongoose from "mongoose";
import connectDB from "../src/config/database.js";
import Memory from "../src/models/memory.model.js";

import {
  saveMemory,
  listMemories
} from "../src/services/memory.store.js";

import {
  processMemoryCorrection
} from "../src/services/memoryCorrection.service.js";

const userId = new mongoose.Types.ObjectId();

let passed = 0;
let failed = 0;

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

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

const runTests = async () => {
  await connectDB();

  console.log("\n========== MEMORY CORRECTION TESTS ==========\n");

  try {
    // TEST 1: Add a new skill
    await test("Add a new skill", async () => {
      const result = await processMemoryCorrection(
        userId,
        "I also know TypeScript."
      );

      assert(result.handled, "Correction was not handled");
      assert(result.action === "add", "Incorrect action");

      const memories = await listMemories(userId);

      assert(
        memories.some(m => m.content === "I know TypeScript."),
        "TypeScript memory was not saved"
      );
    });

    // TEST 2: Replace an existing skill
    await test("Replace an existing skill", async () => {
      await saveMemory(
        userId,
        "I know JavaScript.",
        "skills"
      );

      const result = await processMemoryCorrection(
        userId,
        "I use TypeScript instead of JavaScript."
      );

      assert(result.handled, "Correction was not handled");
      assert(result.action === "replace", "Incorrect action");
      assert(result.updated, "Replacement was not successful");

      const memories = await listMemories(userId);

      assert(
        !memories.some(m => m.content.includes("JavaScript")),
        "Old skill still exists"
      );

      assert(
        memories.some(m => m.content === "I know TypeScript."),
        "New skill was not saved"
      );
    });

    // TEST 3: Remove an existing skill
    await test("Remove an existing skill", async () => {
      await saveMemory(
        userId,
        "I know Python.",
        "skills"
      );

      const result = await processMemoryCorrection(
        userId,
        "I no longer use Python."
      );

      assert(result.action === "delete", "Incorrect action");
      assert(result.updated, "Skill was not removed");

      const memories = await listMemories(userId);

      assert(
        !memories.some(m => m.content.includes("Python")),
        "Python memory still exists"
      );
    });

    // TEST 4: Update years of experience
    await test("Update years of experience", async () => {
      await saveMemory(
        userId,
        "I have 2 years of experience.",
        "experience",
        "experience"
      );

      const result = await processMemoryCorrection(
        userId,
        "Actually, I have 3 years of experience."
      );

      assert(result.action === "update", "Incorrect action");
      assert(result.updated, "Experience was not updated");

      const memories = await listMemories(userId);

      assert(
        memories.some(m => m.content === "I have 3 years of experience."),
        "Updated experience was not found"
      );

      assert(
        !memories.some(m => m.content === "I have 2 years of experience."),
        "Old experience still exists"
      );
    });

    // TEST 5: Reject invalid experience
    await test("Reject invalid experience values", async () => {
      const result = await processMemoryCorrection(
        userId,
        "Actually, I have 0 years of experience."
      );

      assert(result.handled, "Invalid correction was not recognized");
      assert(result.action === "invalid", "Invalid value was accepted");
    });

    // TEST 6: Update profession
    await test("Update profession", async () => {
      await saveMemory(
        userId,
        "I am a developer.",
        "profession",
        "profession"
      );

      const result = await processMemoryCorrection(
        userId,
        "I am now a senior developer."
      );

      assert(result.action === "update", "Incorrect action");
      assert(result.updated, "Profession was not updated");

      const memories = await listMemories(userId);

      assert(
        memories.some(m => m.content === "I am a senior developer."),
        "Updated profession was not found"
      );
    });

    // TEST 7: Correct project detail
    await test("Correct an existing project detail", async () => {
      await saveMemory(
        userId,
        "My test project codename is VectorAlpha.",
        "projects"
      );

      const result = await processMemoryCorrection(
        userId,
        "Remember that my test project codename is VectorGamma instead of VectorAlpha."
      );

      assert(result.action === "update", "Incorrect action");
      assert(result.updated, "Project detail was not updated");

      const memories = await listMemories(userId);

      assert(
        memories.some(m =>
          m.content.includes("VectorGamma")
        ),
        "New project detail was not found"
      );

      assert(
        !memories.some(m =>
          m.content.includes("VectorAlpha")
        ),
        "Old project detail still exists"
      );
    });

    // TEST 8: Forget a memory
    await test("Forget an existing memory", async () => {
      await saveMemory(
        userId,
        "My deployment environment is staging.",
        "projects"
      );

      const result = await processMemoryCorrection(
        userId,
        "Forget my deployment environment."
      );

      assert(result.action === "delete", "Incorrect action");
      assert(result.updated, "Memory was not deleted");

      const memories = await listMemories(userId);

      assert(
        !memories.some(m =>
          m.content.includes("deployment environment")
        ),
        "Forgotten memory still exists"
      );
    });

    // TEST 9: Handle unmatched messages
    await test("Ignore messages that are not corrections", async () => {
      const result = await processMemoryCorrection(
        userId,
        "What is the difference between React and Angular?"
      );

      assert(result.handled === false, "Normal question was treated as correction");
    });

    // TEST 10: Handle ambiguous skill deletion
    await test("Request clarification for ambiguous deletion", async () => {
      await saveMemory(
        userId,
        "I use JavaScript for frontend development.",
        "skills",
        "frontend_js"
      );

      await saveMemory(
        userId,
        "I use JavaScript for backend development.",
        "skills",
        "backend_js"
      );

      const result = await processMemoryCorrection(
        userId,
        "I no longer use JavaScript."
      );

      assert(result.handled, "Correction was not handled");
      assert(
        result.action === "clarification",
        "Ambiguous deletion was not detected"
      );

      const memories = await listMemories(userId);

      assert(
        memories.some(m => m.content.includes("frontend development")),
        "Frontend memory was unexpectedly deleted"
      );

      assert(
        memories.some(m => m.content.includes("backend development")),
        "Backend memory was unexpectedly deleted"
      );
    });

  } finally {
    await Memory.deleteMany({ userId });

    console.log("\n========== TEST SUMMARY ==========");
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log("Test records cleaned up.");

    await mongoose.disconnect();
  }

  if (failed > 0) process.exitCode = 1;
};

runTests().catch(async error => {
  console.error("Test setup failed:", error);

  await Memory.deleteMany({ userId }).catch(() => {});
  await mongoose.disconnect();

  process.exitCode = 1;
});

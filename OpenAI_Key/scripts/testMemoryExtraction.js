
import assert from "node:assert/strict";
import { extractMemoryFromMessage } from "../src/controllers/chat.controller.js";

const tests = [
  {
    name: "Reject empty input",
    input: "",
    expectedCount: 0
  },
  {
    name: "Reject questions",
    input: "Am I learning JavaScript?",
    expectedCount: 0
  },
  {
    name: "Extract name",
    input: "My name is Alex",
    expectedContent: "My name is Alex.",
    expectedCategory: "personal",
    expectedKey: "name",
    expectedImportance: "high"
  },
  {
    name: "Extract profession",
    input: "I am a React Developer",
    expectedContent: "I am a React Developer.",
    expectedCategory: "profession",
    expectedKey: "profession",
    expectedImportance: "high"
  },
  {
    name: "Extract experience",
    input: "I have 2.5 years of experience working with React",
    expectedContent: "I have 2.5 years of experience working with React.",
    expectedCategory: "experience",
    expectedKey: "experience"
  },
  {
    name: "Extract multiple skills",
    input: "I know React, Node.js and MongoDB",
    expectedCount: 3,
    expectedCategory: "skills"
  },
  {
    name: "Extract learning",
    input: "I am learning TypeScript",
    expectedContent: "I am learning TypeScript.",
    expectedCategory: "learning",
    expectedKey: "learning"
  },
  {
    name: "Extract learning goal",
    input: "I want to learn Docker",
    expectedContent: "I want to learn Docker.",
    expectedCategory: "learning"
  },
  {
    name: "Extract project",
    input: "I am building a chatbot",
    expectedContent: "I am working on a chatbot.",
    expectedCategory: "projects",
    expectedKey: "current_project"
  },
  {
    name: "Extract explicit remember request",
    input: "Remember that I prefer dark mode",
    expectedContent: "I prefer dark mode.",
    expectedCategory: "other",
    expectedImportance: "low"
  },
  {
    name: "Extract temporary memory",
    input: "I have an interview tomorrow",
    expectedCategory: "work",
    expectedMemoryType: "temporary",
    expectedImportance: "low",
    expectFutureExpiry: true
  },
  {
    name: "Extract duration-based temporary memory",
    input: "I am preparing for an interview for the next 3 days",
    expectedCategory: "work",
    expectedMemoryType: "temporary",
    expectedImportance: "low",
    expectFutureExpiry: true
  },
  {
    name: "Ignore unrelated message",
    input: "Hello, how are you?",
    expectedCount: 0
  }
];

let passed = 0;
let failed = 0;

for (const test of tests) {
  try {
    const memories = extractMemoryFromMessage(test.input);

    if (test.expectedCount !== undefined) {
      assert.equal(memories.length, test.expectedCount);
    }

    if (test.expectedContent) {
      assert.equal(memories[0]?.content, test.expectedContent);
    }

    if (test.expectedCategory) {
      assert.ok(memories.length > 0);
      assert.equal(memories[0].category, test.expectedCategory);
    }

    if (test.expectedKey !== undefined) {
      assert.equal(memories[0]?.memoryKey, test.expectedKey);
    }

    if (test.expectedImportance) {
      assert.equal(memories[0]?.importance, test.expectedImportance);
    }

    if (test.expectedMemoryType) {
      assert.equal(memories[0]?.memoryType, test.expectedMemoryType);
    }

    if (test.expectFutureExpiry) {
      assert.ok(memories[0]?.expiresAt instanceof Date);
      assert.ok(memories[0].expiresAt.getTime() > Date.now());
    }

    console.log(`PASS: ${test.name}`);
    passed++;
  } catch (error) {
    console.error(`FAIL: ${test.name}`);
    console.error(`  ${error.message}`);
    failed++;
  }
}

console.log("\nMemory Extraction Test Results");
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);

if (failed > 0) {
  process.exitCode = 1;
}

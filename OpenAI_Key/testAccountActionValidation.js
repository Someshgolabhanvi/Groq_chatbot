
import { generateActionToken } from "./src/services/accountAction.service.js";

const tests = [
  {
    name: "Invalid purpose",
    input: {
      userId: "507f1f77bcf86cd799439011",
      purpose: "invalid_purpose",
      expiresInMinutes: 15
    }
  },
  {
    name: "Zero expiry",
    input: {
      userId: "507f1f77bcf86cd799439011",
      purpose: "password_reset",
      expiresInMinutes: 0
    }
  },
  {
    name: "Negative expiry",
    input: {
      userId: "507f1f77bcf86cd799439011",
      purpose: "email_verification",
      expiresInMinutes: -5
    }
  }
];

for (const test of tests) {
  try {
    await generateActionToken(test.input);
    console.log(`FAIL: ${test.name} was accepted`);
  } catch (error) {
    console.log(`PASS: ${test.name} rejected - ${error.message}`);
  }
}


import {
  trimMessagesToTokenBudget
} from "../src/utils/token.utils.js";

const systemMessage = {
  role: "system",
  content: "You are a helpful AI assistant."
};

const userMessage = {
  role: "user",
  content: "What is JavaScript?"
};

// Create 10 historical messages.
const history = [];

for (let i = 1; i <= 10; i++) {
  history.push({
    role: i % 2 === 0 ? "assistant" : "user",
    content: `This is historical message number ${i}. `.repeat(10)
  });
}

const result = trimMessagesToTokenBudget({
  systemMessage,
  history,
  userMessage,
  maxInputTokens: 10
});

console.log("Estimated tokens:", result.estimatedTokens);
console.log("History available:", history.length);
console.log("History retained:", result.historyMessagesKept);
console.log("Budget exceeded:", result.budgetExceeded);

console.log(
  "Retained history:",
  result.messages.slice(1, -1).map((item) => item.content)
);

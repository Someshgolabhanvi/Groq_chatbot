
import { getEncoding } from "js-tiktoken";

// GPT-compatible tokenizer.
// This provides an estimate, not an exact count of Groq chat formatting.
const encoding = getEncoding("cl100k_base");

export const countTokens = (text = "") => {
  if (typeof text !== "string" || !text) {
    return 0;
  }

  return encoding.encode(text).length;
};

export const countMessageTokens = (messages = []) => {
  if (!Array.isArray(messages)) {
    return 0;
  }

  return messages.reduce((total, message) => {
    const roleTokens = countTokens(message.role || "");
    const contentTokens = countTokens(message.content || "");

    // Approximate overhead for message formatting.
    return total + roleTokens + contentTokens + 4;
  }, 0);
};


export const trimMessagesToTokenBudget = ({
  systemMessage,
  history = [],
  userMessage,
  maxInputTokens = 6000
}) => {
  // System prompt and latest user message are always preserved.
  const requiredMessages = [
    systemMessage,
    userMessage
  ];

  const requiredTokens = countMessageTokens(requiredMessages);

  // The required context itself exceeds the budget.
  if (requiredTokens > maxInputTokens) {
    return {
      messages: requiredMessages,
      estimatedTokens: requiredTokens,
      historyMessagesKept: 0,
      budgetExceeded: true
    };
  }

  let remainingTokens = maxInputTokens - requiredTokens;
  const selectedHistory = [];

  // Preserve the newest consecutive messages first.
  for (let i = history.length - 1; i >= 0; i--) {
    const messageTokens = countMessageTokens([history[i]]);

    if (messageTokens > remainingTokens) {
      break;
    }

    selectedHistory.unshift(history[i]);
    remainingTokens -= messageTokens;
  }

  const messages = [
    systemMessage,
    ...selectedHistory,
    userMessage
  ];

  return {
    messages,
    estimatedTokens: countMessageTokens(messages),
    historyMessagesKept: selectedHistory.length,
    budgetExceeded: false
  };
};


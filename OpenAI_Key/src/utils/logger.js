
import pino from "pino";
import config from "../config/config.js";

const sensitiveFields = [
  "password",
  "token",
  "accessToken",
  "refreshToken",
  "access_token",
  "refresh_token",
  "verificationToken",
  "emailVerificationToken",
  "passwordResetToken",
  "resetToken",
  "authorization",
  "cookie",
  "apiKey",
  "api_key",
  "apiSecret",
  "secret",
  "prompt",
  "messages",
  "message",
  "content",
  "memory",
  "summary"
];

const redactPaths = sensitiveFields.flatMap((field) => [
  field,
  `*.${field}`,
  `*.*.${field}`,
  `*.*.*.${field}`,
  `*.*.*.*.${field}`
]);

const logger = pino({
  level: config.logging.level,
  base: {
    service: "groq-chatbot-api",
    environment: config.nodeEnv
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      ...redactPaths,
      "req.headers.authorization",
      "req.headers.cookie",
      "headers.authorization",
      "headers.cookie"
    ],
    censor: "[REDACTED]"
  }
});

export const getSafeErrorMetadata = (error) => ({
  errorName: error?.name || "Error",
  ...(typeof error?.code === "string" ||
  typeof error?.code === "number"
    ? { errorCode: error.code }
    : {}),
  ...(Number.isInteger(error?.status)
    ? { errorStatus: error.status }
    : {})
});

export default logger;

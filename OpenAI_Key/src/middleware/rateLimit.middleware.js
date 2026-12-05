
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import config from "../config/config.js";

// Shared response format for all rate limits.
const createRateLimitHandler = (message) => (req, res) => {
  res.status(429).json({
    success: false,
    message
  });
};

// Generate a rate-limit key using the authenticated user ID.
// Fall back to an IPv6-safe IP key when user context is unavailable.
const getUserOrIpKey = (req) => {
  return req.user?.id
    ? `user:${req.user.id}`
    : ipKeyGenerator(req.ip);
};

// Auth endpoints: 10 requests per 15 minutes per IP.
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: createRateLimitHandler(
    "Too many authentication attempts. Please try again later."
  )
});

// Email verification and password-reset endpoints:
// 5 requests per hour per IP.
export const accountActionRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: config.nodeEnv === "production" ? 5 : 50,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: createRateLimitHandler(
    "Too many requests. Please try again later."
  )
});

// Authenticated API traffic: 120 requests per minute per IP.
export const authenticatedApiIpRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: createRateLimitHandler(
    "Too many API requests from this network. Please slow down."
  )
});

// Authenticated API traffic: 120 requests per minute per user.
export const authenticatedApiUserRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  keyGenerator: getUserOrIpKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: createRateLimitHandler(
    "You are making too many API requests. Please slow down."
  )
});

// Chat generation: 20 requests per minute per authenticated user.
export const chatRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: getUserOrIpKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: createRateLimitHandler(
    "You have sent too many chat requests. Please wait before trying again."
  )
});

// Streaming generation: 8 requests per 5 minutes per user.
export const chatStreamRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 8,
  keyGenerator: getUserOrIpKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: createRateLimitHandler(
    "You have started too many streaming responses. Please wait before trying again."
  )
});

// Memory operations: 60 requests per minute per authenticated user.
export const memoryRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  keyGenerator: getUserOrIpKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: createRateLimitHandler(
    "Too many memory requests. Please slow down."
  )
});

// Conversation operations: 120 requests per minute per authenticated user.
export const conversationRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  keyGenerator: getUserOrIpKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: createRateLimitHandler(
    "Too many conversation requests. Please slow down."
  )
});
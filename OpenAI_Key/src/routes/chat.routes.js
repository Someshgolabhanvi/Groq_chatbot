
import express from "express";

import {
  handleChat,
  handleChatStream
} from "../controllers/chat.controller.js";

import {
  handleGetConversations,
  handleGetConversation,
  handleRenameConversation,
  handleDeleteConversation
} from "../controllers/conversation.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";

import {
  authenticatedApiIpRateLimiter,
  authenticatedApiUserRateLimiter,
  chatRateLimiter,
  chatStreamRateLimiter,
  conversationRateLimiter
} from "../middleware/rateLimit.middleware.js";

const router = express.Router();

// All chat and conversation endpoints require authentication.
router.use(authenticate);

// Apply general API limits after authentication.
router.use(authenticatedApiIpRateLimiter);
router.use(authenticatedApiUserRateLimiter);

// Conversation history and management.
router.use("/conversations", conversationRateLimiter);

router.get("/conversations", handleGetConversations);

router.get(
  "/conversations/:conversationId",
  handleGetConversation
);

router.patch(
  "/conversations/:conversationId",
  handleRenameConversation
);

router.delete(
  "/conversations/:conversationId",
  handleDeleteConversation
);

// Chat generation.
router.post("/", chatRateLimiter, handleChat);

// Streaming chat generation.
router.post("/stream", chatStreamRateLimiter, handleChatStream);

export default router;
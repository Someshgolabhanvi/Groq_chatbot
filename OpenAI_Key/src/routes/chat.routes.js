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

const router = express.Router();

// All chat and conversation endpoints require authentication.
router.use(authenticate);

// Conversation history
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

// Chat
router.post("/", handleChat);

router.post("/stream", handleChatStream);

export default router;

import express from "express";

import {
  handleGetMemories,
  handleCreateMemory,
  handleDeleteMemory,
  handleDeleteAllMemories
} from "../controllers/memory.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";

import {
  authenticatedApiIpRateLimiter,
  authenticatedApiUserRateLimiter,
  memoryRateLimiter
} from "../middleware/rateLimit.middleware.js";

const router = express.Router();

// All memory endpoints require authentication.
router.use(authenticate);

// Apply general API limits.
router.use(authenticatedApiIpRateLimiter);
router.use(authenticatedApiUserRateLimiter);

// Apply memory-specific user limit.
router.use(memoryRateLimiter);

router.get("/", handleGetMemories);
router.post("/", handleCreateMemory);
router.delete("/", handleDeleteAllMemories);
router.delete("/:id", handleDeleteMemory);

export default router;
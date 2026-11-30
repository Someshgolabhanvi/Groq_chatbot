import express from "express";

import {
  handleGetMemories,
  handleCreateMemory,
  handleDeleteMemory,
  handleDeleteAllMemories
} from "../controllers/memory.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";

const router = express.Router();

// All memory endpoints require authentication.
router.use(authenticate);

router.get("/", handleGetMemories);
router.post("/", handleCreateMemory);
router.delete("/", handleDeleteAllMemories);
router.delete("/:id", handleDeleteMemory);

export default router;
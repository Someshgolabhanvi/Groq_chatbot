
import {
  listMemories,
  saveMemory,
  deleteMemoryById,
  deleteAllMemories
} from "../services/memory.store.js";

import logger, {
  getSafeErrorMetadata
} from "../utils/logger.js";

const ALLOWED_CATEGORIES = [
  "personal",
  "profession",
  "skills",
  "experience",
  "learning",
  "projects",
  "work",
  "other"
];

const parsePagination = (query, defaultLimit) => {
  const page = query.page === undefined
    ? 1
    : Number(query.page);

  const limit = query.limit === undefined
    ? defaultLimit
    : Number(query.limit);

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 10000 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    return null;
  }

  return { page, limit };
};

export const handleGetMemories = async (req, res) => {
  try {
    const pagination = parsePagination(req.query, 50);

    if (!pagination) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters."
      });
    }

    const result = await listMemories(
      req.user.id,
      pagination
    );

    return res.status(200).json({
      success: true,
      memories: result.memories,
      pagination: result.pagination
    });
  } catch (error) {
    logger.error(
      getSafeErrorMetadata(error),
      "Get memories failed"
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve memories."
    });
  }
};

export const handleCreateMemory = async (req, res) => {
  try {
    const { content, category } = req.body || {};

    // Validate memory content.
    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide memory content."
      });
    }

    // Limit memory content length.
    if (content.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Memory content cannot exceed 2000 characters."
      });
    }

    // Validate memory category.
    const normalizedCategory = category || "other";

    if (
      typeof normalizedCategory !== "string" ||
      !ALLOWED_CATEGORIES.includes(normalizedCategory)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid memory category."
      });
    }

    const memory = await saveMemory(
      req.user.id,
      content,
      normalizedCategory
    );

    if (!memory) {
      return res.status(400).json({
        success: false,
        message: "Unable to save empty memory content."
      });
    }

    return res.status(201).json({
      success: true,
      memory
    });
  } catch (error) {
    logger.error(
      getSafeErrorMetadata(error),
      "Create memory failed"
    );

    return res.status(500).json({
      success: false,
      message: "Unable to save memory."
    });
  }
};

export const handleDeleteMemory = async (req, res) => {
  try {
    const memory = await deleteMemoryById(
      req.user.id,
      req.params.id
    );

    if (!memory) {
      return res.status(404).json({
        success: false,
        message: "Memory not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Memory deleted successfully."
    });
  } catch (error) {
    logger.error(
      getSafeErrorMetadata(error),
      "Delete memory failed"
    );

    return res.status(500).json({
      success: false,
      message: "Unable to delete memory."
    });
  }
};

export const handleDeleteAllMemories = async (req, res) => {
  try {
    await deleteAllMemories(req.user.id);

    return res.status(200).json({
      success: true,
      message: "All memories deleted successfully."
    });
  } catch (error) {
    logger.error(
      getSafeErrorMetadata(error),
      "Delete all memories failed"
    );

    return res.status(500).json({
      success: false,
      message: "Unable to delete memories."
    });
  }
};

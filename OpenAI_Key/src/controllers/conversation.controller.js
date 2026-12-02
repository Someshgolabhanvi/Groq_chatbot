
import {
  listConversations,
  getConversation,
  renameConversation,
  deleteConversation
} from "../services/conversation.store.js";

import logger, {
  getSafeErrorMetadata
} from "../utils/logger.js";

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

// GET all conversations belonging to the logged-in user.
export const handleGetConversations = async (req, res) => {
  try {
    const pagination = parsePagination(req.query, 20);

    if (!pagination) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters."
      });
    }

    const result = await listConversations(
      req.user.id,
      pagination
    );

    return res.status(200).json({
      success: true,
      conversations: result.conversations,
      pagination: result.pagination
    });
  } catch (error) {
    logger.error(
      getSafeErrorMetadata(error),
      "List conversations failed"
    );

    return res.status(500).json({
      success: false,
      message: "Failed to fetch conversations."
    });
  }
};

// GET one conversation belonging to the logged-in user.
export const handleGetConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (
      typeof conversationId !== "string" ||
      !conversationId.trim() ||
      conversationId.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID."
      });
    }

    const conversation = await getConversation(
      conversationId,
      req.user.id
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found."
      });
    }

    const messages = conversation.messages
      .filter((message) => message.role !== "system")
      .map((message) => ({
        role: message.role,
        content: message.content
      }));

    return res.status(200).json({
      success: true,
      conversation: {
        conversationId: conversation.conversationId,
        title: conversation.title,
        messages,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt
      }
    });
  } catch (error) {
    logger.error(
      getSafeErrorMetadata(error),
      "Get conversation failed"
    );

    return res.status(500).json({
      success: false,
      message: "Failed to fetch conversation."
    });
  }
};

// PATCH rename a conversation.
export const handleRenameConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (
      typeof conversationId !== "string" ||
      !conversationId.trim() ||
      conversationId.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID."
      });
    }

    const { title } = req.body || {};

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 80
    ) {
      return res.status(400).json({
        success: false,
        message: "Title must contain 1 to 80 characters."
      });
    }

    const conversation = await renameConversation(
      conversationId,
      title.trim(),
      req.user.id
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found."
      });
    }

    return res.status(200).json({
      success: true,
      conversation: {
        conversationId: conversation.conversationId,
        title: conversation.title,
        updatedAt: conversation.updatedAt
      }
    });
  } catch (error) {
    logger.error(
      getSafeErrorMetadata(error),
      "Rename conversation failed"
    );

    return res.status(500).json({
      success: false,
      message: "Failed to rename conversation."
    });
  }
};

// DELETE a conversation.
export const handleDeleteConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (
      typeof conversationId !== "string" ||
      !conversationId.trim() ||
      conversationId.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID."
      });
    }

    const conversation = await deleteConversation(
      conversationId,
      req.user.id
    );

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Conversation deleted successfully."
    });
  } catch (error) {
    logger.error(
      getSafeErrorMetadata(error),
      "Delete conversation failed"
    );

    return res.status(500).json({
      success: false,
      message: "Failed to delete conversation."
    });
  }
};

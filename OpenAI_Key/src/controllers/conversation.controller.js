import {
  listConversations,
  getConversation,
  renameConversation,
  deleteConversation
} from "../services/conversation.store.js";

// GET all conversations belonging to the logged-in user.
export const handleGetConversations = async (req, res) => {
  try {
    const conversations = await listConversations(req.user.id);

    return res.status(200).json({
      success: true,
      conversations
    });
  } catch (error) {
    console.error("List conversations error:", error.message);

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
    console.error("Get conversation error:", error.message);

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
    console.error("Rename conversation error:", error.message);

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
    console.error("Delete conversation error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to delete conversation."
    });
  }
};
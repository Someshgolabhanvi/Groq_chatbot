import Conversation from "../models/conversation.model.js";

const validateUserId = (userId) => {
  if (!userId) {
    throw new Error("Authenticated user ID is required");
  }
};

export const getConversation = async (conversationId, userId) => {
  validateUserId(userId);

  return Conversation.findOne({
    conversationId,
    userId
  }).lean();
};

export const createConversation = async (conversationId, userId) => {
  validateUserId(userId);

  const conversation = await Conversation.create({
    userId,
    conversationId,
    title: "New chat",
    messages: [
      {
        role: "system",
        content: "You are a helpful AI assistant."
      }
    ]
  });

  return conversation.toObject();
};

export const saveConversation = async (
  conversationId,
  messages,
  title,
  userId
) => {
  validateUserId(userId);

  const update = { messages };

  if (title) {
    update.title = title;
  }

  return Conversation.findOneAndUpdate(
    {
      conversationId,
      userId
    },
    { $set: update },
    {
      returnDocument: "after",
      runValidators: true
    }
  ).lean();
};

export const listConversations = async (userId) => {
  validateUserId(userId);

  return Conversation.find({ userId })
    .select("conversationId title createdAt updatedAt")
    .sort({ updatedAt: -1 })
    .lean();
};

export const renameConversation = async (
  conversationId,
  title,
  userId
) => {
  validateUserId(userId);

  return Conversation.findOneAndUpdate(
    {
      conversationId,
      userId
    },
    { $set: { title } },
    {
      returnDocument: "after",
      runValidators: true
    }
  ).lean();
};

export const deleteConversation = async (
  conversationId,
  userId
) => {
  validateUserId(userId);

  return Conversation.findOneAndDelete({
    conversationId,
    userId
  }).lean();
};
import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["system", "user", "assistant"],
      required: true
    },
    content: {
      type: String,
      required: true
    }
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    conversationId: {
      type: String,
      required: true,
      unique: true
    },

    title: {
      type: String,
      default: "New chat",
      trim: true
    },

    summary: {
      type: String,
      default: ""
    },

    summarizedMessageCount: {
      type: Number,
      default: 0
    },

    messages: {
      type: [messageSchema],
      default: []
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

conversationSchema.index(
  { userId: 1, updatedAt: -1, _id: -1 },
  { name: "user_conversations_updated" }
);

const Conversation = mongoose.model(
  "Conversation",
  conversationSchema
);

export default Conversation;
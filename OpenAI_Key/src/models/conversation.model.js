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
      required: true,
      index: true
    },

    conversationId: {
      type: String,
      required: true,
      unique: true,
      index: true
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

const Conversation = mongoose.model(
  "Conversation",
  conversationSchema
);

export default Conversation;
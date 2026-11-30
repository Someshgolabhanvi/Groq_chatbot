
import mongoose from "mongoose";

const memorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500
    },

    category: {
      type: String,
      enum: [
        "personal",
        "profession",
        "skills",
        "experience",
        "learning",
        "projects",
        "work",
        "other"
      ],
      default: "other"
    },

    memoryKey: {
      type: String,
      default: null
    },

    memoryType: {
      type: String,
      enum: ["permanent", "temporary"],
      default: "permanent",
      required: true
    },
    importance: {
    type: String,
    enum: ["high", "medium", "low"],
    default: "medium",
    required: true
  },
    expiresAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

// A memory key must be unique only within one user's memories.
memorySchema.index(
  { userId: 1, memoryKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      memoryKey: { $type: "string" }
    }
  }
);

// Automatically delete temporary memories after expiration.
memorySchema.index(
  { expiresAt: 1 },
  {
    expireAfterSeconds: 0,
    partialFilterExpression: {
      memoryType: "temporary"
    },
    name: "temporary_memory_expiry"
  }
);

const Memory = mongoose.model("Memory", memorySchema);

export default Memory;
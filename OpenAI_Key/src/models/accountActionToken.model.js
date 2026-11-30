
import mongoose from "mongoose";

const accountActionTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false
    },

    purpose: {
      type: String,
      enum: ["email_verification", "password_reset"],
      required: true,
      index: true
    },

    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }
    },

    usedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

const AccountActionToken = mongoose.model(
  "AccountActionToken",
  accountActionTokenSchema
);

export default AccountActionToken;

import crypto from "crypto";
import AccountActionToken from "../models/accountActionToken.model.js";

const createActionError = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

// Generate a secure account-action token.
export const generateActionToken = async ({
  userId,
  purpose,
  expiresInMinutes
}) => {
  if (
    !userId ||
    !["email_verification", "password_reset"].includes(purpose)
  ) {
    throw new Error("Invalid account action token parameters");
  }

  if (
    !Number.isInteger(expiresInMinutes) ||
    expiresInMinutes <= 0
  ) {
    throw new Error("Token expiration must be a positive integer");
  }

  // Invalidate older unused tokens of the same purpose.
  await AccountActionToken.updateMany(
    {
      userId,
      purpose,
      usedAt: null
    },
    {
      $set: { usedAt: new Date() }
    }
  );

  // Generate a cryptographically secure random token.
  const rawToken = crypto.randomBytes(32).toString("hex");

  // Store only its SHA-256 hash.
  const tokenHash = crypto
    .createHash("sha256")
    .update(rawToken)
    .digest("hex");

  const expiresAt = new Date(
    Date.now() + expiresInMinutes * 60 * 1000
  );

  await AccountActionToken.create({
    userId,
    purpose,
    tokenHash,
    expiresAt
  });

  return rawToken;
};

// Consume an account-action token exactly once.
export const consumeActionToken = async ({
  token,
  purpose,
  session = null
}) => {
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/i.test(token) ||
    !["email_verification", "password_reset"].includes(purpose)
  ) {
    throw createActionError("Invalid or expired link");
  }

  const tokenHash = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  // Atomic single-use consumption.
  const actionToken = await AccountActionToken.findOneAndUpdate(
    {
      tokenHash,
      purpose,
      usedAt: null,
      expiresAt: { $gt: new Date() }
    },
    {
      $set: { usedAt: new Date() }
    },
    {
      returnDocument: "after",
      ...(session ? { session } : {})
    }
  );

  if (!actionToken) {
    throw createActionError("Invalid or expired link");
  }

  return actionToken;
};
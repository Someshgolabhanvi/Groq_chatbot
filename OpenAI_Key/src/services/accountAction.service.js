
import crypto from "crypto";
import AccountActionToken from "../models/accountActionToken.model.js";

const createActionError = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

export const generateActionToken = async ({
  userId,
  purpose,
  expiresInMinutes
}) => {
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

  const rawToken = crypto.randomBytes(32).toString("hex");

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

export const consumeActionToken = async ({
  token,
  purpose
}) => {
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/i.test(token)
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
      returnDocument: "after"
    }
  );

  if (!actionToken) {
    throw createActionError("Invalid or expired link");
  }

  return actionToken;
};
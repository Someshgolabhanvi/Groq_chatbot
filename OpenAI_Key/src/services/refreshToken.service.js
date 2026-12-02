
import mongoose from "mongoose";
import crypto from "crypto";

import RefreshToken from "../models/refreshToken.model.js";

import {
  generateRefreshToken,
  verifyRefreshToken,
  hashRefreshToken
} from "../utils/refreshToken.util.js";

const createAuthError = () => {
  const error = new Error("Invalid or expired refresh token");
  error.statusCode = 401;
  return error;
};

// Create a refresh-token session during login
export const createRefreshTokenSession = async (userId) => {
  const familyId = crypto.randomUUID();

  const refreshToken = generateRefreshToken(userId, familyId);

  const decodedToken = verifyRefreshToken(refreshToken);

  await RefreshToken.create({
    userId,
    familyId,
    tokenHash: hashRefreshToken(refreshToken),
    expiresAt: new Date(decodedToken.exp * 1000)
  });

  return refreshToken;
};

// Validate and rotate a refresh token transactionally
export const rotateRefreshToken = async (token) => {
  let decodedToken;

  try {
    decodedToken = verifyRefreshToken(token);
  } catch {
    throw createAuthError();
  }

  const tokenHash = hashRefreshToken(token);
  const session = await mongoose.startSession();

  let result = null;
  let reuseDetected = false;
  let reuseFamilyId = null;

  try {
    await session.withTransaction(async () => {
      // Reset the result because MongoDB may retry the transaction callback.
      result = null;
      reuseDetected = false;
      reuseFamilyId = null;

      const storedToken = await RefreshToken.findOne({
        tokenHash
      }).session(session);

      if (!storedToken) {
        return;
      }
      // Ensure the stored token matches the JWT identity and session family.
      if (
        storedToken.userId.toString() !== decodedToken.sub ||
        storedToken.familyId !== decodedToken.familyId
      ) {
        throw createAuthError();
      }

      // Detect reuse of an already-revoked token.
      // Family revocation happens after the transaction commits.
      if (storedToken.revokedAt) {
        reuseDetected = true;
        reuseFamilyId = storedToken.familyId;
        return;
      }

      const now = new Date();

      if (storedToken.expiresAt <= now) {
        return;
      }

      // Atomically invalidate the old token.
      const revokedToken = await RefreshToken.findOneAndUpdate(
        {
          _id: storedToken._id,
          revokedAt: null,
          expiresAt: { $gt: now }
        },
        {
          $set: { revokedAt: now }
        },
        {
          session,
          returnDocument: "after"
        }
      );

      if (!revokedToken) {
        return;
      }

      // Generate a replacement in the same token family.
      const newRefreshToken = generateRefreshToken(
        decodedToken.sub,
        storedToken.familyId
      );

      const newDecodedToken = verifyRefreshToken(newRefreshToken);

      // Save the replacement inside the same transaction.
      await RefreshToken.create(
        [
          {
            userId: decodedToken.sub,
            familyId: storedToken.familyId,
            tokenHash: hashRefreshToken(newRefreshToken),
            expiresAt: new Date(newDecodedToken.exp * 1000)
          }
        ],
        { session }
      );

      result = {
        refreshToken: newRefreshToken,
        userId: decodedToken.sub
      };
    });

  } finally {
    await session.endSession();
  }

  // If the old token was reused, revoke its entire family
  // outside the transaction so the revocation is committed.
  if (reuseDetected && reuseFamilyId) {
    await RefreshToken.updateMany(
      {
        familyId: reuseFamilyId,
        revokedAt: null
      },
      {
        $set: { revokedAt: new Date() }
      }
    );

    throw createAuthError();
  }

  // Handle a concurrent rotation:
  // another request may have revoked this token while this
  // transaction was running.
  if (!result) {
    const latestToken = await RefreshToken.findOne({
      tokenHash
    });

    if (latestToken?.revokedAt) {
      await RefreshToken.updateMany(
        {
          familyId: latestToken.familyId,
          revokedAt: null
        },
        {
          $set: { revokedAt: new Date() }
        }
      );
    }

    throw createAuthError();
  }

  return result;
};

// Revoke a refresh token during logout


export const revokeRefreshToken = async (token) => {
  let decodedToken;

  try {
    decodedToken = verifyRefreshToken(token);
  } catch {
    throw createAuthError();
  }

  const tokenHash = hashRefreshToken(token);
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // Find the token within the transaction.
      const storedToken = await RefreshToken.findOne({
        tokenHash
      }).session(session);

      if (!storedToken) {
        throw createAuthError();
      }

      // Ensure the stored token belongs to the JWT subject.
      if (storedToken.userId.toString() !== decodedToken.sub) {
        throw createAuthError();
      }

      // Revoke every active token in this family.
      // This includes replacement tokens created during rotation.
      await RefreshToken.updateMany(
        {
          familyId: storedToken.familyId,
          revokedAt: null
        },
        {
          $set: { revokedAt: new Date() }
        },
        {
          session
        }
      );
    });

    return true;
  } finally {
    await session.endSession();
  }
};



// Revoke all active refresh-token sessions for a user

export const revokeAllRefreshTokensForUser = async (
  userId,
  session = null
) => {
  await RefreshToken.updateMany(
    {
      userId,
      revokedAt: null
    },
    {
      $set: { revokedAt: new Date() }
    },
    {
      ...(session ? { session } : {})
    }
  );
};

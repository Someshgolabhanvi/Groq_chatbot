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

// Validate and rotate a refresh token
export const rotateRefreshToken = async (token) => {
  let decodedToken;

  try {
    decodedToken = verifyRefreshToken(token);
  } catch {
    throw createAuthError();
  }

  const tokenHash = hashRefreshToken(token);

  const storedToken = await RefreshToken.findOne({
    tokenHash
  });

  if (!storedToken) {
    throw createAuthError();
  }

  // Detect reuse of an already-revoked refresh token
  if (storedToken.revokedAt) {
    await RefreshToken.updateMany(
      {
        familyId: storedToken.familyId,
        revokedAt: null
      },
      {
        $set: { revokedAt: new Date() }
      }
    );

    throw createAuthError();
  }

  if (storedToken.expiresAt <= new Date()) {
    throw createAuthError();
  }

  // Atomically invalidate the old token.
  // This also prevents two simultaneous requests from rotating it successfully.
  const revokedToken = await RefreshToken.findOneAndUpdate(
    {
      _id: storedToken._id,
      revokedAt: null,
      expiresAt: { $gt: new Date() }
    },
    {
      $set: { revokedAt: new Date() }
    },
    {
      returnDocument: "after"
    }
  );

  if (!revokedToken) {
    throw createAuthError();
  }

  // Generate a replacement in the same token family
  const newRefreshToken = generateRefreshToken(
    decodedToken.sub,
    storedToken.familyId
  );

  const newDecodedToken = verifyRefreshToken(newRefreshToken);

  await RefreshToken.create({
    userId: decodedToken.sub,
    familyId: storedToken.familyId,
    tokenHash: hashRefreshToken(newRefreshToken),
    expiresAt: new Date(newDecodedToken.exp * 1000)
  });

  return {
    accessToken: null,
    refreshToken: newRefreshToken,
    userId: decodedToken.sub
  };
};


export const revokeRefreshToken = async (token) => {
  let decodedToken;

  try {
    decodedToken = verifyRefreshToken(token);
  } catch {
    throw createAuthError();
  }

  const tokenHash = hashRefreshToken(token);

  const storedToken = await RefreshToken.findOne({
    tokenHash,
    revokedAt: null,
    expiresAt: { $gt: new Date() }
  });

  if (!storedToken) {
    throw createAuthError();
  }

  await RefreshToken.updateOne(
    {
      _id: storedToken._id,
      revokedAt: null
    },
    {
      $set: { revokedAt: new Date() }
    }
  );

  return true;
};

export const revokeAllRefreshTokensForUser = async (userId) => {
  await RefreshToken.updateMany(
    {
      userId,
      revokedAt: null
    },
    {
      $set: { revokedAt: new Date() }
    }
  );
};


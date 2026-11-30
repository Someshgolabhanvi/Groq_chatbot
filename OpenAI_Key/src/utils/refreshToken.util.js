import jwt from "jsonwebtoken";
import crypto from "crypto";

const getRefreshTokenSecret = () => {
  const secret = process.env.JWT_REFRESH_SECRET;

  if (!secret) {
    throw new Error("JWT_REFRESH_SECRET is not configured");
  }

  return secret;
};

// Generate a signed refresh token
export const generateRefreshToken = (userId, familyId) => {
  return jwt.sign(
    { familyId },
    getRefreshTokenSecret(),
    {
      subject: userId.toString(),
      jwtid: crypto.randomUUID(),
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d"
    }
  );
};

// Verify the refresh token's signature and expiration
export const verifyRefreshToken = (token) => {
  return jwt.verify(token, getRefreshTokenSecret());
};

// Hash the refresh token before storing it in MongoDB
export const hashRefreshToken = (token) => {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
};

import jwt from "jsonwebtoken";
import crypto from "crypto";
import config from "../config/config.js";

const JWT_ISSUER = "groq-chatbot-api";
const JWT_AUDIENCE = "groq-chatbot-client";

const getRefreshTokenSecret = () => {
  const secret = config.jwt.refreshSecret;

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
      algorithm: "HS256",
      subject: userId.toString(),
      jwtid: crypto.randomUUID(),
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: config.jwt.refreshExpiresIn || "7d"
    }
  );
};

// Verify refresh token signature, algorithm, issuer, audience and expiration
export const verifyRefreshToken = (token) => {
  return jwt.verify(
    token,
    getRefreshTokenSecret(),
    {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    }
  );
};

// Hash refresh token before storing it in MongoDB
export const hashRefreshToken = (token) => {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
};

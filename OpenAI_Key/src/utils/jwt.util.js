
import jwt from "jsonwebtoken";
import config from "../config/config.js";

const JWT_ISSUER = "groq-chatbot-api";
const JWT_AUDIENCE = "groq-chatbot-client";

const getAccessTokenSecret = () => {
  const secret = config.jwt.accessSecret;

  if (!secret) {
    throw new Error("JWT_ACCESS_SECRET is not configured");
  }

  return secret;
};

// Generate access token
export const generateAccessToken = (userId) => {
  return jwt.sign(
    {},
    getAccessTokenSecret(),
    {
      algorithm: "HS256",
      subject: userId.toString(),
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: config.jwt.accessExpiresIn || "15m"
    }
  );
};

// Verify access token
export const verifyAccessToken = (token) => {
  return jwt.verify(
    token,
    getAccessTokenSecret(),
    {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    }
  );
};
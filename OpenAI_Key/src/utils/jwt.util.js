import jwt from "jsonwebtoken";

const getAccessTokenSecret = () => {
  const secret = process.env.JWT_ACCESS_SECRET;

  if (!secret) {
    throw new Error("JWT_ACCESS_SECRET is not configured");
  }

  return secret;
};

export const generateAccessToken = (userId) => {
  return jwt.sign(
    {},
    getAccessTokenSecret(),
    {
      subject: userId.toString(),
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m"
    }
  );
};

export const verifyAccessToken = (token) => {
  return jwt.verify(token, getAccessTokenSecret());
};
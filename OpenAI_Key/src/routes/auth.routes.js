
import express from "express";

import {
  register,
  login,
  refresh,
  logout,
  getCurrentUser,
  deleteAccount,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword
} from "../controllers/auth.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";

import {
  authRateLimiter,
  accountActionRateLimiter
} from "../middleware/rateLimit.middleware.js";

const router = express.Router();

// Authentication endpoints: 10 requests per 15 minutes per IP.
router.post("/register", authRateLimiter, register);
router.post("/login", authRateLimiter, login);
router.post("/refresh", authRateLimiter, refresh);
router.post("/logout", authRateLimiter, logout);

// Account action endpoints: 5 requests per hour per IP.
router.post("/verify-email", accountActionRateLimiter, verifyEmail);
router.post("/resend-verification", accountActionRateLimiter, resendVerification);
router.post("/forgot-password", accountActionRateLimiter, forgotPassword);
router.post("/reset-password", accountActionRateLimiter, resetPassword);

// Protected endpoint.
router.get("/me", authenticate, getCurrentUser);

router.delete(
  "/me",
  authenticate,
  accountActionRateLimiter,
  deleteAccount
);

export default router;
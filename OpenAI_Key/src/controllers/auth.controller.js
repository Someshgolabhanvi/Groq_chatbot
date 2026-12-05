
import Conversation from "../models/conversation.model.js";
import Memory from "../models/memory.model.js";
import RefreshToken from "../models/refreshToken.model.js";
import { comparePassword } from "../utils/password.util.js";

import mongoose from "mongoose";
import User from "../models/user.model.js";
import { hashPassword } from "../utils/password.util.js";

import {
  consumeActionToken
} from "../services/accountAction.service.js";

import {
  sendVerificationEmail,
  sendPasswordResetEmail
} from "../services/accountEmail.service.js";

import {
  revokeAllRefreshTokensForUser,
  createRefreshTokenSession,
  rotateRefreshToken,
  revokeRefreshToken
} from "../services/refreshToken.service.js";

import { registerUser, loginUser } from "../services/auth.service.js";
import { generateAccessToken } from "../utils/jwt.util.js";
import config from "../config/config.js";

import logger, {
  getSafeErrorMetadata
} from "../utils/logger.js";


export const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required"
      });
    }

    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (normalizedName.length < 2 || normalizedName.length > 50) {
      return res.status(400).json({
        success: false,
        message: "Name must contain between 2 and 50 characters"
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address"
      });
    }

    if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({
        success: false,
        message: "Password must contain 8 or more characters and not exceed 72 bytes"
      });
    }

    const { user, isExistingUnverified } = await registerUser({
      name: normalizedName,
      email: normalizedEmail,
      password
    });

    let emailSent = true;

    try {
      await sendVerificationEmail(user);
    } catch (emailError) {
      emailSent = false;

      logger.warn(
        getSafeErrorMetadata(emailError),
        "Verification email delivery failed"
      );
    }

    const message = emailSent
      ? isExistingUnverified
        ? "An unverified account already exists. A new verification email has been sent."
        : "Account created. Please check your email to verify your account."
      : isExistingUnverified
        ? "Your account is still unverified, but we couldn't send the email. Please use Resend verification email to try again."
        : "Account created, but we couldn't send the verification email. Please use Resend verification email to try again.";

    return res.status(isExistingUnverified ? 200 : 201).json({
      success: true,
      message,
      requiresVerification: true
    });
  } catch (error) {
    logger.error(
      {
        ...getSafeErrorMetadata(error),
        statusCode: error.statusCode
      },
      "Registration failed"
    );

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode === 409
        ? error.message
        : "Something went wrong during registration"
    });
  }
};


export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const user = await loginUser({
      email: email.trim().toLowerCase(),
      password
    });

    const accessToken = generateAccessToken(user.id);
    const refreshToken = await createRefreshTokenSession(user.id);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      accessToken,
      refreshToken,
      tokenType: "Bearer",
      expiresIn: config.jwt.accessExpiresIn,
      user
    });
  } catch (error) {
    logger.warn(
      {
        ...getSafeErrorMetadata(error),
        statusCode: error.statusCode
      },
      "Login failed"
    );

    return res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.statusCode === 401
          ? "Invalid email or password"
          : "Something went wrong during login"
    });
  }
};

export const refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (
      typeof refreshToken !== "string" ||
      !refreshToken.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Refresh token is required"
      });
    }

    const result = await rotateRefreshToken(refreshToken);
    const accessToken = generateAccessToken(result.userId);

    return res.status(200).json({
      success: true,
      message: "Token refreshed successfully",
      accessToken,
      refreshToken: result.refreshToken,
      tokenType: "Bearer",
      expiresIn: config.jwt.accessExpiresIn
    });
  } catch (error) {
    logger.warn(
      {
        ...getSafeErrorMetadata(error),
        statusCode: error.statusCode
      },
      "Refresh token operation failed"
    );

    return res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.statusCode === 401
          ? "Invalid or expired refresh token"
          : "Something went wrong while refreshing token"
    });
  }
};

export const getCurrentUser = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Authenticated user retrieved successfully",
    user: req.user
  });
};


export const deleteAccount = async (req, res) => {
  const { password } = req.body;

  if (typeof password !== "string" || !password.length) {
    return res.status(400).json({
      success: false,
      message: "Current password is required"
    });
  }

  const session = await mongoose.startSession();

  try {
    let passwordValid = false;

    await session.withTransaction(async () => {
      const user = await User.findById(req.user.id)
        .select("+password")
        .session(session);

      if (!user) {
        const error = new Error("Account not found");
        error.statusCode = 404;
        throw error;
      }

      passwordValid = await comparePassword(password, user.password);

      // Do not delete anything if password verification fails.
      if (!passwordValid) return;

      // Delete all data belonging to this user.
      await Conversation.deleteMany(
        { userId: req.user.id },
        { session }
      );

      await Memory.deleteMany(
        { userId: req.user.id },
        { session }
      );

      await RefreshToken.deleteMany(
        { userId: req.user.id },
        { session }
      );

      // Delete the user only after related data is removed.
      await User.deleteOne(
        { _id: req.user.id },
        { session }
      );
    });

    if (!passwordValid) {
      return res.status(401).json({
        success: false,
        message: "Incorrect password"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Your account and associated data have been permanently deleted"
    });
  } catch (error) {
    if (error.statusCode === 404) {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }

    logger.error(
      getSafeErrorMetadata(error),
      "Account deletion failed"
    );

    return res.status(500).json({
      success: false,
      message: "Something went wrong while deleting your account"
    });
  } finally {
    await session.endSession();
  }
};


export const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (
      typeof refreshToken !== "string" ||
      !refreshToken.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Refresh token is required"
      });
    }

    await revokeRefreshToken(refreshToken);

    return res.status(200).json({
      success: true,
      message: "Logout successful"
    });
  } catch (error) {
    logger.warn(
      {
        ...getSafeErrorMetadata(error),
        statusCode: error.statusCode
      },
      "Logout failed"
    );

    return res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.statusCode === 401
          ? "Invalid or expired refresh token"
          : "Something went wrong during logout"
    });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const { token } = req.body;

    const actionToken = await consumeActionToken({
      token,
      purpose: "email_verification"
    });

    const user = await User.findByIdAndUpdate(
      actionToken.userId,
      {
        $set: { emailVerified: true }
      },
      { returnDocument: "after" }
    );

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired link"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Email verified successfully. You can now log in."
    });
  } catch (error) {
    logger.warn(
      getSafeErrorMetadata(error),
      "Email verification failed"
    );

    return res.status(400).json({
      success: false,
      message: error.message || "Email verification failed"
    });
  }
};

export const resendVerification = async (req, res) => {
  const message =
    "If an eligible account exists, a verification email will be sent.";

  try {
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    if (!email) {
      return res.status(200).json({ success: true, message });
    }

    const user = await User.findOne({ email });

    if (user && user.emailVerified !== true) {
      try {
        await sendVerificationEmail(user);
      } catch (error) {
        logger.warn(
          getSafeErrorMetadata(error),
          "Verification email resend failed"
        );
      }
    }

    return res.status(200).json({ success: true, message });
  } catch (error) {
    logger.error(
      getSafeErrorMetadata(error),
      "Verification resend operation failed"
    );

    return res.status(200).json({ success: true, message });
  }
};

export const forgotPassword = async (req, res) => {
  const message =
    "If an account exists with that email, a password reset link will be sent.";

  try {
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    if (!email) {
      return res.status(200).json({ success: true, message });
    }

    const user = await User.findOne({
      email,
      emailVerified: true
    });

    if (user) {
      try {
        await sendPasswordResetEmail(user);
      } catch (error) {
        logger.warn(
          getSafeErrorMetadata(error),
          "Password reset email delivery failed"
        );
      }
    }

    return res.status(200).json({ success: true, message });
  } catch (error) {
    logger.error(
      getSafeErrorMetadata(error),
      "Forgot password operation failed"
    );

    return res.status(200).json({ success: true, message });
  }
};

export const resetPassword = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { token, password } = req.body;

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters and not exceed 72 bytes"
      });
    }

    const hashedPassword = await hashPassword(password);

    await session.withTransaction(async () => {
      const actionToken = await consumeActionToken({
        token,
        purpose: "password_reset",
        session
      });

      const result = await User.updateOne(
        { _id: actionToken.userId },
        {
          $set: {
            password: hashedPassword,
            passwordChangedAt: new Date()
          }
        },
        { session }
      );

      if (result.matchedCount !== 1) {
        const error = new Error("Invalid or expired link");
        error.statusCode = 400;
        throw error;
      }

      await revokeAllRefreshTokensForUser(
        actionToken.userId,
        session
      );
    });

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. Please log in with your new password."
    });
  } catch (error) {
    logger.warn(
      {
        ...getSafeErrorMetadata(error),
        statusCode: error.statusCode
      },
      "Password reset failed"
    );

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Password reset failed"
    });
  } finally {
    await session.endSession();
  }
};

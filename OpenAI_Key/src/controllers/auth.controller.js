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
  revokeAllRefreshTokensForUser
} from "../services/refreshToken.service.js";

import { registerUser,loginUser } from "../services/auth.service.js";
import { generateAccessToken } from "../utils/jwt.util.js";
import {
  createRefreshTokenSession,
  rotateRefreshToken,
  revokeRefreshToken
} from "../services/refreshToken.service.js";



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

    const user = await registerUser({
      name: normalizedName,
      email: normalizedEmail,
      password
    });

    try {
      await sendVerificationEmail(user);
    } catch (emailError) {
      // Account is already created. The user can request another link.
      console.error("Verification email delivery failed:", emailError);
    }

    return res.status(201).json({
      success: true,
      message: "Account created. Please check your email to verify your account."
    });
  } catch (error) {
    console.error("Registration error:", error);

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
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
      user
    });
  } catch (error) {
    console.error("Login error:", error.message);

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
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m"
    });
  } catch (error) {
    console.error("Refresh token error:", error.message);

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
    console.error("Logout error:", error.message);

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
        console.error("Resend verification failed:", error);
      }
    }

    return res.status(200).json({ success: true, message });
  } catch (error) {
    console.error("Resend verification error:", error);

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
        console.error("Password reset email failed:", error);
      }
    }

    return res.status(200).json({ success: true, message });
  } catch (error) {
    console.error("Forgot password error:", error);

    return res.status(200).json({ success: true, message });
  }
};

export const resetPassword = async (req, res) => {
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

    const actionToken = await consumeActionToken({
      token,
      purpose: "password_reset"
    });

    const hashedPassword = await hashPassword(password);

    const result = await User.updateOne(
      { _id: actionToken.userId },
      { $set: { password: hashedPassword } }
    );

    if (result.matchedCount !== 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired link"
      });
    }

    await revokeAllRefreshTokensForUser(actionToken.userId);

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. Please log in with your new password."
    });
  } catch (error) {
    console.error("Password reset error:", error);

    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.message || "Password reset failed"
    });
  }
};

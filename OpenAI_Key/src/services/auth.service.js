
import User from "../models/user.model.js";
import { hashPassword, comparePassword } from "../utils/password.util.js";


export const registerUser = async ({ name, email, password }) => {
  const existingUser = await User.findOne({ email });

  if (existingUser) {
    if (existingUser.emailVerified === true) {
      const error = new Error("Email is already registered");
      error.statusCode = 409;
      throw error;
    }

    return {
      user: existingUser,
      isExistingUnverified: true
    };
  }

  const hashedPassword = await hashPassword(password);

  try {
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      emailVerified: false
    });

    return {
      user,
      isExistingUnverified: false
    };
  } catch (error) {
    if (error.code === 11000) {
      // Handle a concurrent registration for the same email.
      const user = await User.findOne({ email });

      if (user && user.emailVerified !== true) {
        return {
          user,
          isExistingUnverified: true
        };
      }

      const duplicateError = new Error("Email is already registered");
      duplicateError.statusCode = 409;
      throw duplicateError;
    }

    throw error;
  }
};


export const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+password");

  if (!user) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  const isPasswordValid = await comparePassword(
    password,
    user.password
  );

  if (!isPasswordValid) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  if (user.emailVerified !== true) {
    const error = new Error("Please verify your email before logging in");
    error.statusCode = 403;
    throw error;
  }

  return {
    id: user._id,
    name: user.name,
    email: user.email
  };
};
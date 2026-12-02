
import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;

export const hashPassword = async (password) => {
  if (typeof password !== "string" || !password.length) {
    throw new Error("A valid password is required");
  }

  return bcrypt.hash(password, SALT_ROUNDS);
};

export const comparePassword = async (password, hashedPassword) => {
  if (
    typeof password !== "string" ||
    typeof hashedPassword !== "string" ||
    !hashedPassword
  ) {
    return false;
  }

  return bcrypt.compare(password, hashedPassword);
};

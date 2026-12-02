
import { sendEmail } from "./email.service.js";
import { generateActionToken } from "./accountAction.service.js";
import config from "../config/config.js";

const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);

const getFrontendUrl = () =>
  (config.frontend.url)
    .replace(/\/+$/, "");

export const sendVerificationEmail = async (user) => {
  const expiresIn = Number(
    config.email.verificationExpiresMinutes
  );

  const token = await generateActionToken({
    userId: user._id,
    purpose: "email_verification",
    expiresInMinutes: expiresIn
  });

  const link =
    `${getFrontendUrl()}/?action=verify&token=${encodeURIComponent(token)}`;

  const safeName = escapeHtml(user.name);

  await sendEmail({
    to: user.email,
    subject: "Verify your Groq AI Chatbot email",
    html: `
      <h2>Welcome, ${safeName}!</h2>
      <p>Please verify your email address to activate your account.</p>
      <p>
        <a href="${link}">Verify my email</a>
      </p>
      <p>This link expires in ${expiresIn} minutes.</p>
      <p>If you did not create this account, ignore this email.</p>
    `,
    text: `Welcome ${user.name}! Verify your email using this link: ${link}. The link expires in ${expiresIn} minutes.`
  });
};

export const sendPasswordResetEmail = async (user) => {
  const expiresIn = Number(
    config.email.passwordResetExpiresMinutes
  );

  const token = await generateActionToken({
    userId: user._id,
    purpose: "password_reset",
    expiresInMinutes: expiresIn
  });

  const link =
    `${getFrontendUrl()}/?action=reset&token=${encodeURIComponent(token)}`;

  const safeName = escapeHtml(user.name);

  await sendEmail({
    to: user.email,
    subject: "Reset your Groq AI Chatbot password",
    html: `
      <h2>Hello, ${safeName}!</h2>
      <p>We received a request to reset your password.</p>
      <p>
        <a href="${link}">Reset my password</a>
      </p>
      <p>This link expires in ${expiresIn} minutes.</p>
      <p>If you did not request this, ignore this email.</p>
    `,
    text: `Reset your password using this link: ${link}. The link expires in ${expiresIn} minutes.`
  });
};

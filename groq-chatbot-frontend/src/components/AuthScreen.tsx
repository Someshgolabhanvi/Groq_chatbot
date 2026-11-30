
import { useEffect, useState } from "react";
import type { ComponentProps } from "react";

import { useAuth } from "../context/AuthContext";

import {
  verifyEmail,
  resendVerification,
  requestPasswordReset,
  resetPassword
} from "../services/auth.service";

import "./AuthScreen.css";

type FormSubmitEvent = Parameters<
  NonNullable<ComponentProps<"form">["onSubmit"]>
>[0];

type AuthMode =
  | "login"
  | "register"
  | "forgot"
  | "verification"
  | "reset";

export default function AuthScreen() {
  const { login, register } = useAuth();

  const [mode, setMode] = useState<AuthMode>("login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    const action = params.get("action");
    const actionToken = params.get("token");

    if (action === "verify" && actionToken) {
      setMode("verification");
      setToken(actionToken);

      setSubmitting(true);

      verifyEmail(actionToken)
        .then((result) => {
          setNotice(result.message);
          setMode("login");
          window.history.replaceState({}, "", window.location.pathname);
        })
        .catch((err) => {
          setError(
            err instanceof Error
              ? err.message
              : "Email verification failed."
          );
        })
        .finally(() => setSubmitting(false));
    }

    if (action === "reset" && actionToken) {
      setMode("reset");
      setToken(actionToken);
    }

    if ((action === "verify" || action === "reset") && !actionToken) {
      setError("The link is invalid or missing its token.");
    }
  }, []);

  const clearMessages = () => {
    setError("");
    setNotice("");
  };

  const handleSubmit = async (event: FormSubmitEvent) => {
    event.preventDefault();

    clearMessages();
    setSubmitting(true);

    try {
      if (mode === "register") {
        await register(name, email, password);

        setMode("verification");
        setNotice(
          "Account created. Please check your email and verify your account before logging in."
        );
      } else if (mode === "login") {
        await login(email, password);
      } else if (mode === "forgot") {
        const result = await requestPasswordReset(email);
        setNotice(result.message);
      } else if (mode === "reset") {
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }

        const result = await resetPassword(token, password);

        setNotice(result.message);
        setPassword("");
        setConfirmPassword("");

        window.history.replaceState({}, "", window.location.pathname);
        setMode("login");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    clearMessages();
    setSubmitting(true);

    try {
      const result = await resendVerification(email);
      setNotice(result.message);
    } catch {
      setError("Unable to send verification email. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const isRegister = mode === "register";
  const isForgot = mode === "forgot";
  const isReset = mode === "reset";

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>
          {isRegister
            ? "Create your account"
            : isForgot
              ? "Forgot password?"
              : isReset
                ? "Reset your password"
                : mode === "verification"
                  ? "Verify your email"
                  : "Welcome back"}
        </h1>

        <p>
          {isRegister
            ? "Register to start using your AI chatbot."
            : isForgot
              ? "Enter your registered email to receive a password reset link."
              : isReset
                ? "Choose a new password for your account."
                : mode === "verification"
                  ? "Please verify your email address to continue."
                  : "Login to continue your conversations."}
        </p>

        {notice && (
          <div className="auth-success" role="status">
            {notice}
          </div>
        )}

        {mode === "verification" && (
          <>
            <div className="auth-field">
              <label htmlFor="verification-email">Email</label>
              <input
                id="verification-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Enter your email"
              />
            </div>

            <button
              type="button"
              className="auth-submit"
              onClick={handleResendVerification}
              disabled={submitting || !email.trim()}
            >
              {submitting ? "Please wait..." : "Resend verification email"}
            </button>
          </>
        )}

        {mode !== "verification" && (
          <form onSubmit={handleSubmit}>
            {isRegister && (
              <div className="auth-field">
                <label htmlFor="name">Name</label>
                <input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Enter your name"
                  required
                  autoComplete="name"
                />
              </div>
            )}

            {!isReset && (
              <div className="auth-field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Enter your email"
                  required
                  autoComplete="email"
                />
              </div>
            )}

            {mode === "login" && (
              <div className="auth-field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                />
              </div>
            )}

            {(isRegister || isReset) && (
              <>
                <div className="auth-field">
                  <label htmlFor="password">Password</label>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                </div>

                <div className="auth-field">
                  <label htmlFor="confirm-password">
                    Confirm password
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(event.target.value)
                    }
                    placeholder="Confirm your password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                </div>
              </>
            )}

            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={submitting}
            >
              {submitting
                ? "Please wait..."
                : isRegister
                  ? "Create account"
                  : isForgot
                    ? "Send reset link"
                    : isReset
                      ? "Reset password"
                      : "Login"}
            </button>
          </form>
        )}

        {error && mode === "verification" && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <div className="auth-switch">
          {mode === "login" && (
            <>
              <button
                type="button"
                className="auth-link-button"
                onClick={() => {
                  clearMessages();
                  setMode("forgot");
                }}
              >
                Forgot password?
              </button>

              <p>
                Don't have an account?
                <button
                  type="button"
                  onClick={() => {
                    clearMessages();
                    setMode("register");
                  }}
                >
                  Register
                </button>
              </p>
            </>
          )}

          {mode === "register" && (
            <p>
              Already have an account?
              <button
                type="button"
                onClick={() => {
                  clearMessages();
                  setMode("login");
                }}
              >
                Login
              </button>
            </p>
          )}

          {(isForgot || isReset || mode === "verification") && (
            <button
              type="button"
              onClick={() => {
                clearMessages();
                setMode("login");
                window.history.replaceState({}, "", window.location.pathname);
              }}
            >
              Back to login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
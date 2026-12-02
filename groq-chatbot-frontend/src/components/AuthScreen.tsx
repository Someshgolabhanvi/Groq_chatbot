import { useEffect, useState } from "react";
import type { ComponentProps } from "react";
import { useAuth } from "../context/useAuth";
import { verifyEmail, resendVerification, requestPasswordReset, resetPassword } from "../services/auth.service";
import "./AuthScreen.css";

type FormSubmitEvent = Parameters<NonNullable<ComponentProps<"form">["onSubmit"]>>[0];
type AuthMode = "login" | "register" | "forgot" | "verification" | "reset";

const verificationRequests = new Map<string, Promise<{ message: string }>>();

const getInitialAuthState = (): { mode: AuthMode; token: string; error: string } => {
  const params = new URLSearchParams(window.location.search);
  const action = params.get("action");
  const token = params.get("token") || "";
  if (action === "verify") return token
    ? { mode: "verification", token, error: "" }
    : { mode: "verification", token: "", error: "The link is invalid or missing its token." };
  if (action === "reset") return token
    ? { mode: "reset", token, error: "" }
    : { mode: "reset", token: "", error: "The link is invalid or missing its token." };
  return { mode: "login", token: "", error: "" };
};

export default function AuthScreen() {
  const { login, register } = useAuth();
  const [initialState] = useState(getInitialAuthState);
  const [mode, setMode] = useState<AuthMode>(initialState.mode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [token] = useState(initialState.token);
  const [error, setError] = useState(initialState.error);
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(initialState.mode === "verification" && Boolean(initialState.token));

  useEffect(() => {
    if (initialState.mode !== "verification" || !initialState.token) return;
    let mounted = true;
    let request = verificationRequests.get(initialState.token);
    if (!request) {
      request = verifyEmail(initialState.token);
      verificationRequests.set(initialState.token, request);
      void request.finally(() => verificationRequests.delete(initialState.token)).catch(() => undefined);
    }
    request.then((result) => {
      if (!mounted) return;
      setNotice(result.message);
      setMode("login");
      window.history.replaceState({}, "", window.location.pathname);
    }).catch((err: unknown) => {
      if (mounted) setError(err instanceof Error ? err.message : "Email verification failed.");
    }).finally(() => {
      if (mounted) setSubmitting(false);
    });
    return () => { mounted = false; };
  }, [initialState.mode, initialState.token]);

  const clearMessages = () => { setError(""); setNotice(""); };

  const handleSubmit = async (event: FormSubmitEvent) => {
    event.preventDefault();
    if (submitting) return;
    clearMessages();
    setSubmitting(true);
    try {
      if (mode === "register") {
        if (new TextEncoder().encode(password).length > 72) throw new Error("Password must not exceed 72 UTF-8 bytes.");
        await register(name.trim(), email.trim(), password);
        setMode("verification");
        setNotice("Account created. Please check your email and verify your account before logging in.");
      } else if (mode === "login") {
        await login(email.trim(), password);
      } else if (mode === "forgot") {
        const result = await requestPasswordReset(email.trim());
        setNotice(result.message);
      } else if (mode === "reset") {
        if (password !== confirmPassword) throw new Error("Passwords do not match.");
        if (new TextEncoder().encode(password).length > 72) throw new Error("Password must not exceed 72 UTF-8 bytes.");
        const result = await resetPassword(token, password);
        setNotice(result.message);
        setPassword("");
        setConfirmPassword("");
        window.history.replaceState({}, "", window.location.pathname);
        setMode("login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally { setSubmitting(false); }
  };

  const handleResendVerification = async () => {
    if (submitting || !email.trim()) return;
    clearMessages();
    setSubmitting(true);
    try {
      const result = await resendVerification(email.trim());
      setNotice(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send verification email. Please try again.");
    } finally { setSubmitting(false); }
  };

  const isRegister = mode === "register";
  const isForgot = mode === "forgot";
  const isReset = mode === "reset";

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>{isRegister ? "Create your account" : isForgot ? "Forgot password?" : isReset ? "Reset your password" : mode === "verification" ? "Verify your email" : "Welcome back"}</h1>
        <p>{isRegister ? "Register to start using your AI chatbot." : isForgot ? "Enter your registered email to receive a password reset link." : isReset ? "Choose a new password for your account." : mode === "verification" ? "Please verify your email address to continue." : "Login to continue your conversations."}</p>
        {notice && <div className="auth-success" role="status">{notice}</div>}
        {mode === "verification" && (
          <>
            <div className="auth-field">
              <label htmlFor="verification-email">Email</label>
              <input id="verification-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Enter your email" autoComplete="email" />
            </div>
            <button type="button" className="auth-submit" onClick={() => void handleResendVerification()} disabled={submitting || !email.trim()}>{submitting ? "Please wait..." : "Resend verification email"}</button>
          </>
        )}
        {mode !== "verification" && (
          <form onSubmit={(event) => void handleSubmit(event)}>
            {isRegister && <div className="auth-field"><label htmlFor="name">Name</label><input id="name" type="text" value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter your name" required autoComplete="name" maxLength={100} /></div>}
            {!isReset && <div className="auth-field"><label htmlFor="email">Email</label><input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Enter your email" required autoComplete="email" /></div>}
            {mode === "login" && <div className="auth-field"><label htmlFor="password">Password</label><input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" required autoComplete="current-password" /></div>}
            {(isRegister || isReset) && <>
              <div className="auth-field"><label htmlFor="password">Password</label><input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" required minLength={8} autoComplete="new-password" /></div>
              <div className="auth-field"><label htmlFor="confirm-password">Confirm password</label><input id="confirm-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Confirm your password" required minLength={8} autoComplete="new-password" /></div>
            </>}
            {error && <div className="auth-error" role="alert">{error}</div>}
            <button type="submit" className="auth-submit" disabled={submitting}>{submitting ? "Please wait..." : isRegister ? "Create account" : isForgot ? "Send reset link" : isReset ? "Reset password" : "Login"}</button>
          </form>
        )}
        {error && mode === "verification" && <div className="auth-error" role="alert">{error}</div>}
        <div className="auth-switch">
          {mode === "login" && <>
            <button type="button" className="auth-link-button" onClick={() => { clearMessages(); setMode("forgot"); }}>Forgot password?</button>
            <p>Don't have an account? <button type="button" onClick={() => { clearMessages(); setMode("register"); }}>Register</button></p>
          </>}
          {mode === "register" && <p>Already have an account? <button type="button" onClick={() => { clearMessages(); setMode("login"); }}>Login</button></p>}
          {(isForgot || isReset || mode === "verification") && <button type="button" onClick={() => { clearMessages(); setMode("login"); window.history.replaceState({}, "", window.location.pathname); }}>Back to login</button>}
        </div>
      </div>
    </div>
  );
}

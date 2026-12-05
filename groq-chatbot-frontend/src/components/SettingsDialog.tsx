
import { useState } from "react";
import type { AuthUser } from "../services/auth.service";
import Dialog from "./common/Dialog";
import "./SettingsDialog.css";

interface Props {
  user: AuthUser;
  onClose: () => void;
  onDelete: (password: string) => Promise<void>;
}

const SettingsDialog = ({ user, onClose, onDelete }: Props) => {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleContinue = () => {
    if (!password) {
      setError("Enter your current password.");
      return;
    }

    setError("");
    setConfirmationOpen(true);
  };

  const handleConfirmDelete = async (value?: string) => {
    if (value !== "DELETE") {
      setError("Type DELETE exactly to confirm.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await onDelete(password);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Account deletion failed. Please try again."
      );
      setLoading(false);
    }
  };

  const closeConfirmation = () => {
    if (loading) return;
    setConfirmationOpen(false);
    setError("");
  };

  return (
    <>
      <div
        className="settings-overlay"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !loading) {
            onClose();
          }
        }}
      >
        <section
          className="settings-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
        >
          <header className="settings-header">
            <div>
              <h2 id="settings-title">Account settings</h2>
              <p>Manage your account and security.</p>
            </div>

            <button
              type="button"
              className="settings-close"
              onClick={onClose}
              disabled={loading}
              aria-label="Close settings"
            >
              ×
            </button>
          </header>

          <section className="settings-section">
            <h3>Profile</h3>

            <div className="settings-profile">
              <div className="settings-avatar">
                {user.name.charAt(0).toUpperCase()}
              </div>

              <div>
                <strong>{user.name}</strong>
                <p>{user.email}</p>
              </div>
            </div>
          </section>

          <section className="settings-section">
            <h3>Security</h3>
            <p className="settings-description">
              Your account is protected by your password and
              authenticated sessions. You can change your
              password using the password recovery flow.
            </p>
          </section>

          <section className="settings-danger">
            <h3>Danger zone</h3>

            <p>
              Permanently delete your account, conversations,
              saved memories, and login sessions. This action
              cannot be undone.
            </p>

            <label htmlFor="delete-account-password">
              Current password
            </label>

            <div className="settings-password">
              <input
                id="delete-account-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your current password"
                autoComplete="current-password"
                disabled={loading}
              />

              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <button
              type="button"
              className="settings-delete-button"
              onClick={handleContinue}
              disabled={!password || loading}
            >
              Continue to deletion
            </button>

            {error && !confirmationOpen && (
              <p className="settings-error" role="alert">
                {error}
              </p>
            )}
          </section>
        </section>
      </div>

      <Dialog
        key={confirmationOpen ? "delete-confirm-open" : "delete-confirm-closed"}
        open={confirmationOpen}
        title="Permanently delete account?"
        description="This will permanently delete your account, conversations, saved memories, and login sessions. Type DELETE to confirm. This action cannot be undone."
        mode="input"
        inputPlaceholder="Type DELETE"
        confirmText="Permanently delete"
        loading={loading}
        error={error}
        onClose={closeConfirmation}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
};

export default SettingsDialog;
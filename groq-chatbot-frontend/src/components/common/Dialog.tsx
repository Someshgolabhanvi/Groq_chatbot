
import { useEffect, useState } from "react";
import "./Dialog.css";

interface DialogProps {
  open: boolean;
  title: string;
  description?: string;
  mode: "input" | "confirm";
  inputValue?: string;
  inputPlaceholder?: string;
  confirmText?: string;
  loading?: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: (value?: string) => void;
}

function Dialog({
  open,
  title,
  description,
  mode,
  inputValue = "",
  inputPlaceholder = "Enter value",
  confirmText = "Confirm",
  loading = false,
  error = "",
  onClose,
  onConfirm
}: DialogProps) {
  const [value, setValue] = useState(inputValue);

  useEffect(() => {
    if (open) {
      setValue(inputValue);
    }
  }, [open, inputValue]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) {
        onClose();
      }

      if (event.key === "Enter" && mode === "input" && !loading) {
        event.preventDefault();
        if (value.trim()) onConfirm(value.trim());
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, loading, mode, value, onClose, onConfirm]);

  if (!open) return null;

  return (
    <div
      className="dialog-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) {
          onClose();
        }
      }}
    >
      <div
        className="dialog-container"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
      >
        <h2 id="dialog-title">{title}</h2>

        {description && (
          <p className="dialog-description">{description}</p>
        )}

        {mode === "input" && (
          <input
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={inputPlaceholder}
            disabled={loading}
          />
        )}

        {error && (
          <p className="dialog-error">{error}</p>
        )}

        <div className="dialog-actions">
          <button
            className="dialog-cancel"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </button>

          <button
            className="dialog-confirm"
            onClick={() =>
              onConfirm(mode === "input" ? value.trim() : undefined)
            }
            disabled={
              loading || (mode === "input" && !value.trim())
            }
          >
            {loading ? "Please wait..." : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export default Dialog;
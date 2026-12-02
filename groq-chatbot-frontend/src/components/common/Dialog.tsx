import { useEffect, useRef, useState } from "react";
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
  onConfirm: (value?: string) => void | Promise<void>;
}

function Dialog({ open, title, description, mode, inputValue = "", inputPlaceholder = "Enter value", confirmText = "Confirm", loading = false, error = "", onClose, onConfirm }: DialogProps) {
  const [value, setValue] = useState(inputValue);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTarget = mode === "input" ? inputRef.current : dialogRef.current?.querySelector<HTMLElement>("button");
    focusTarget?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) {
        event.preventDefault();
        onClose();
      }
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])'
        ));
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, mode, loading, onClose]);

  if (!open) return null;

  const submit = () => {
    if (loading || (mode === "input" && !value.trim())) return;
    void onConfirm(mode === "input" ? value.trim() : undefined);
  };

  return (
    <div className="dialog-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !loading) onClose();
    }}>
      <div ref={dialogRef} className="dialog-container" role="dialog" aria-modal="true" aria-labelledby="dialog-title" aria-describedby={description ? "dialog-description" : undefined}>
        <h2 id="dialog-title">{title}</h2>
        {description && <p id="dialog-description" className="dialog-description">{description}</p>}
        {mode === "input" && (
          <input ref={inputRef} value={value} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => {
            if (event.key === "Enter") { event.preventDefault(); submit(); }
          }} placeholder={inputPlaceholder} disabled={loading} maxLength={120} />
        )}
        {error && <p className="dialog-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="dialog-cancel" onClick={onClose} disabled={loading}>Cancel</button>
          <button type="button" className="dialog-confirm" onClick={submit} disabled={loading || (mode === "input" && !value.trim())}>
            {loading ? "Please wait..." : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export default Dialog;

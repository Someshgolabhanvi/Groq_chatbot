
import { useEffect, useRef } from "react";

interface Props {
  onSend: (message: string) => Promise<void>;
  onStop: () => void;
  disabled: boolean;
  sending: boolean;
  value: string;
  onChange: (value: string) => void;
  onCancelEdit: () => void;
  isEditing: boolean;
}

function ChatInput({
  onSend,
  onStop,
  disabled,
  sending,
  value,
  onChange,
  onCancelEdit,
  isEditing,
}: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const MAX_HEIGHT = 180;

  // Automatically resize the textarea when its content changes.
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "auto";

    const nextHeight = Math.min(textarea.scrollHeight, MAX_HEIGHT);

    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY =
      textarea.scrollHeight > MAX_HEIGHT ? "auto" : "hidden";
  }, [value]);

  const handleSubmit = async () => {
    if (!value.trim() || disabled || sending) return;
    await onSend(value.trim());
  };

  return (
    <div className="input-wrapper">
      <textarea
        ref={textareaRef}
        aria-label={isEditing ? "Edit message" : "Message Groq AI"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (
            event.key === "Enter" &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            void handleSubmit();
          }

          if (event.key === "Escape" && isEditing) {
            onCancelEdit();
          }
        }}
        placeholder={isEditing ? "Edit your message..." : "Message Groq AI..."}
        rows={1}
        disabled={disabled || sending}
      />

      {isEditing && !sending && (
        <button
          type="button"
          className="cancel-edit-button"
          onClick={onCancelEdit}
          aria-label="Cancel editing"
        >
          Cancel
        </button>
      )}

      {sending ? (
        <button
          type="button"
          className="stop-button"
          onClick={onStop}
          aria-label="Stop generation"
        >
          ■
        </button>
      ) : (
        <button
          type="button"
          className="send-button"
          onClick={() => void handleSubmit()}
          disabled={disabled || !value.trim()}
          aria-label={isEditing ? "Save edited message" : "Send message"}
        >
          ↑
        </button>
      )}

      <div className="input-hint">
        {sending
          ? "Groq AI is generating... Click ■ to stop"
          : isEditing
            ? "Enter to update · Escape to cancel · Shift + Enter for a new line"
            : "Enter to send · Shift + Enter for a new line"}
      </div>
    </div>
  );
}

export default ChatInput;
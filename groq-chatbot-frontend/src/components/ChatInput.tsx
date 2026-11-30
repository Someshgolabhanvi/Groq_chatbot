
import { useState } from "react";

interface Props {
  onSend: (message: string) => Promise<void>;
  onStop: () => void;
  disabled: boolean;
  sending: boolean;
}

function ChatInput({ onSend, onStop, disabled, sending }: Props) {
  const [message, setMessage] = useState("");

  const handleSubmit = async () => {
    if (!message.trim() || disabled || sending) {
      return;
    }

    const currentMessage = message.trim();

    await onSend(currentMessage);
    setMessage("");
  };

  return (
    <div className="input-wrapper">
      <textarea
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            handleSubmit();
          }
        }}
        placeholder="Message Groq AI..."
        rows={1}
        disabled={disabled || sending}
      />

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
          onClick={handleSubmit}
          disabled={disabled || !message.trim()}
          aria-label="Send message"
        >
          ↑
        </button>
      )}

      <div className="input-hint">
        {sending
          ? "Groq AI is generating... Click ■ to stop"
          : "Enter to send · Shift + Enter for a new line"}
      </div>
    </div>
  );
}

export default ChatInput;
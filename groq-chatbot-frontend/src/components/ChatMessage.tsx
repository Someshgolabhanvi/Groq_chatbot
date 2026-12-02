
import { useState } from "react";

import type { ChatMessage as ChatMessageType } from "../types/chat.types";
import MarkdownRenderer from "./MarkdownRenderer";

interface Props {
  message: ChatMessageType;
  streaming?: boolean;
  stopped?: boolean;
  messageIndex: number;
  onEdit: (index: number) => void;
  onContinue?: () => void;
  onRegenerate?: () => void;
}

const ActionIcon = ({
  type
}: {
  type: "copy" | "edit" | "continue" | "regenerate";
}) => {
  const paths = {
    copy: (
      <>
        <rect x="8" y="8" width="12" height="12" rx="2" />
        <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
      </>
    ),
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4Z" />
      </>
    ),
    continue: (
      <>
        <path d="M5 4l14 8-14 8z" />
      </>
    ),
    regenerate: (
      <>
        <path d="M20 7v5h-5" />
        <path d="M4 17v-5h5" />
        <path d="M5.6 9a7 7 0 0 1 11.8-2L20 12" />
        <path d="M18.4 15a7 7 0 0 1-11.8 2L4 12" />
      </>
    )
  };

  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[type]}
    </svg>
  );
};

const ChatMessage = ({
  message,
  streaming = false,
  stopped = false,
  messageIndex,
  onEdit,
  onContinue,
  onRegenerate
}: Props) => {
  const [copied, setCopied] = useState(false);

  const isUser = message.role === "user";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);

      window.setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy message:", error);
    }
  };

  return (
    <div
      className={`message-row ${
        isUser ? "user-row" : "assistant-row"
      }`}
    >
      <div
        className={`message-avatar ${
          isUser ? "user-avatar" : "assistant-avatar"
        }`}
      >
        {isUser ? "Y" : "AI"}
      </div>

      <div className="message-content">
        <div className="message-role">
          {isUser ? "You" : "Groq AI"}
        </div>

        <div
          className={`message-text ${
            isUser ? "user-message" : "assistant-message"
          }`}
        >
          {isUser ? (
            <div>{message.content}</div>
          ) : (
            <>
              <MarkdownRenderer content={message.content} />

              {streaming && (
                <span className="streaming-cursor" />
              )}
            </>
          )}
        </div>

        {stopped && !isUser && (
          <div className="generation-stopped">
            Generation stopped
          </div>
        )}

        {!streaming && (
          <div className="message-actions">
            <button
              type="button"
              className="message-action-button"
              onClick={handleCopy}
              title={copied ? "Copied!" : "Copy"}
              aria-label={copied ? "Copied" : "Copy message"}
            >
              {copied ? "✓" : <ActionIcon type="copy" />}
            </button>

            {isUser && (
              <button
                type="button"
                className="message-action-button"
                onClick={() => onEdit(messageIndex)}
                title="Edit message"
                aria-label="Edit message"
              >
                <ActionIcon type="edit" />
              </button>
            )}

            {!isUser && (
              <>
                {stopped && onContinue && (
                  <button
                    type="button"
                    className="message-action-button"
                    onClick={onContinue}
                    title="Continue generating"
                    aria-label="Continue generating"
                  >
                    <ActionIcon type="continue" />
                  </button>
                )}

                {onRegenerate && (
                  <button
                    type="button"
                    className="message-action-button"
                    onClick={onRegenerate}
                    title="Regenerate response"
                    aria-label="Regenerate response"
                  >
                    <ActionIcon type="regenerate" />
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatMessage;
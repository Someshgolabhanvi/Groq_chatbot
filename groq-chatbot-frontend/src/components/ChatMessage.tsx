
import { useState } from "react";

import type {
  ChatMessage as ChatMessageType
} from "../types/chat.types";

import MarkdownRenderer from "./MarkdownRenderer";

interface Props {
  message: ChatMessageType;
  streaming?: boolean;
  stopped?: boolean;
  onContinue?: () => void;
  onRegenerate?: () => void;
}

function ChatMessage({
  message,
  streaming = false,
  stopped = false,
  onContinue,
  onRegenerate
}: Props) {
  const isUser = message.role === "user";

  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 2000);

    } catch (error) {
      console.error("Failed to copy response:", error);
    }
  };

  return (
    <div className={`message-row ${isUser ? "user-row" : "assistant-row"}`}>

      <div className={`message-avatar ${isUser ? "user-avatar" : "assistant-avatar"}`}>
        {isUser ? "Y" : "AI"}
      </div>

      <div className={`message-content ${isUser ? "user-message" : "assistant-message"}`}>

        <div className="message-role">
          {isUser ? "You" : "Groq AI"}
        </div>

        <div className="message-text">
          {isUser ? (
            message.content
          ) : (
            <>
              <MarkdownRenderer content={message.content} />
              {streaming && <span className="streaming-cursor" />}
            </>
          )}
        </div>

        {!isUser && stopped && (
          <div className="generation-stopped">
            Generation stopped
          </div>
        )}

        {!isUser && (
          <div className="message-actions">

            <button
              type="button"
              onClick={handleCopy}
              className="copy-response-button"
              title="Copy response"
            >
              {copied ? "Copied!" : "Copy"}
            </button>

            {!isUser && stopped && (
              <>
                <button
                  type="button"
                  onClick={onContinue}
                  className="continue-button"
                >
                  Continue
                </button>

                <button
                  type="button"
                  onClick={onRegenerate}
                  className="regenerate-button"
                >
                  Regenerate
                </button>
              </>
            )}

          </div>
        )}

      </div>
    </div>
  );
}

export default ChatMessage;
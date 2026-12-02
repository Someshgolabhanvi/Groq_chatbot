
import { useEffect, useRef, useState } from "react";

import Sidebar from "../components/Sidebar";
import ChatMessage from "../components/ChatMessage";
import ChatInput from "../components/ChatInput";

import { useChat } from "../hooks/useChat";
import { useAuth } from "../context/useAuth";

import type { Theme } from "../App";

import "../App.css";

interface ChatPageProps {
  theme: Theme;
  onToggleTheme: () => void;
}

const ChatPage = ({ theme, onToggleTheme }: ChatPageProps) => {
  const { user, logout } = useAuth();

  const {
    messages,
    conversations,
    activeConversationId,
    loading,
    sending,
    error,
    startNewChat,
    selectConversation,
    sendMessage,
    editMessage,
    renameConversation,
    deleteConversation,
    stopGeneration,
    streamingMessage,
    stopped,
    retryLastMessage,
    lastFailedMessage,
    continueLastResponse,
    regenerateLastResponse
  } = useChat();

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [draftMessage, setDraftMessage] = useState("");
  const [editingMessageIndex, setEditingMessageIndex] = useState<number | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: streamingMessage ? "auto" : "smooth",
      block: "end"
    });
  }, [messages, sending, streamingMessage]);

  const handleEditMessage = (index: number) => {
    const selectedMessage = messages[index];

    if (!selectedMessage || selectedMessage.role !== "user") {
      return;
    }

    setDraftMessage(selectedMessage.content);
    setEditingMessageIndex(index);
  };

  const handleCancelEdit = () => {
    setDraftMessage("");
    setEditingMessageIndex(null);
  };

  const handleSendMessage = async (content: string) => {
    const trimmedMessage = content.trim();

    if (!trimmedMessage || sending) {
      return;
    }

    if (editingMessageIndex !== null) {
      const messageIndex = editingMessageIndex;

      setEditingMessageIndex(null);
      setDraftMessage("");

      await editMessage(trimmedMessage, messageIndex);
      return;
    }

    await sendMessage(trimmedMessage);
    setDraftMessage("");
  };

  const handleStartNewChat = () => {
    handleCancelEdit();
    startNewChat();
  };

  const handleSelectConversation = (id: string) => {
    handleCancelEdit();
    selectConversation(id);
  };

  return (
    <div className="app-layout">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        onNewChat={handleStartNewChat}
        onSelect={handleSelectConversation}
        onRename={renameConversation}
        onDelete={deleteConversation}
      />

      <main className="chat-main">
        <header className="chat-header">
          <div>
            <h2>Groq AI Assistant</h2>

            <span className="status-text">
              <span className="status-dot" />
              Ready to help
            </span>
          </div>

          <div className="user-actions">
            <button
              type="button"
              className="theme-toggle"
              onClick={onToggleTheme}
              title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            >
              <span aria-hidden="true">
                {theme === "light" ? "☾" : "☀"}
              </span>

              <span className="theme-toggle-label">
                {theme === "light" ? "Dark" : "Light"}
              </span>
            </button>

            <span className="user-email">
              {user?.email}
            </span>

            <button
              type="button"
              className="logout-button"
              onClick={() => void logout()}
            >
              Logout
            </button>
          </div>
        </header>

        <section className="chat-content">
          {loading ? (
            <div className="center-message">
              Loading conversation...
            </div>
          ) : messages.length === 0 ? (
            <div className="welcome-screen">
              <div className="welcome-icon">✦</div>

              <h1>How can I help you today?</h1>

              <p>
                Ask questions, explore ideas, or learn
                something new with Groq AI.
              </p>

              <div className="suggestion-grid">
                <button
                  onClick={() =>
                    sendMessage("Explain React hooks with examples")
                  }
                  disabled={sending}
                >
                  <strong>Learn React</strong>
                  <span>Explain React hooks with examples</span>
                </button>

                <button
                  onClick={() =>
                    sendMessage("Explain Node.js architecture")
                  }
                  disabled={sending}
                >
                  <strong>Explore backend</strong>
                  <span>Explain Node.js architecture</span>
                </button>

                <button
                  onClick={() =>
                    sendMessage("Give me a JavaScript coding challenge")
                  }
                  disabled={sending}
                >
                  <strong>Practice coding</strong>
                  <span>Give me a JavaScript coding challenge</span>
                </button>

                <button
                  onClick={() =>
                    sendMessage("Explain how large language models work")
                  }
                  disabled={sending}
                >
                  <strong>Understand AI</strong>
                  <span>Explain how LLMs work</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="messages-container">
              {messages.map((message, index) => {
                const isLastMessage = index === messages.length - 1;

                return (
                  <ChatMessage
                    key={`${index}-${message.role}`}
                    message={message}
                    messageIndex={index}
                    onEdit={handleEditMessage}
                    streaming={
                      isLastMessage &&
                      message.role === "assistant" &&
                      streamingMessage
                    }
                    stopped={
                      isLastMessage &&
                      message.role === "assistant" &&
                      stopped
                    }
                    onContinue={
                      isLastMessage && message.role === "assistant"
                        ? continueLastResponse
                        : undefined
                    }
                    onRegenerate={
                      isLastMessage && message.role === "assistant"
                        ? regenerateLastResponse
                        : undefined
                    }
                  />
                );
              })}

              {sending && (
                <div className="typing-indicator">
                  <span />
                  <span />
                  <span />
                  <p>Groq AI is thinking...</p>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </section>

        <footer className="chat-footer">
          {error && (
            <div className="error-message">
              <span>{error}</span>

              <button
                type="button"
                onClick={retryLastMessage}
                disabled={sending || !lastFailedMessage}
                className="retry-button"
              >
                Retry
              </button>
            </div>
          )}

          <ChatInput
            onSend={handleSendMessage}
            disabled={loading}
            onStop={stopGeneration}
            sending={sending}
            value={draftMessage}
            onChange={setDraftMessage}
            onCancelEdit={handleCancelEdit}
            isEditing={editingMessageIndex !== null}
          />

          <p className="disclaimer">
            AI can make mistakes. Verify important information.
          </p>
        </footer>
      </main>
    </div>
  );
};

export default ChatPage;
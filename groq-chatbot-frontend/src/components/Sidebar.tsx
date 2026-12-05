
import { useState } from "react";
import type { ConversationSummary } from "../types/chat.types";
import Dialog from "./common/Dialog";

interface Props {
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  onNewChat: () => void;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  mobileOpen: boolean;
  onClose: () => void;
}

type DialogState =
  | {
      type: "rename";
      conversation: ConversationSummary;
    }
  | {
      type: "delete";
      conversation: ConversationSummary;
    }
  | null;

function Sidebar({
  conversations,
  activeConversationId,
  onNewChat,
  onSelect,
  onRename,
  onDelete,
  mobileOpen,
  onClose
}: Props) {
  const [dialog, setDialog] = useState<DialogState>(null);
  const [dialogLoading, setDialogLoading] = useState(false);
  const [dialogError, setDialogError] = useState("");

  const closeDialog = () => {
    if (dialogLoading) return;

    setDialog(null);
    setDialogError("");
  };

  const openRenameDialog = (
    conversation: ConversationSummary
  ) => {
    setDialogError("");
    setDialog({
      type: "rename",
      conversation
    });
  };

  const openDeleteDialog = (
    conversation: ConversationSummary
  ) => {
    setDialogError("");
    setDialog({
      type: "delete",
      conversation
    });
  };

  const handleDialogConfirm = async (value?: string) => {
    if (!dialog || dialogLoading) return;

    setDialogLoading(true);
    setDialogError("");

    try {
      if (dialog.type === "rename") {
        if (!value?.trim()) return;

        if (value.trim() === dialog.conversation.title) {
          setDialog(null);
          return;
        }

        await onRename(
          dialog.conversation.conversationId,
          value.trim()
        );
      }

      if (dialog.type === "delete") {
        await onDelete(
          dialog.conversation.conversationId
        );
      }

      setDialog(null);
    } catch (error) {
      setDialogError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setDialogLoading(false);
    }
  };

  return (
    <>
      <aside
        className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}
        aria-label="Conversation history"
        aria-hidden={!mobileOpen && window.innerWidth <= 600}
      >
        <div className="sidebar-header">
          <div className="brand">
            <span className="brand-icon">G</span>
            <span>Groq Chat</span>
          </div>

          <button
            type="button"
            className="sidebar-close-button"
            onClick={onClose}
            aria-label="Close conversation history"
          >
            ×
          </button>
        </div>

        <button
          type="button"
          className="new-chat-button"
          onClick={onNewChat}
        >
          <span>＋</span>
          New chat
        </button>

        <div className="history-heading">
          Your conversations
        </div>

        <div className="conversation-list">
          {conversations.length === 0 ? (
            <div className="empty-history">
              No conversations yet.
            </div>
          ) : (
            conversations.map((conversation) => (
              <div
                key={conversation.conversationId}
                className={`conversation-item ${
                  activeConversationId ===
                  conversation.conversationId
                    ? "active-conversation"
                    : ""
                }`}
              >
                <button
                  type="button"
                  className="conversation-title"
                  onClick={() =>
                    onSelect(conversation.conversationId)
                  }
                  title={conversation.title}
                >
                  {conversation.title || "Untitled conversation"}
                </button>

                <div className="conversation-actions">
                  <button
                    type="button"
                    title="Rename"
                    aria-label="Rename conversation"
                    onClick={() =>
                      openRenameDialog(conversation)
                    }
                  >
                    ✎
                  </button>

                  <button
                    type="button"
                    title="Delete"
                    aria-label="Delete conversation"
                    onClick={() =>
                      openDeleteDialog(conversation)
                    }
                  >
                    ×
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="sidebar-footer">
          Powered by Groq API
        </div>
      </aside>

      {dialog && (
        <Dialog
          key={`${dialog.type}-${dialog.conversation.conversationId}`}
          open={true}
          mode={dialog.type === "rename" ? "input" : "confirm"}
          title={
            dialog.type === "rename"
              ? "Rename conversation"
              : "Delete conversation?"
          }
          description={
            dialog.type === "rename"
              ? "Enter a new name for this conversation."
              : `Are you sure you want to delete "${dialog.conversation.title}"? This action cannot be undone.`
          }
          inputValue={
            dialog.type === "rename"
              ? dialog.conversation.title
              : ""
          }
          inputPlaceholder="Conversation name"
          confirmText={
            dialog.type === "rename" ? "Save changes" : "Delete"
          }
          loading={dialogLoading}
          error={dialogError}
          onClose={closeDialog}
          onConfirm={handleDialogConfirm}
        />
      )}
    </>
  );
}

export default Sidebar;
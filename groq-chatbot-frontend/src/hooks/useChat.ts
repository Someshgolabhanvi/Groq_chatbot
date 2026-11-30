
import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import type {
  ChatMessage,
  ConversationSummary
} from "../types/chat.types";

import {
  streamMessage,
  getConversations,
  getConversation,
  renameConversation as renameChat,
  deleteConversation as deleteChat
} from "../services/chat.service";

const ACTIVE_CONVERSATION_KEY = "groq-active-conversation";

export const useChat = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [conversations, setConversations] = useState<
    ConversationSummary[]
  >([]);

  const [activeConversationId, setActiveConversationId] =
    useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  
  const [streamingMessage, setStreamingMessage] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [lastFailedMessage, setLastFailedMessage] = useState("");

  // Keeps track of the current streaming request.
  const abortControllerRef = useRef<AbortController | null>(null);

  // Prevents multiple simultaneous messages.
  const sendingRef = useRef(false);

  // Fetch sidebar conversations.
  const loadConversations = useCallback(async () => {
    try {
      const result = await getConversations();
      setConversations(result);
      return result;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load conversations."
      );

      return [];
    }
  }, []);

  // Stop the currently running generation.
 const stopGeneration = useCallback(() => {
  if (!abortControllerRef.current) return;

  setStopped(true);
  setStreamingMessage(false);

  abortControllerRef.current.abort();
}, []);


  // Start a new conversation.
  const startNewChat = useCallback(() => {
    // Cancel any response belonging to the previous chat.
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    sendingRef.current = false;

    setSending(false);
    setActiveConversationId(null);
    setMessages([]);
    setError("");
    setStopped(false);
    setLastFailedMessage("");   

    localStorage.removeItem(ACTIVE_CONVERSATION_KEY);
  }, []);

  // Load an existing conversation.
  const selectConversation = useCallback(
    async (conversationId: string) => {
      // Prevent an old stream from updating the selected conversation.
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      sendingRef.current = false;

      setSending(false);

      try {
        setLoading(true);
        setError("");
        setStopped(false);
        setLastFailedMessage("");   

        const conversation = await getConversation(
          conversationId
        );

        setActiveConversationId(
          conversation.conversationId
        );

        setMessages(conversation.messages);

        localStorage.setItem(
          ACTIVE_CONVERSATION_KEY,
          conversation.conversationId
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to open conversation."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Send a message using streaming.
  const sendMessage = useCallback(
    async (content: string) => {
      const trimmedMessage = content.trim();

      if (!trimmedMessage || sendingRef.current) {
        return;
      }

      const controller = new AbortController();

      abortControllerRef.current = controller;
      sendingRef.current = true;

      const conversationIdAtStart = activeConversationId;

      const userMessage: ChatMessage = {
        role: "user",
        content: trimmedMessage
      };

      // Add the user's message and an empty assistant message.
      // Incoming chunks will update this assistant message.
      setMessages((previous) => [
        ...previous,
        userMessage,
        {
          role: "assistant",
          content: ""
        }
      ]);

      setSending(true);
    setStreamingMessage(true);
    setStopped(false);
    setLastFailedMessage("");
    setError("");

      try {
        await streamMessage(
          {
            message: trimmedMessage,
            ...(conversationIdAtStart && {
              conversationId: conversationIdAtStart
            })
          },
          {
            // Called when the backend starts streaming.
            onStart: (data) => {
              setActiveConversationId(data.conversationId);

              localStorage.setItem(
                ACTIVE_CONVERSATION_KEY,
                data.conversationId
              );
            },

            // Called every time Groq sends a text chunk.
            onChunk: (chunk) => {
              setMessages((previous) => {
                if (!previous.length) {
                  return previous;
                }

                const updated = [...previous];
                const lastIndex = updated.length - 1;

                const lastMessage = updated[lastIndex];

                if (lastMessage.role === "assistant") {
                  updated[lastIndex] = {
                    ...lastMessage,
                    content: lastMessage.content + chunk
                  };
                }

                return updated;
              });
              setStreamingMessage(true);
            },

            // Called when generation completes.
            onDone: async () => {
            setStreamingMessage(false);
            await loadConversations();
            }
          },
          controller.signal
        );

        // Also refresh after an aborted stream because the backend
        // saves the partial response.
        await loadConversations();
      } catch (err) {
  if (!controller.signal.aborted) {
    setError(
      err instanceof Error
        ? err.message
        : "Failed to generate AI response."
    );

    setLastFailedMessage(trimmedMessage);

    setMessages((previous) => {
      const updated = [...previous];
      const lastIndex = updated.length - 1;

      if (
        lastIndex >= 0 &&
        updated[lastIndex].role === "assistant" &&
        !updated[lastIndex].content
      ) {
        updated.pop();
      }

      return updated;
    });
  }
        } finally {
                if (abortControllerRef.current === controller) {
                abortControllerRef.current = null;
                sendingRef.current = false;
                setSending(false);
            }
            setStreamingMessage(false);
            }
            },
            [activeConversationId, loadConversations]
        );

    
const runExistingGeneration = useCallback(
  async (action: "continue" | "regenerate") => {
    if (sendingRef.current || !activeConversationId || !stopped) {
      return;
    }

    const lastMessage = messages[messages.length - 1];

    if (lastMessage?.role !== "assistant") {
      return;
    }

    const lastUserMessage = [...messages]
      .reverse()
      .find((item) => item.role === "user");

    if (!lastUserMessage) {
      return;
    }

    if (action === "continue" && !lastMessage.content.trim()) {
      return;
    }

    const controller = new AbortController();

    abortControllerRef.current = controller;
    sendingRef.current = true;

    setSending(true);
    setStreamingMessage(true);
    setStopped(false);
    setError("");

    // Regenerate clears the old response.
    // Continue keeps the partial response.
    if (action === "regenerate") {
      setMessages((previous) => {
        const updated = [...previous];
        const lastIndex = updated.length - 1;

        updated[lastIndex] = {
          ...updated[lastIndex],
          content: ""
        };

        return updated;
      });
    }

    try {
      await streamMessage(
        {
          message: lastUserMessage.content,
          conversationId: activeConversationId,
          action
        },
        {
          onStart: (data) => {
            setActiveConversationId(data.conversationId);

            localStorage.setItem(
              ACTIVE_CONVERSATION_KEY,
              data.conversationId
            );
          },

          onChunk: (chunk) => {
            setMessages((previous) => {
              const updated = [...previous];
              const lastIndex = updated.length - 1;
              const last = updated[lastIndex];

              if (last?.role === "assistant") {
                updated[lastIndex] = {
                  ...last,
                  content: last.content + chunk
                };
              }

              return updated;
            });
          },

          onDone: () => {
            setStreamingMessage(false);
          }
        },
        controller.signal
      );

      await loadConversations();

    } catch (err) {
      if (!controller.signal.aborted) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to generate AI response."
        );
      }

    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        sendingRef.current = false;
        setSending(false);
      }

      setStreamingMessage(false);
    }
  },
  [
    activeConversationId,
    messages,
    stopped,
    loadConversations
  ]
);

const continueLastResponse = useCallback(() => {
  return runExistingGeneration("continue");
}, [runExistingGeneration]);

const regenerateLastResponse = useCallback(() => {
  return runExistingGeneration("regenerate");
}, [runExistingGeneration]);


  // Rename a conversation.
  const renameConversation = useCallback(
    async (conversationId: string, title: string) => {
      await renameChat(conversationId, title);
      await loadConversations();
    },
    [loadConversations]
  );

  // Delete a conversation.
  const deleteConversation = useCallback(
    async (conversationId: string) => {
      if (activeConversationId === conversationId) {
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        sendingRef.current = false;
        setSending(false);
      }

      await deleteChat(conversationId);

      setConversations((previous) =>
        previous.filter(
          (conversation) =>
            conversation.conversationId !== conversationId
        )
      );

      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
        setMessages([]);
        setError("");

        localStorage.removeItem(ACTIVE_CONVERSATION_KEY);
      }
    },
    [activeConversationId]
  );

  // Load history and restore the last active conversation.
  useEffect(() => {
    const initializeChat = async () => {
      const result = await loadConversations();

      const savedConversationId = localStorage.getItem(
        ACTIVE_CONVERSATION_KEY
      );

      if (
        savedConversationId &&
        result.some(
          (item) =>
            item.conversationId === savedConversationId
        )
      ) {
        await selectConversation(savedConversationId);
      } else {
        localStorage.removeItem(ACTIVE_CONVERSATION_KEY);
      }
    };

    initializeChat();
  }, [loadConversations, selectConversation]);

  // Cancel any active stream when the hook is unmounted.
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const retryLastMessage = useCallback(async () => {
  if (!lastFailedMessage || sendingRef.current) return;

  const messageToRetry = lastFailedMessage;

  setLastFailedMessage("");
  setError("");

  // Remove the failed user message and empty assistant placeholder.
  setMessages((previous) => {
    const updated = [...previous];

    if (updated[updated.length - 1]?.role === "assistant") {
      updated.pop();
    }

    if (updated[updated.length - 1]?.role === "user") {
      updated.pop();
    }

    return updated;
  });

  await sendMessage(messageToRetry);
}, [lastFailedMessage, sendMessage]);

  return {
  messages,
  conversations,
  activeConversationId,
  loading,
  sending,
  error,
  streamingMessage,
  stopped,
  lastFailedMessage,
  loadConversations,
  startNewChat,
  selectConversation,
  sendMessage,
  stopGeneration,
  retryLastMessage,
  renameConversation,
  deleteConversation,
  continueLastResponse,
regenerateLastResponse,
};
};
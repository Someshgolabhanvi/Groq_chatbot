import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatMessage, ConversationSummary } from "../types/chat.types";
import {
  streamMessage,
  getConversations,
  getConversation,
  renameConversation as renameChat,
  deleteConversation as deleteChat
} from "../services/chat.service";

const ACTIVE_CONVERSATION_KEY = "groq-active-conversation";
const errorMessage = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback;

export const useChat = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [streamingMessage, setStreamingMessage] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [lastFailedMessage, setLastFailedMessage] = useState("");

  const abortControllerRef = useRef<AbortController | null>(null);
  const sendingRef = useRef(false);
  const operationIdRef = useRef(0);
  const conversationRequestIdRef = useRef(0);
  const conversationListRequestIdRef = useRef(0);

  const cancelCurrentOperation = useCallback(() => {
    operationIdRef.current += 1;
    conversationRequestIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    sendingRef.current = false;
  }, []);

  const loadConversations = useCallback(async () => {
    const requestId = ++conversationListRequestIdRef.current;
    try {
      const result = await getConversations();
      if (requestId === conversationListRequestIdRef.current) setConversations(result);
      return result;
    } catch (err) {
      if (requestId === conversationListRequestIdRef.current) {
        setError(errorMessage(err, "Unable to load conversations."));
      }
      return [];
    }
  }, []);

  const stopGeneration = useCallback(() => {
    if (!abortControllerRef.current) return;
    setStopped(true);
    setStreamingMessage(false);
    abortControllerRef.current.abort();
  }, []);

  const startNewChat = useCallback(() => {
    cancelCurrentOperation();
    setSending(false);
    setLoading(false);
    setActiveConversationId(null);
    setMessages([]);
    setError("");
    setStopped(false);
    setLastFailedMessage("");
    localStorage.removeItem(ACTIVE_CONVERSATION_KEY);
  }, [cancelCurrentOperation]);

  const selectConversation = useCallback(async (conversationId: string) => {
    cancelCurrentOperation();
    const requestId = ++conversationRequestIdRef.current;
    setSending(false);
    setLoading(true);
    setError("");
    setStopped(false);
    setLastFailedMessage("");
    try {
      const conversation = await getConversation(conversationId);
      if (requestId !== conversationRequestIdRef.current) return;
      setActiveConversationId(conversation.conversationId);
      setMessages(conversation.messages);
      localStorage.setItem(ACTIVE_CONVERSATION_KEY, conversation.conversationId);
    } catch (err) {
      if (requestId === conversationRequestIdRef.current) {
        setError(errorMessage(err, "Unable to open conversation."));
      }
    } finally {
      if (requestId === conversationRequestIdRef.current) setLoading(false);
    }
  }, [cancelCurrentOperation]);

  const sendMessage = useCallback(async (content: string) => {
    const trimmedMessage = content.trim();
    if (!trimmedMessage || sendingRef.current) return;

    const operationId = ++operationIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    sendingRef.current = true;
    const conversationIdAtStart = activeConversationId;

    setMessages((previous) => [...previous, { role: "user", content: trimmedMessage }, { role: "assistant", content: "" }]);
    setSending(true);
    setStreamingMessage(true);
    setStopped(false);
    setLastFailedMessage("");
    setError("");

    const isCurrent = () => operationId === operationIdRef.current && !controller.signal.aborted;
    try {
      await streamMessage({
        message: trimmedMessage,
        ...(conversationIdAtStart ? { conversationId: conversationIdAtStart } : {})
      }, {
        onStart: (data) => {
          if (!isCurrent()) return;
          setActiveConversationId(data.conversationId);
          localStorage.setItem(ACTIVE_CONVERSATION_KEY, data.conversationId);
        },
        onChunk: (chunk) => {
          if (!isCurrent()) return;
          setMessages((previous) => {
            const updated = [...previous];
            const lastIndex = updated.length - 1;
            if (updated[lastIndex]?.role === "assistant") {
              updated[lastIndex] = { ...updated[lastIndex], content: updated[lastIndex].content + chunk };
            }
            return updated;
          });
        },
        onDone: async () => {
          if (!isCurrent()) return;
          setStreamingMessage(false);
          await loadConversations();
        }
      }, controller.signal);
    } catch (err) {
      if (isCurrent()) {
        setError(errorMessage(err, "Failed to generate AI response."));
        setLastFailedMessage(trimmedMessage);
        setMessages((previous) => {
          const updated = [...previous];
          const last = updated[updated.length - 1];
          if (last?.role === "assistant" && !last.content) updated.pop();
          return updated;
        });
      }
    } finally {
      if (operationId === operationIdRef.current) {
        abortControllerRef.current = null;
        sendingRef.current = false;
        setSending(false);
        setStreamingMessage(false);
      }
    }
  }, [activeConversationId, loadConversations]);

  const editMessage = useCallback(async (content: string, editMessageIndex: number) => {
    const trimmedMessage = content.trim();
    if (!trimmedMessage || sendingRef.current || !activeConversationId ||
      !Number.isInteger(editMessageIndex) || editMessageIndex < 0 ||
      editMessageIndex >= messages.length || messages[editMessageIndex]?.role !== "user") return;

    const originalMessages = [...messages];
    const operationId = ++operationIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    sendingRef.current = true;
    const updatedMessages: ChatMessage[] = [
      ...messages.slice(0, editMessageIndex),
      { role: "user", content: trimmedMessage },
      { role: "assistant", content: "" }
    ];
    setMessages(updatedMessages);
    setSending(true);
    setStreamingMessage(true);
    setStopped(false);
    setLastFailedMessage("");
    setError("");
    const isCurrent = () => operationId === operationIdRef.current && !controller.signal.aborted;

    try {
      await streamMessage({ message: trimmedMessage, conversationId: activeConversationId, action: "edit", editMessageIndex }, {
        onStart: (data) => {
          if (!isCurrent()) return;
          setActiveConversationId(data.conversationId);
          localStorage.setItem(ACTIVE_CONVERSATION_KEY, data.conversationId);
        },
        onChunk: (chunk) => {
          if (!isCurrent()) return;
          setMessages((previous) => {
            const updated = [...previous];
            const lastIndex = updated.length - 1;
            if (updated[lastIndex]?.role === "assistant") updated[lastIndex] = { ...updated[lastIndex], content: updated[lastIndex].content + chunk };
            return updated;
          });
        },
        onDone: async () => { if (isCurrent()) await loadConversations(); }
      }, controller.signal);
    } catch (err) {
      if (isCurrent()) {
        setMessages(originalMessages);
        setError(errorMessage(err, "Failed to edit message."));
      }
    } finally {
      if (operationId === operationIdRef.current) {
        abortControllerRef.current = null;
        sendingRef.current = false;
        setSending(false);
        setStreamingMessage(false);
      }
    }
  }, [activeConversationId, messages, loadConversations]);

  const runExistingGeneration = useCallback(async (action: "continue" | "regenerate") => {
    if (sendingRef.current || !activeConversationId) return;
    if (action === "continue" && !stopped) return;
    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.role !== "assistant") return;
    const lastUserMessage = [...messages].reverse().find((item) => item.role === "user");
    if (!lastUserMessage || (action === "continue" && !lastMessage.content.trim())) return;

    const operationId = ++operationIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    sendingRef.current = true;
    setSending(true);
    setStreamingMessage(true);
    setStopped(false);
    setError("");
    if (action === "regenerate") {
      setMessages((previous) => {
        const updated = [...previous];
        const lastIndex = updated.length - 1;
        if (updated[lastIndex]?.role === "assistant") updated[lastIndex] = { ...updated[lastIndex], content: "" };
        return updated;
      });
    }
    const isCurrent = () => operationId === operationIdRef.current && !controller.signal.aborted;
    try {
      await streamMessage({ message: lastUserMessage.content, conversationId: activeConversationId, action }, {
        onStart: (data) => {
          if (!isCurrent()) return;
          setActiveConversationId(data.conversationId);
          localStorage.setItem(ACTIVE_CONVERSATION_KEY, data.conversationId);
        },
        onChunk: (chunk) => {
          if (!isCurrent()) return;
          setMessages((previous) => {
            const updated = [...previous];
            const lastIndex = updated.length - 1;
            if (updated[lastIndex]?.role === "assistant") updated[lastIndex] = { ...updated[lastIndex], content: updated[lastIndex].content + chunk };
            return updated;
          });
        },
        onDone: async () => { if (isCurrent()) await loadConversations(); }
      }, controller.signal);
    } catch (err) {
      if (isCurrent()) setError(errorMessage(err, "Failed to generate AI response."));
    } finally {
      if (operationId === operationIdRef.current) {
        abortControllerRef.current = null;
        sendingRef.current = false;
        setSending(false);
        setStreamingMessage(false);
      }
    }
  }, [activeConversationId, messages, stopped, loadConversations]);

  const continueLastResponse = useCallback(() => runExistingGeneration("continue"), [runExistingGeneration]);
  const regenerateLastResponse = useCallback(() => runExistingGeneration("regenerate"), [runExistingGeneration]);

  const renameConversation = useCallback(async (conversationId: string, title: string) => {
    await renameChat(conversationId, title);
    await loadConversations();
  }, [loadConversations]);

  const deleteConversation = useCallback(async (conversationId: string) => {
    const isActive = activeConversationId === conversationId;
    if (isActive) {
      cancelCurrentOperation();
      setSending(false);
      setStreamingMessage(false);
    }
    await deleteChat(conversationId);
    setConversations((previous) => previous.filter((item) => item.conversationId !== conversationId));
    if (isActive) {
      setActiveConversationId(null);
      setMessages([]);
      setError("");
      setStopped(false);
      localStorage.removeItem(ACTIVE_CONVERSATION_KEY);
    }
  }, [activeConversationId, cancelCurrentOperation]);

  useEffect(() => {
    let mounted = true;
    const initialize = async () => {
      const result = await loadConversations();
      if (!mounted) return;
      const savedId = localStorage.getItem(ACTIVE_CONVERSATION_KEY);
      if (savedId && result.some((item) => item.conversationId === savedId)) {
        await selectConversation(savedId);
      } else if (savedId) {
        localStorage.removeItem(ACTIVE_CONVERSATION_KEY);
      }
    };
    void initialize();
    return () => { mounted = false; };
  }, [loadConversations, selectConversation]);

  useEffect(() => () => {
    operationIdRef.current += 1;
    conversationRequestIdRef.current += 1;
    abortControllerRef.current?.abort();
  }, []);

  const retryLastMessage = useCallback(async () => {
    if (!lastFailedMessage || sendingRef.current) return;
    const messageToRetry = lastFailedMessage;
    setLastFailedMessage("");
    setError("");
    setMessages((previous) => {
      const updated = [...previous];
      if (updated[updated.length - 1]?.role === "assistant") updated.pop();
      if (updated[updated.length - 1]?.role === "user") updated.pop();
      return updated;
    });
    await sendMessage(messageToRetry);
  }, [lastFailedMessage, sendMessage]);

  return {
    messages, conversations, activeConversationId, loading, sending, error,
    streamingMessage, stopped, lastFailedMessage, loadConversations,
    startNewChat, selectConversation, sendMessage, editMessage, stopGeneration,
    retryLastMessage, renameConversation, deleteConversation,
    continueLastResponse, regenerateLastResponse
  };
};

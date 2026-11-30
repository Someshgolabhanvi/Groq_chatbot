
import {
  apiRequest,
  authorizedFetch
} from "./api";

import type {
  ChatRequest,
  ChatResponse,
  ConversationSummary,
  ConversationDetail,
  StreamCallbacks
} from "../types/chat.types";

const API_BASE_URL =
  `${import.meta.env.VITE_API_BASE_URL}/api/chat`;

export const sendMessage = async (
  payload: ChatRequest
): Promise<ChatResponse> => {
  return apiRequest<ChatResponse>("/api/chat", {
    method: "POST",
    body: JSON.stringify(payload)
  });
};

export const getConversations = async (): Promise<
  ConversationSummary[]
> => {
  const data = await apiRequest<{
    success: boolean;
    conversations: ConversationSummary[];
  }>("/api/chat/conversations");

  return data.conversations;
};

export const getConversation = async (
  conversationId: string
): Promise<ConversationDetail> => {
  const data = await apiRequest<{
    success: boolean;
    conversation: ConversationDetail;
  }>(
    `/api/chat/conversations/${encodeURIComponent(conversationId)}`
  );

  return data.conversation;
};

export const renameConversation = async (
  conversationId: string,
  title: string
): Promise<void> => {
  await apiRequest(
    `/api/chat/conversations/${encodeURIComponent(conversationId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ title })
    }
  );
};

export const deleteConversation = async (
  conversationId: string
): Promise<void> => {
  await apiRequest(
    `/api/chat/conversations/${encodeURIComponent(conversationId)}`,
    {
      method: "DELETE"
    }
  );
};

export const streamMessage = async (
  payload: ChatRequest,
  callbacks: StreamCallbacks,
  signal: AbortSignal
): Promise<void> => {
  const response = await authorizedFetch(
    `${API_BASE_URL}/stream`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream"
      },
      body: JSON.stringify(payload),
      signal
    }
  );

  if (!response.ok) {
    const data = await response.json().catch(() => null);

    throw new Error(
      data?.message || "Unable to start streaming."
    );
  }

  if (!response.body) {
    throw new Error(
      "Streaming is not supported by this response."
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  let buffer = "";

  const processEvent = (rawEvent: string) => {
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of rawEvent.split(/\r?\n/)) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      }

      if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (!dataLines.length) return;

    const data = JSON.parse(dataLines.join("\n"));

    switch (eventName) {
      case "start":
        callbacks.onStart?.(data);
        break;

      case "chunk":
        callbacks.onChunk(data.content);
        break;

      case "done":
        callbacks.onDone?.(data);
        break;

      case "error":
        throw new Error(data.message || "Streaming failed.");
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      const events = buffer.split(/\r?\n\r?\n/);

      buffer = events.pop() ?? "";

      for (const event of events) {
        processEvent(event);
      }
    }

    buffer += decoder.decode();

    if (buffer.trim()) {
      processEvent(buffer);
    }
  } catch (error) {
    if (signal.aborted) {
      return;
    }

    throw error;
  } finally {
    reader.releaseLock();
  }
};
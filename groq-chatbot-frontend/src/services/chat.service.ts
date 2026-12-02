import { apiRequest, authorizedFetch } from "./api";
import type {
  ChatRequest,
  ChatResponse,
  ConversationSummary,
  ConversationDetail,
  StreamCallbacks
} from "../types/chat.types";

const API_BASE_URL = `${(import.meta.env.VITE_API_BASE_URL?.trim() || (import.meta.env.DEV ? "http://localhost:5000" : "")).replace(/\/+$/, "")}/api/chat`;

export const sendMessage = (payload: ChatRequest): Promise<ChatResponse> =>
  apiRequest<ChatResponse>("/api/chat", { method: "POST", body: JSON.stringify(payload) });

export const getConversations = async (): Promise<ConversationSummary[]> => {
  const data = await apiRequest<{ success: boolean; conversations: ConversationSummary[] }>("/api/chat/conversations");
  return data.conversations;
};

export const getConversation = async (conversationId: string): Promise<ConversationDetail> => {
  const data = await apiRequest<{ success: boolean; conversation: ConversationDetail }>(
    `/api/chat/conversations/${encodeURIComponent(conversationId)}`
  );
  return data.conversation;
};

export const renameConversation = async (conversationId: string, title: string): Promise<void> => {
  await apiRequest(`/api/chat/conversations/${encodeURIComponent(conversationId)}`, {
    method: "PATCH", body: JSON.stringify({ title })
  });
};

export const deleteConversation = async (conversationId: string): Promise<void> => {
  await apiRequest(`/api/chat/conversations/${encodeURIComponent(conversationId)}`, { method: "DELETE" });
};

const parseSseEvent = (rawEvent: string): { eventName: string; data: unknown } | null => {
  let eventName = "message";
  const dataLines: string[] = [];
  for (const line of rawEvent.split(/\r?\n/)) {
    if (!line || line.startsWith(":")) continue;
    if (line.startsWith("event:")) eventName = line.slice(6).trim() || "message";
    else if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
  }
  if (!dataLines.length) return null;
  try {
    return { eventName, data: JSON.parse(dataLines.join("\n")) as unknown };
  } catch {
    throw new Error("Received an invalid streaming response.");
  }
};

export const streamMessage = async (
  payload: ChatRequest,
  callbacks: StreamCallbacks,
  signal: AbortSignal
): Promise<void> => {
  const response = await authorizedFetch(`${API_BASE_URL}/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(payload),
    signal
  }, { retryOnUnauthorized: true });

  if (!response.ok) {
    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json().catch(() => null)
      : await response.text().catch(() => "");
    const message = data && typeof data === "object" && "message" in data
      ? String((data as { message: unknown }).message)
      : "Unable to start streaming.";
    throw new Error(message);
  }
  if (!response.body) throw new Error("Streaming is not supported by this response.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let receivedDone = false;

  const dispatch = async (raw: string) => {
    const parsed = parseSseEvent(raw);
    if (!parsed) return;
    const data = parsed.data as Record<string, unknown>;
    switch (parsed.eventName) {
      case "start":
        if (typeof data.conversationId !== "string") throw new Error("Invalid stream start event.");
        await callbacks.onStart?.({
          conversationId: data.conversationId,
          isNewConversation: Boolean(data.isNewConversation)
        });
        break;
      case "chunk":
        if (typeof data.content === "string") await callbacks.onChunk(data.content);
        break;
      case "done":
        if (typeof data.conversationId !== "string") throw new Error("Invalid stream completion event.");
        receivedDone = true;
        await callbacks.onDone?.({
          conversationId: data.conversationId,
          stopped: Boolean(data.stopped)
        });
        break;
      case "error":
        throw new Error(typeof data.message === "string" ? data.message : "Streaming failed.");
      default:
        break;
    }
  };

  try {
    while (true) {
      if (signal.aborted) throw new DOMException("The operation was aborted.", "AbortError");
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop() ?? "";
      for (const event of events) await dispatch(event);
    }
    buffer += decoder.decode();
    if (buffer.trim()) await dispatch(buffer);
    if (signal.aborted) throw new DOMException("The operation was aborted.", "AbortError");
    if (!receivedDone) throw new Error("The response stream ended before completion. Please retry.");
  } catch (error) {
    if (signal.aborted) throw new DOMException("The operation was aborted.", "AbortError");
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
};

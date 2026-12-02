export type MessageRole = "user" | "assistant";

export type GenerationAction = "send" | "continue" | "regenerate" | "edit";

export interface ChatMessage {
  role: MessageRole;
  content: string;
}

export interface ChatRequest {
  message: string;
  conversationId?: string;
  action?: GenerationAction;
  editMessageIndex?: number;
}

export interface ChatResponse {
  success: boolean;
  conversationId: string;
  isNewConversation: boolean;
  response: string;
  usage?: unknown;
}

export interface ConversationSummary {
  conversationId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationDetail {
  conversationId: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface StreamStartData {
  conversationId: string;
  isNewConversation: boolean;
}

export interface StreamDoneData {
  conversationId: string;
  stopped: boolean;
}

export interface StreamCallbacks {
  onStart?: (data: StreamStartData) => void | Promise<void>;
  onChunk: (content: string) => void | Promise<void>;
  onDone?: (data: StreamDoneData) => void | Promise<void>;
}


export type MessageRole = "user" | "assistant";

export type GenerationAction = "send" | "regenerate" | "continue";

export interface ChatMessage {
  role: MessageRole;
  content: string;
}

export interface ChatRequest {
  message: string;
  conversationId?: string;
  action?: GenerationAction;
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

export interface StreamCallbacks {
  onStart?: (data: {
    conversationId: string;
    isNewConversation: boolean;
  }) => void;

  onChunk: (content: string) => void;

  onDone?: (data: {
    conversationId: string;
    stopped: boolean;
  }) => void;
}

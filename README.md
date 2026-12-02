<div align="center">

# 🤖 Groq AI Chatbot

**A full-stack, MERN-based AI chatbot with real-time streaming, persistent user memory, and Retrieval-Augmented Generation (RAG).**

`React 19` · `TypeScript` · `Vite` · `Node.js` · `Express 5` · `MongoDB Atlas` · `Groq` · `Ollama`

[Features](#-features) · [Architecture](#-architecture) · [Quick Start](#-quick-start) · [API](#-api-reference) · [Roadmap](#-roadmap)

</div>

---

## 📖 Table of Contents

1. [Overview](#-overview)
2. [Features](#-features)
3. [Architecture](#-architecture)
4. [Tech Stack](#-tech-stack)
5. [Project Structure](#-project-structure)
6. [Backend Design](#-backend-design)
7. [Frontend Design](#-frontend-design)
8. [Authentication & Authorization](#-authentication--authorization)
9. [AI Integration & Streaming](#-ai-integration--streaming)
10. [Conversation Management](#-conversation-management)
11. [Memory System](#-memory-system)
12. [RAG & Vector Search](#-rag--vector-search)
13. [Database Design](#-database-design)
14. [Security](#-security)
15. [Logging & Monitoring](#-logging--monitoring)
16. [API Reference](#-api-reference)
17. [Environment Configuration](#-environment-configuration)
18. [Quick Start](#-quick-start)
19. [Scripts & Commands](#-scripts--commands)
20. [Testing & QA](#-testing--qa)
21. [Troubleshooting](#-troubleshooting)
22. [Roadmap](#-roadmap)
23. [Project Status](#-project-status)

---

## 🌟 Overview

Groq AI Chatbot lets users talk to large language models through a modern web interface. It supports authenticated conversations, token-by-token response streaming, long-term per-user memory, and semantic retrieval using locally generated embeddings.

### Goals

- Build a complete full-stack AI application.
- Understand how LLM APIs integrate with backend services.
- Implement secure authentication and session management.
- Build persistent conversation and memory systems.
- Understand embeddings and vector search.
- Implement RAG-based contextual retrieval.
- Prepare the application for production deployment.

---

## ✨ Features

| Area | Highlights |
|---|---|
| 🔐 **Authentication** | Register / login / logout, JWT access + refresh tokens, refresh-token rotation, email verification (with resend), forgot / reset password, `/me` profile endpoint |
| 💬 **AI Chat** | Groq-powered responses, SSE streaming, stop generation, retry failed requests, regenerate responses, Markdown (GFM) rendering, syntax-highlighted code, copy response |
| 🗂️ **Conversations** | Create, list, view, rename, delete; auto-generated titles and summaries; strict per-user isolation |
| 🧠 **Memory** | Persistent per-user memory, temporary memory with expiry, categories, importance levels, correction and conflict resolution, automatic exclusion of expired memories |
| 🔎 **AI & RAG** | Local embeddings via Ollama (`nomic-embed-text`, 768 dimensions), MongoDB Atlas Vector Search, semantic retrieval architecture |
| 🎨 **UI** | React chat interface, auth screens, sidebar navigation, dark / light themes, reusable dialogs, lazy-loaded syntax highlighting |

---

## 🏗️ Architecture

The project uses a decoupled frontend / backend architecture. The backend orchestrates authentication, chat, memory, embeddings, and email.

### System Architecture

```mermaid
flowchart TB
    User([👤 User])

    subgraph Client["Client"]
        Frontend["React 19 + TypeScript<br/>(Vite)"]
    end

    subgraph Server["Backend - Node.js + Express 5"]
        direction TB
        MW["Middleware<br/>Request Context · Helmet · CORS<br/>Rate Limit · Auth"]
        Routes["Routes"]
        Controllers["Controllers"]
        subgraph Services["Services"]
            AuthSvc["Auth Service"]
            ChatSvc["Chat Service"]
            ConvSvc["Conversation Store"]
            MemSvc["Memory Store +<br/>Memory Correction"]
            EmbSvc["Embedding Service"]
            SumSvc["Summarization Service"]
            MailSvc["Email Service"]
        end
        MW --> Routes --> Controllers --> Services
    end

    subgraph External["External Services"]
        Groq["Groq LLM API<br/>(OpenAI-compatible)"]
        Ollama["Ollama<br/>nomic-embed-text"]
        Resend["Resend<br/>Email"]
    end

    subgraph Data["MongoDB Atlas"]
        DB[("Collections<br/>User · Conversation · Memory<br/>RefreshToken · AccountActionToken")]
        Vector[("Atlas Vector Search")]
    end

    User --> Frontend
    Frontend <-->|"HTTPS / REST + SSE"| MW

    ChatSvc --> Groq
    SumSvc --> Groq
    EmbSvc --> Ollama
    MailSvc --> Resend

    AuthSvc --> DB
    ConvSvc --> DB
    MemSvc --> DB
    MemSvc --> Vector
    EmbSvc -.-> MemSvc
    ChatSvc --> MemSvc
    ChatSvc --> ConvSvc
```

### Request Lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant F as React Frontend
    participant M as Middleware
    participant C as Controller
    participant S as Service
    participant DB as MongoDB
    participant G as Groq

    U->>F: Interacts with UI
    F->>M: HTTP request
    M->>M: Request ID, security headers, CORS, rate limit
    M->>M: Validate JWT (protected routes)
    M->>C: Forward request
    C->>S: Invoke business logic
    S->>DB: Read / write data
    opt AI response required
        S->>G: Chat completion request
        G-->>S: Response / stream
    end
    S-->>C: Result
    C-->>F: JSON response or SSE stream
    F-->>U: Render result
```

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite |
| Backend | Node.js, Express 5 |
| Database | MongoDB Atlas, Mongoose (ODM) |
| AI Provider | Groq (via OpenAI Node.js SDK) |
| Embeddings | Ollama + `nomic-embed-text` |
| Vector Search | MongoDB Atlas Vector Search |
| Authentication | JWT, bcryptjs |
| Email | Resend |
| Logging | Pino |
| Security | Helmet, express-rate-limit |
| Markdown | react-markdown, remark-gfm |
| Code Highlighting | react-syntax-highlighter |
| Token Counting | js-tiktoken |
| Linting | Oxlint |

---

## 📁 Project Structure

The repository contains two independent applications.

```text
Groq_chatbot/
├── OpenAI_Key/                      # Backend
│   ├── server.js                    # Entry point, startup & graceful shutdown
│   ├── package.json
│   ├── scripts/                     # Utility scripts (e.g. testEmbedding.js)
│   └── src/
│       ├── .env                     # Environment variables (never commit)
│       ├── app.js                   # Express app configuration
│       ├── config/                  # config.js, database.js, groq.js
│       ├── controllers/             # auth, chat, conversation, memory
│       ├── middleware/              # auth, error, rateLimit, requestContext
│       ├── models/                  # user, conversation, memory,
│       │                            # refreshToken, accountActionToken
│       ├── routes/                  # auth, chat, memory
│       ├── services/                # auth, chat, conversation.store, memory.store,
│       │                            # memoryCorrection, embedding, summarization,
│       │                            # refreshToken, accountAction, email, accountEmail
│       └── utils/                   # jwt, password, logger, token, groq retry/error
│
├── groq-chatbot-frontend/           # Frontend
│   ├── index.html
│   └── src/
│       ├── App.tsx · main.tsx · *.css
│       ├── components/              # AuthScreen, ChatInput, ChatMessage, Sidebar,
│       │   │                        # MarkdownRenderer, CodeBlockRenderer
│       │   └── common/              # Dialog.tsx, Dialog.css
│       ├── context/                 # auth-context, AuthContext, useAuth
│       ├── hooks/                   # useChat.ts
│       ├── pages/                   # ChatPage.tsx
│       ├── services/                # api, auth.service, chat.service
│       └── types/                   # chat.types.ts
│
└── README.md
```

---

## ⚙️ Backend Design

The backend follows a modular, layered architecture.

```mermaid
flowchart LR
    R["Routes<br/>Define endpoints"] --> C["Controllers<br/>HTTP in / out"]
    C --> S["Services<br/>Business logic"]
    S --> M["Models<br/>Mongoose schemas"]
    M --> D[("MongoDB")]

    MW["Middleware<br/>auth · validation<br/>rate limit · context"] -.-> R
    CFG["Config"] -.-> S
    U["Utils"] -.-> S
```

| Layer | Responsibility |
|---|---|
| **Routes** | Define API endpoints |
| **Controllers** | Handle HTTP requests and responses |
| **Services** | Implement business logic |
| **Models** | Define MongoDB schemas |
| **Middleware** | Authentication, validation, request processing, rate limiting |
| **Config** | Application and external-service configuration |
| **Utils** | Shared helpers |

**`server.js`** loads `src/.env`, validates configuration, connects to MongoDB, starts Express, and handles graceful shutdown and fatal process errors.

**`src/app.js`** configures request context / IDs, Helmet, CORS, JSON body parsing, health endpoints, route mounting, not-found handling, and centralized error handling.

**Design principles:** separation of concerns · reusable services · centralized error handling · centralized configuration · user-scoped data access · structured logging · graceful shutdown.

---

## 🖥️ Frontend Design

```mermaid
flowchart TB
    Main["main.tsx"] --> App["App.tsx"]
    App --> AuthCtx["AuthContext<br/>useAuth"]
    AuthCtx -->|unauthenticated| AuthScreen["AuthScreen"]
    AuthCtx -->|authenticated| ChatPage["ChatPage"]

    ChatPage --> Sidebar["Sidebar<br/>conversation navigation"]
    ChatPage --> Messages["ChatMessage"]
    ChatPage --> Input["ChatInput"]
    ChatPage --> Hook["useChat<br/>chat state and logic"]

    Messages --> MD["MarkdownRenderer"]
    MD --> Code["CodeBlockRenderer<br/>lazy-loaded highlighter"]

    Hook --> ChatSvc["chat.service.ts"]
    AuthCtx --> AuthSvc["auth.service.ts"]
    ChatSvc --> API["api.ts<br/>shared API config"]
    AuthSvc --> API
```

| File | Responsibility |
|---|---|
| `App.tsx` | Main application composition |
| `main.tsx` | Entry point |
| `ChatPage.tsx` | Chat page |
| `useChat.ts` | Chat state and interaction logic |
| `AuthContext.tsx` / `useAuth.ts` | Authentication context and access hook |
| `api.ts` | Shared API configuration |
| `auth.service.ts` / `chat.service.ts` | Auth and chat/conversation API operations |
| `ChatMessage.tsx` / `ChatInput.tsx` | Message rendering and user input |
| `MarkdownRenderer.tsx` / `CodeBlockRenderer.tsx` | Markdown and code rendering |
| `Sidebar.tsx` | Conversation navigation |
| `Dialog.tsx` | Reusable dialog (replaces browser alerts / prompts) |

> ⚡ **Performance:** Lazy-loading the syntax highlighter reduced the highlighter-related chunk from ~**626.63 KB** to ~**63.14 KB** in the measured build.

---

## 🔐 Authentication & Authorization

JSON Web Tokens secure all protected routes.

### Login Flow

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant DB as Database

    U->>F: Enter credentials
    F->>B: POST /api/auth/login
    B->>DB: Look up user
    DB-->>B: User record
    B->>B: Verify password (bcryptjs)
    B->>B: Generate access + refresh tokens
    B->>DB: Store refresh session
    B-->>F: Authentication response
    F-->>U: Open chat
```

### Refresh Token Rotation

```mermaid
sequenceDiagram
    autonumber
    participant F as Frontend
    participant B as Backend
    participant DB as Database

    F->>B: Request with expired access token
    B-->>F: 401 Unauthorized
    F->>B: POST /api/auth/refresh (refresh token)
    B->>DB: Validate refresh session
    B->>DB: Rotate - revoke old, store new
    B-->>F: New access + refresh tokens
    F->>B: Retry original request
```

### Email Verification & Password Reset

```mermaid
flowchart LR
    A["Register / Forgot password"] --> B["Create account action token<br/>(with expiry)"]
    B --> C["Send email via Resend"]
    C --> D["User clicks link"]
    D --> E["Backend validates token"]
    E --> F["Email verified /<br/>Password reset"]
```

| Token | Purpose | Default Expiry |
|---|---|---|
| Access Token | Authorizes protected API requests | 15 minutes |
| Refresh Token | Obtains new access tokens | 7 days |
| Email Verification Token | Verifies email | 30 minutes |
| Password Reset Token | Resets password | 15 minutes |

---

## 🧠 AI Integration & Streaming

The OpenAI Node.js SDK is pointed at Groq's OpenAI-compatible endpoint:

```text
https://api.groq.com/openai/v1
```

| Purpose | Default Model |
|---|---|
| Chat responses | `openai/gpt-oss-20b` |
| Summarization | `openai/gpt-oss-120b` |

Models are configurable via environment variables.

### Streaming with Server-Sent Events (SSE)

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant G as Groq

    U->>F: Send message
    F->>B: POST /api/chat/stream
    B->>B: Load conversation and relevant memory
    B->>G: Start streaming completion
    loop Response chunks
        G-->>B: Token chunk
        B-->>F: SSE event
        F-->>U: Update response progressively
    end
    B->>B: Persist messages
    B-->>F: Stream complete
```

**Benefits:** progressive rendering · no waiting for the full response · stop generation mid-stream · graceful stream error handling.

**Retry handling:** a dedicated Groq retry utility handles temporary API failures and rate-limit errors.

---

## 🗂️ Conversation Management

Conversation logic is separated from AI response generation.

- Create, list, retrieve, rename, and delete conversations.
- Maintain conversation history.
- Generate titles and summaries.

**User isolation:** every conversation belongs to a user. The backend verifies ownership before any read, update, or delete, preventing cross-user access.

---

## 🧩 Memory System

A persistent, user-specific memory lets the AI use relevant context without users repeating themselves.

```mermaid
flowchart TD
    Msg["User message"] --> Extract["Identify memory-worthy info"]
    Extract --> Conflict{"Conflicts with<br/>existing memory?"}
    Conflict -->|Yes| Correct["Memory Correction Service<br/>resolve / update"]
    Conflict -->|No| Save["Save new memory"]
    Correct --> Store[("Memory collection")]
    Save --> Store
    Store --> Filter["Active-memory filter<br/>excludes expired"]
    Filter --> Prompt["Included in prompt context"]
```

### Categories

| Category | Description |
|---|---|
| `personal` | General personal information |
| `profession` | Professional background |
| `skills` | Technical and other skills |
| `experience` | Work and project experience |
| `learning` | Learning interests and progress |
| `projects` | Project-related information |
| `work` | Work-related context |
| `other` | Anything else |

### Types & Importance

- **Permanent** - remains until changed or deleted.
- **Temporary** - useful for a limited time; has an expiration date.
- **Importance** - `high`, `medium`, `low`; guides retrieval and prompt construction.

### Conflict Resolution Example

| Existing memory | New correction | Outcome |
|---|---|---|
| "The user is learning JavaScript." | "The user is now working with TypeScript." | Conflict resolved rather than keeping both as equally current facts |

### Expiration

Temporary memories use an `expiresAt` date and a **MongoDB TTL index**. Because TTL deletion is not instantaneous, expired memories are **also filtered at query time**.

---

## 🔎 RAG & Vector Search

Retrieval-Augmented Generation retrieves relevant information and supplies it to the LLM as extra context, instead of relying only on the model's built-in knowledge.

```mermaid
flowchart TD
    Input["User information or query"] --> Embed["Ollama Embedding Service<br/>nomic-embed-text"]
    Embed --> Vec["768-dim embedding vector"]
    Vec --> Atlas[("MongoDB Atlas<br/>Vector Search")]
    Atlas --> Retrieve["Retrieve semantically<br/>similar context"]
    Retrieve --> Prompt["Context-aware prompt"]
    Prompt --> LLM["Groq LLM"]
    LLM --> Resp["AI response"]
```

### Embedding Configuration

```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
OLLAMA_EMBEDDING_DIMENSIONS=768
```

The embedding service has been tested with single-text and multi-text generation, producing 768-dimensional vectors.

> ⚠️ **Important:** The Atlas Vector Search index dimensions **must match** the embedding model's output. If you change the model, existing vectors may need regenerating and the index must be updated.

### Deployment Consideration

Ollama currently runs locally. A deployed backend **cannot** reach Ollama on your personal computer via `localhost`. Before production, either:

1. Run the embedding service in a private environment reachable by the backend, **or**
2. Replace it with a hosted embedding provider.

---

## 🗄️ Database Design

MongoDB Atlas is the primary database; Mongoose handles schemas, validation, and queries.

```mermaid
erDiagram
    USER ||--o{ CONVERSATION : owns
    USER ||--o{ MEMORY : owns
    USER ||--o{ REFRESH_TOKEN : "has sessions"
    USER ||--o{ ACCOUNT_ACTION_TOKEN : requests

    MEMORY {
        ObjectId userId
        string content
        string category
        string memoryKey
        string memoryType
        string importance
        date expiresAt
        date createdAt
        date updatedAt
    }
```

| Model | Purpose |
|---|---|
| `User` | Accounts and authentication details |
| `Conversation` | Chat conversations and history |
| `Memory` | User-specific memories |
| `RefreshToken` | Refresh sessions |
| `AccountActionToken` | Email verification and password reset actions |

### Key Indexes (Memory)

- **Unique partial index** on `userId` + `memoryKey` - supports per-user memory management.
- **TTL index** on `expiresAt` - removes expired temporary memories.

### Other Database Practices

Schema validation · unique / partial / TTL indexes · timestamps · connection monitoring · slow-query monitoring.

---

## 🛡️ Security

```mermaid
flowchart LR
    Req["Incoming request"] --> H["Helmet headers"]
    H --> CORS["CORS origin check"]
    CORS --> Body["Body size limit"]
    Body --> RL["Rate limiting"]
    RL --> JWT["JWT verification"]
    JWT --> Own["Ownership / user-scope check"]
    Own --> Handler["Controller"]
    Handler --> Err["Centralized error handler"]
```

### Implemented Measures

- bcryptjs password hashing
- JWT authentication with refresh-token rotation
- Protected, user-scoped routes
- Helmet security headers
- CORS origin configuration
- Request body size limits
- Layered rate limiting
- Centralized error handling
- Environment-based secrets
- Sensitive log-field redaction
- Expiring account-action tokens

### Rate Limiting

| Operation | Limit |
|---|---|
| Authentication | 10 requests / 15 min per IP |
| Account actions | 5 requests / hour per IP |
| Chat & other API operations | Dedicated API and operation-specific limiters |

Actual limits are defined in the backend middleware configuration.

### Production Considerations

- Use a **shared store such as Redis** for rate limiting across multiple instances.
- Use **HTTPS** and securely managed secrets.

---

## 📊 Logging & Monitoring

Pino provides structured JSON logging with configurable levels, request ID tracking, request duration, DB connection monitoring, slow-query monitoring, Groq retry/error logging, and safe error metadata.

**Never logged:** passwords, access/refresh tokens, API keys, prompts and private messages, memory contents, conversation summaries.

### Health Endpoints

| Endpoint | Purpose |
|---|---|
| `/` | Basic application health response |
| `/health/live` | Process liveness |
| `/health/ready` | Readiness (checks MongoDB connection state) |

### Graceful Shutdown

```mermaid
flowchart LR
    Sig["SIGTERM / SIGINT"] --> A["Stop accepting<br/>new connections"]
    A --> B["Close active<br/>server connections"]
    B --> C["Disconnect MongoDB"]
    C --> D["Exit cleanly"]
```

---

## 📡 API Reference

All routes use the `/api` prefix. Exact payloads are defined by the route, controller, and service implementations.

### Authentication

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/auth/register` | Register a user | Public |
| POST | `/api/auth/login` | Login | Public |
| POST | `/api/auth/refresh` | Refresh tokens | Refresh session |
| POST | `/api/auth/logout` | Logout | Session |
| POST | `/api/auth/verify-email` | Verify email | Public |
| POST | `/api/auth/resend-verification` | Resend verification email | Public |
| POST | `/api/auth/forgot-password` | Request password reset | Public |
| POST | `/api/auth/reset-password` | Reset password | Public |
| GET | `/api/auth/me` | Get authenticated user | Protected |

### Chat & Conversations

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/chat` | Generate an AI response | Protected |
| POST | `/api/chat/stream` | Generate a streaming response (SSE) | Protected |
| GET | `/api/chat/conversations` | List conversations | Protected |
| GET | `/api/chat/conversations/:conversationId` | Get conversation details | Protected |
| PATCH | `/api/chat/conversations/:conversationId` | Update (rename) conversation | Protected |
| DELETE | `/api/chat/conversations/:conversationId` | Delete conversation | Protected |

### Memory

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/memories` | Get user memories | Protected |
| POST | `/api/memories` | Create a memory | Protected |
| DELETE | `/api/memories` | Delete user memories | Protected |
| DELETE | `/api/memories/:id` | Delete a specific memory | Protected |

---

## 🔧 Environment Configuration

The backend reads variables from `OpenAI_Key/src/.env`.

> 🚫 **Never commit `.env` files, API keys, database credentials, or JWT secrets.**

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Application environment |
| `LOG_LEVEL` | Logging level |
| `PORT` | Backend port |
| `TRUST_PROXY_HOPS` | Trusted proxy configuration |
| `JSON_BODY_LIMIT` | JSON request size limit |
| `MONGODB_URI` | MongoDB connection string |
| `MONGODB_SLOW_QUERY_MS` | Slow-query threshold |
| `GROQ_API_KEY` | Groq API key |
| `GROQ_MODEL` | Chat model |
| `GROQ_SUMMARIZATION_MODEL` | Summarization model |
| `JWT_ACCESS_SECRET` | Access token signing secret |
| `JWT_REFRESH_SECRET` | Refresh token signing secret |
| `JWT_ACCESS_EXPIRES_IN` | Access token expiry |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token expiry |
| `FRONTEND_URL` | Allowed frontend origin |
| `RESEND_API_KEY` | Resend API key |
| `RESEND_FROM_EMAIL` | Verified sender email |
| `EMAIL_VERIFICATION_EXPIRES_MINUTES` | Verification token expiry |
| `PASSWORD_RESET_EXPIRES_MINUTES` | Password reset token expiry |
| `OLLAMA_BASE_URL` | Ollama service URL |
| `OLLAMA_EMBEDDING_MODEL` | Embedding model |
| `OLLAMA_EMBEDDING_DIMENSIONS` | Embedding vector dimensions |

### Example `.env` Template

```env
NODE_ENV=development
LOG_LEVEL=debug
PORT=5000

TRUST_PROXY_HOPS=0
JSON_BODY_LIMIT=1mb

MONGODB_URI=your_mongodb_connection_string
MONGODB_SLOW_QUERY_MS=250

GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
GROQ_SUMMARIZATION_MODEL=openai/gpt-oss-120b

JWT_ACCESS_SECRET=your_access_secret
JWT_REFRESH_SECRET=your_refresh_secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

FRONTEND_URL=http://localhost:5173

RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=your_verified_sender_email

EMAIL_VERIFICATION_EXPIRES_MINUTES=30
PASSWORD_RESET_EXPIRES_MINUTES=15

OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
OLLAMA_EMBEDDING_DIMENSIONS=768
```

Replace every placeholder with your own values and never reuse example secrets in production. Required configuration is validated at startup - see `src/config/config.js` for current rules and defaults.

---

## 🚀 Quick Start

### Prerequisites

- Node.js and npm
- MongoDB Atlas account
- Groq API account and key
- [Ollama](https://ollama.com) with the `nomic-embed-text` model

### Setup Overview

```mermaid
flowchart LR
    A["1. Clone repo"] --> B["2. Install backend deps"]
    B --> C["3. Create src/.env"]
    C --> D["4. Install Ollama +<br/>pull model"]
    D --> E["5. Start backend :5000"]
    E --> F["6. Install frontend deps"]
    F --> G["7. Start frontend :5173"]
    G --> H["8. Register and chat 🎉"]
```

### 1. Clone

```bash
git clone YOUR_REPOSITORY_URL
cd Groq_chatbot
```

### 2. Backend

```bash
cd OpenAI_Key
npm install
```

Create `src/.env` using the [template above](#example-env-template).

### 3. Ollama

```bash
ollama pull nomic-embed-text
ollama list        # verify the model is available
```

### 4. Start the backend

```bash
npm run dev
```

Runs at `http://localhost:5000`.

### 5. Frontend (new terminal)

```bash
cd groq-chatbot-frontend
npm install
npm run dev
```

Runs at `http://localhost:5173`.

### 6. Verify

- `http://localhost:5000/`
- `http://localhost:5000/health/live`
- `http://localhost:5000/health/ready`
- Open `http://localhost:5173`, register an account, and start chatting.

---

## 📜 Scripts & Commands

### Backend

| Command | Description |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Start in watch mode |
| `npm start` | Start the server |

> The backend `test` script is still a placeholder - no automated test runner is configured yet.

### Frontend

| Command | Description |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Start Vite dev server |
| `npm run build` | TypeScript checks + production build |
| `npm run lint` | Run Oxlint |
| `npm run preview` | Preview production build |

### Embedding Test

From the backend directory:

```bash
node --env-file=src/.env scripts/testEmbedding.js
```

The explicit `--env-file` flag is required because the env file lives in `src/`, not the backend root.

---

## ✅ Testing & QA

| Area | Status |
|---|---|
| Frontend production build | ✅ Passing |
| Frontend lint (Oxlint) | ✅ Passing |
| Manual workflow testing (auth, chat, streaming, conversations, UI) | ✅ Done |
| Backend manual verification | ✅ Done during implementation |
| Backend automated test suite | ⏳ Not yet implemented |
| End-to-end tests | ⏳ Not yet implemented |

**Areas needing automated tests before production:** authentication & authorization · refresh token rotation · verification & password reset · conversation ownership · memory isolation · memory conflict resolution · embedding generation · vector retrieval · rate limiting · error handling · health checks.

**Candidate tooling:** Vitest or Jest · Supertest · a dedicated MongoDB test database · frontend component tests · Playwright for E2E.

---

## 🩺 Troubleshooting

| Problem | What to check |
|---|---|
| **Env file not found** | File must be at `OpenAI_Key/src/.env`. For standalone scripts use `node --env-file=src/.env <script>`. |
| **MongoDB connection failure** | Connection string, DB username/password, Atlas network access (IP allow-list), database availability. |
| **Groq API errors** | API key, model availability, rate limits, tokens-per-minute limits, request size / model constraints. |
| **Ollama connection failure** | Run `ollama list`; check `http://localhost:11434`; confirm the configured model exists. |
| **Frontend can't reach backend** | Backend on `:5000`, frontend on `:5173`, `FRONTEND_URL` matches the frontend origin, CORS config, browser console and backend logs. |
| **Works locally, fails when deployed** | `localhost` means the machine/container running the backend - Ollama must be reachable from the deployed backend. |

---

## 🗺️ Roadmap

### Deployment Plan

```mermaid
flowchart LR
    T0["T9.0<br/>README and docs"] --> T1["T9.1<br/>Git and hosting decisions"]
    T1 --> T2["T9.2<br/>Backend prod config"]
    T2 --> T3["T9.3<br/>Frontend deploy"]
    T3 --> T4["T9.4<br/>Backend deploy"]
    T4 --> T5["T9.5<br/>MongoDB prod config"]
    T5 --> T6["T9.6<br/>Secrets and domain"]
    T6 --> T7["T9.7<br/>CI/CD"]
    T7 --> T8["T9.8<br/>Verification and rollback"]
```

| Task | Description | Status |
|---|---|---|
| P3-T9.0 | Project README and architecture documentation | 🟡 In progress |
| P3-T9.1 | Git repository preparation and hosting decisions | ⚪ Pending |
| P3-T9.2 | Backend production configuration | ⚪ Pending |
| P3-T9.3 | Frontend production deployment | ⚪ Pending |
| P3-T9.4 | Backend deployment | ⚪ Pending |
| P3-T9.5 | MongoDB production configuration | ⚪ Pending |
| P3-T9.6 | Environment variables, secrets, and domain configuration | ⚪ Pending |
| P3-T9.7 | CI/CD pipeline | ⚪ Pending |
| P3-T9.8 | Production verification and rollback planning | ⚪ Pending |

### Target Production Architecture (Planned)

```mermaid
flowchart TB
    User([Users]) -->|HTTPS| FE["Frontend Hosting"]
    User -->|HTTPS| BE["Backend Service"]
    FE --> BE
    BE --> Redis[("Redis<br/>distributed rate limiting")]
    BE --> Atlas[("MongoDB Atlas<br/>+ Vector Search")]
    BE --> Groq["Groq API"]
    BE --> Emb["Embedding Service<br/>private network or hosted provider"]
    BE --> Resend["Resend"]
    BE --> Mon["Logging and error monitoring"]
```

> Hosting providers are not yet chosen; they will be finalized in **P3-T9.1**. Initial target scale: **~100-1,000 users**.

**Items to evaluate:** hosting provider and pricing · backend resources · frontend hosting · Atlas capacity · Groq usage limits · embedding infrastructure · Redis · HTTPS and domain · monitoring · backups and recovery · CI/CD.

### Future Enhancements

- Automated backend unit / integration tests and E2E tests
- Redis-based distributed rate limiting
- Background job processing and message queues
- Improved RAG retrieval and ranking; advanced memory retrieval
- Usage analytics; token and API cost tracking
- Admin dashboard
- Production monitoring and alerting
- CI/CD automation
- Docker-based deployment and horizontal scaling
- Multi-provider LLM support

---

## 📌 Project Status

The core full-stack implementation, AI integration, authentication, conversation management, memory architecture, frontend improvements, RAG foundations, and backend logging are complete.

**Current priority:** finish documentation (P3-T9) and move on to production deployment.

---

## ⚠️ Important Notes

- Never commit `.env` files, API keys, database credentials, or JWT secrets.
- Configure MongoDB Atlas Vector Search before relying on semantic retrieval.
- Ensure embedding dimensions match the vector index.
- Do not expose Ollama or other internal services publicly without proper security controls.
- Use HTTPS and secure secrets in production.
- Review all production configuration before making the application public.

---

<div align="center">

*Built as a full-stack AI application to explore modern web development, LLM integration, persistent memory, embeddings, and Retrieval-Augmented Generation.*

</div>
<div align="center">
 
# 🤖 Groq AI Chatbot
 
**A production-deployed, full-stack AI chatbot with real-time streaming, persistent user memory, and Retrieval-Augmented Generation (RAG).**
 
`React 19` · `TypeScript` · `Vite` · `Node.js` · `Express 5` · `MongoDB Atlas` · `Groq` · `Cloudflare Workers AI`
 
### 🌐 [Live Demo → smart-groq-chatbot.vercel.app](https://smart-groq-chatbot.vercel.app/)
 
[Features](#-features) · [Architecture](#-system-architecture) · [Getting Started](#-getting-started) · [API](#-api-reference) · [Deployment](#-production-deployment)
 
</div>
 
---
 
## 📖 Table of Contents
 
1. [Overview](#-overview)
2. [Features](#-features)
3. [Tech Stack](#-tech-stack)
4. [System Architecture](#-system-architecture)
5. [Project Structure](#-project-structure)
6. [Backend Design](#-backend-design)
7. [Frontend Design](#-frontend-design)
8. [Authentication & Account Security](#-authentication--account-security)
9. [AI Chat & Streaming](#-ai-chat--streaming)
10. [Persistent Memory](#-persistent-memory)
11. [RAG & Vector Search](#-rag--vector-search)
12. [Database Design](#-database-design)
13. [Security](#-security)
14. [Logging & Monitoring](#-logging--monitoring)
15. [API Reference](#-api-reference)
16. [Environment Configuration](#-environment-configuration)
17. [Getting Started](#-getting-started)
18. [Scripts & Commands](#-scripts--commands)
19. [Testing & QA](#-testing--qa)
20. [Production Deployment](#-production-deployment)
21. [Troubleshooting](#-troubleshooting)
22. [Roadmap & Project Status](#-roadmap--project-status)
 
---
 
## 🌟 Overview
 
Groq AI Chatbot is a full-stack application that lets users chat with large language models through a modern web interface. It supports secure authentication, token-by-token response streaming, conversation management, long-term per-user memory, and semantic retrieval of that memory across conversations.
 
The application is deployed with the frontend on **Vercel**, the backend on **Render**, and **MongoDB Atlas** for persistent storage.
 
---
 
## ✨ Features
 
| Area | Highlights |
|---|---|
| 💬 **AI Chat** | Groq-powered conversations, SSE streaming, stop generation, regenerate and continue responses, titles and summaries, Markdown rendering, syntax-highlighted code, copy responses, error handling and retry |
| 🔐 **Authentication** | Registration and login, JWT access tokens, refresh-token sessions with rotation, logout and session invalidation, email verification (with resend), forgot / reset password, protected routes |
| 🛡️ **Account Security** | Password hashing, expiring account-action tokens, **account deletion with password confirmation**, strict per-user data isolation |
| 🗂️ **Conversations** | Create, persist, retrieve, rename, and delete conversations; auto-generated titles and summaries; isolation between users |
| 🧠 **Persistent Memory** | Cross-conversation memory, categories, permanent and temporary types, automatic expiry, importance levels, conflict resolution, user-scoped retrieval |
| 🔎 **RAG** | Embeddings via Cloudflare Workers AI, storage in MongoDB Atlas, Atlas Vector Search retrieval, retrieved context added to Groq prompts, cross-conversation retrieval |
| 🎨 **User Interface** | Responsive chat UI, dark / light themes, reusable dialogs, loading and streaming states, auth screens, conversation sidebar and settings |
 
---
 
## 🧰 Tech Stack
 
| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, CSS |
| State Management | React state and context |
| Backend | Node.js, Express |
| Database | MongoDB Atlas, Mongoose |
| AI Chat Provider | Groq API (via OpenAI-compatible SDK) |
| Embedding Provider | Cloudflare Workers AI |
| Embedding Model | `@cf/baai/bge-base-en-v1.5` (768 dimensions) |
| Vector Search | MongoDB Atlas Vector Search |
| Authentication | JWT, bcrypt |
| Email | Resend |
| Logging | Pino |
| Security | Helmet, express-rate-limit |
| Markdown / Code | react-markdown, remark-gfm, react-syntax-highlighter |
| Linting | Oxlint |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |
| Version Control | Git and GitHub |
 
---
 
## 🏗️ System Architecture
 
```mermaid
flowchart TB
    User([👤 User])
 
    subgraph Vercel["Vercel"]
        Frontend["React + TypeScript<br/>Frontend"]
    end
 
    subgraph Render["Render"]
        direction TB
        MW["Middleware<br/>Request Context · Helmet · CORS<br/>Rate Limit · JWT Auth"]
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
        Groq["Groq API<br/>LLM"]
        CF["Cloudflare Workers AI<br/>bge-base-en-v1.5"]
        Resend["Resend<br/>Email"]
    end
 
    subgraph Atlas["MongoDB Atlas"]
        DB[("Users · Conversations<br/>Memories · Refresh Tokens<br/>Account Action Tokens")]
        Vector[("Atlas Vector Search")]
    end
 
    User --> Frontend
    Frontend <-->|"HTTPS · REST + SSE"| MW
 
    ChatSvc --> Groq
    SumSvc --> Groq
    EmbSvc --> CF
    MailSvc --> Resend
 
    AuthSvc --> DB
    ConvSvc --> DB
    MemSvc --> DB
    MemSvc --> Vector
    ChatSvc --> MemSvc
    ChatSvc --> ConvSvc
    MemSvc --> EmbSvc
```
 
### Application Flow
 
```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant F as React Frontend
    participant B as Express Backend
    participant M as Memory Service
    participant DB as MongoDB Atlas
    participant G as Groq
 
    U->>F: Send message
    F->>B: Authenticated request
    B->>B: Validate JWT and rate limits
    B->>M: Retrieve relevant memories
    M->>DB: Vector search (user-scoped)
    DB-->>M: Matching memories
    M-->>B: Memory context
    B->>G: Conversation + memory context
    loop Streamed chunks
        G-->>B: Token chunk
        B-->>F: SSE event
        F-->>U: Update response
    end
    B->>DB: Persist conversation and memory updates
```
 
---
 
## 📁 Project Structure
 
The project consists of two independent applications.
 
```text
Groq_chatbot/
├── OpenAI_Key/                      # Backend (Render)
│   ├── server.js                    # Entry point, startup and graceful shutdown
│   ├── package.json
│   ├── scripts/
│   └── src/
│       ├── .env                     # Environment variables (never commit)
│       ├── app.js                   # Express app configuration
│       ├── config/                  # config.js, database.js, groq.js
│       ├── controllers/             # auth, chat, conversation, memory
│       ├── middleware/              # auth, error, rateLimit, requestContext
│       ├── models/                  # user, conversation, memory,
│       │                            # refreshToken, accountActionToken
│       ├── routes/                  # auth, chat, memory
│       ├── services/                # auth, chat, conversation, memory,
│       │                            # memoryCorrection, embedding,
│       │                            # summarization, email, refreshToken,
│       │                            # accountAction
│       └── utils/                   # jwt, password, logger, token, groq retry/error
│
├── groq-chatbot-frontend/           # Frontend (Vercel)
│   ├── index.html
│   ├── public/
│   └── src/
│       ├── App.tsx · main.tsx
│       ├── components/              # AuthScreen, ChatInput, ChatMessage, Sidebar,
│       │                            # MarkdownRenderer, CodeBlockRenderer, common/Dialog
│       ├── context/                 # AuthContext, useAuth
│       ├── hooks/                   # useChat
│       ├── pages/                   # ChatPage
│       ├── services/                # api, auth.service, chat.service
│       └── types/                   # chat.types
│
└── README.md
```
 
*This is a high-level overview; individual files may vary as the application evolves.*
 
---
 
## ⚙️ Backend Design
 
```mermaid
flowchart LR
    R["Routes<br/>Define endpoints"] --> C["Controllers<br/>HTTP in / out"]
    C --> S["Services<br/>Business logic"]
    S --> M["Models<br/>Mongoose schemas"]
    M --> D[("MongoDB Atlas")]
 
    MW["Middleware<br/>auth · errors<br/>rate limit · context"] -.-> R
    CFG["Config"] -.-> S
    U["Utils"] -.-> S
```
 
| Layer | Responsibility |
|---|---|
| **Routes** | Define API endpoints |
| **Controllers** | Handle HTTP requests and responses |
| **Services** | Implement business logic |
| **Models** | Define MongoDB schemas |
| **Middleware** | Authentication, request processing, rate limiting, error handling |
| **Config** | Centralized application and service configuration |
| **Utils** | Shared helpers |
 
**Server startup (`server.js`)** loads `src/.env`, validates configuration, connects to MongoDB, starts Express, and handles graceful shutdown and fatal process errors.
 
**Application setup (`app.js`)** configures request context and IDs, Helmet, CORS, JSON body parsing, health endpoints, route mounting, not-found handling, and centralized error handling.
 
---
 
## 🖥️ Frontend Design
 
```mermaid
flowchart TB
    Main["main.tsx"] --> App["App.tsx"]
    App --> AuthCtx["AuthContext · useAuth"]
    AuthCtx -->|unauthenticated| AuthScreen["AuthScreen"]
    AuthCtx -->|authenticated| ChatPage["ChatPage"]
 
    ChatPage --> Sidebar["Sidebar<br/>conversations and settings"]
    ChatPage --> Messages["ChatMessage"]
    ChatPage --> Input["ChatInput"]
    ChatPage --> Hook["useChat<br/>chat state and logic"]
 
    Messages --> MD["MarkdownRenderer"]
    MD --> Code["CodeBlockRenderer<br/>lazy-loaded highlighter"]
 
    Hook --> ChatSvc["chat.service.ts"]
    AuthCtx --> AuthSvc["auth.service.ts"]
    ChatSvc --> API["api.ts"]
    AuthSvc --> API
```
 
- Reusable components, centralized API services, TypeScript interfaces, and custom hooks.
- Reusable dialogs replace browser alerts and prompts.
- Dark and light themes with responsive layout.
- Lazy-loaded syntax highlighting reduced the highlighter-related chunk from ~**626.63 KB** to ~**63.14 KB** in the measured build.
 
---
 
## 🔐 Authentication & Account Security
 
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
    B->>B: Verify password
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
    F->>B: POST /api/auth/refresh
    B->>DB: Validate refresh session
    B->>DB: Rotate - revoke old, store new
    B-->>F: New access + refresh tokens
    F->>B: Retry original request
```
 
### Email Verification & Password Recovery
 
```mermaid
flowchart LR
    A["Register / Forgot password"] --> B["Create expiring<br/>account action token"]
    B --> C["Send email via Resend"]
    C --> D["User opens link"]
    D --> E["Backend validates token"]
    E --> F["Email verified /<br/>Password reset"]
```
 
### Account Deletion
 
Users can delete their account with `DELETE /api/auth/me`. The request requires authentication **and password confirmation**.
 
```mermaid
flowchart TD
    A["DELETE /api/auth/me"] --> B{"Authenticated?"}
    B -->|No| X["Rejected"]
    B -->|Yes| C{"Password confirmed?"}
    C -->|No| X
    C -->|Yes| D["Delete conversations"]
    D --> E["Delete memories"]
    E --> F["Delete refresh-token sessions"]
    F --> G["Delete user account"]
    G --> H["Account fully removed"]
```
 
### Token Defaults
 
| Token | Purpose | Default Expiry |
|---|---|---|
| Access Token | Authorizes protected API requests | 15 minutes |
| Refresh Token | Obtains new access tokens | 7 days |
| Email Verification Token | Verifies email address | 30 minutes |
| Password Reset Token | Resets password | 15 minutes |
 
Expiry values are configurable through environment variables.
 
---
 
## 🧠 AI Chat & Streaming
 
The OpenAI SDK is configured with Groq's OpenAI-compatible endpoint:
 
```text
https://api.groq.com/openai/v1
```
 
| Purpose | Default Model |
|---|---|
| Chat responses | `openai/gpt-oss-20b` |
| Summarization | `openai/gpt-oss-120b` |
 
Models are configurable via `GROQ_MODEL` and `GROQ_SUMMARIZATION_MODEL`.
 
```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant G as Groq
 
    U->>F: Send message
    F->>B: POST /api/chat/stream
    B->>G: Start streaming completion
    loop Response chunks
        G-->>B: Token chunk
        B-->>F: SSE event
        F-->>U: Progressive update
    end
    B-->>F: Stream complete
    U->>F: (optional) Stop generation
```
 
A dedicated Groq retry utility handles temporary API failures and rate-limit errors.
 
---
 
## 🧩 Persistent Memory
 
```mermaid
flowchart TD
    Msg["User message"] --> Extract["Identify memory-worthy info"]
    Extract --> Conflict{"Conflicts with<br/>existing memory?"}
    Conflict -->|Yes| Correct["Memory Correction Service<br/>resolve / update"]
    Conflict -->|No| Save["Save new memory"]
    Correct --> Embed["Generate embedding<br/>Cloudflare Workers AI"]
    Save --> Embed
    Embed --> Store[("Memory collection<br/>MongoDB Atlas")]
    Store --> Filter["Active-memory filter<br/>excludes expired"]
    Filter --> Prompt["Added to Groq prompt context"]
```
 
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
 
- **Permanent** memories remain until changed or deleted.
- **Temporary** memories expire automatically using `expiresAt` and a MongoDB TTL index. Because TTL deletion is not instantaneous, expired memories are also filtered at query time.
- **Importance** (`high`, `medium`, `low`) guides retrieval and prompt construction.
- **Conflict resolution** updates memories when new information supersedes old, for example *"learning JavaScript"* → *"now working with TypeScript"*.
- All memories are scoped to the authenticated user.
 
---
 
## 🔎 RAG & Vector Search
 
RAG retrieves relevant user memories and supplies them to the Groq LLM as context, so responses stay personalized across conversations.
 
```mermaid
flowchart TD
    Input["User query"] --> Embed["Cloudflare Workers AI<br/>bge-base-en-v1.5"]
    Embed --> Vec["768-dim embedding"]
    Vec --> Atlas[("MongoDB Atlas<br/>Vector Search")]
    Atlas --> Retrieve["Retrieve relevant memories<br/>(user-scoped)"]
    Retrieve --> Prompt["Context-aware prompt"]
    Prompt --> LLM["Groq LLM"]
    LLM --> Resp["Streamed AI response"]
```
 
### Embedding Configuration
 
| Setting | Value |
|---|---|
| Provider | Cloudflare Workers AI |
| Model | `@cf/baai/bge-base-en-v1.5` |
| Vector dimensions | `768` |
| Vector database | MongoDB Atlas |
| Search mechanism | MongoDB Atlas Vector Search |
 
### Retrieval Workflow
 
1. User information is converted into an embedding and stored alongside its memory.
2. When a query arrives, it is converted into an embedding.
3. Atlas Vector Search retrieves semantically relevant memories.
4. Retrieved memories are added to the Groq prompt context.
5. Groq generates a context-aware response, streamed back via SSE.
 
### Validation
 
- Single-text and multiple-text embedding generation tested.
- 768-dimensional output validated.
- Atlas Vector Search integration implemented.
- Existing memory embeddings migrated to Cloudflare Workers AI.
- Cross-conversation retrieval validated through real Groq responses.
- Memory store automated test suite: **12 / 12 passing**.
 
> **Important:** The Atlas Vector Search index dimensions must match the embedding model output. Changing the embedding model requires regenerating existing vectors and updating the vector index.
 
---
 
## 🗄️ Database Design
 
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
        number[] embedding
        date expiresAt
        date createdAt
        date updatedAt
    }
```
 
| Model | Purpose |
|---|---|
| `User` | Accounts and authentication details |
| `Conversation` | Chat conversations and messages |
| `Memory` | User memories and their embeddings |
| `RefreshToken` | Refresh-token sessions |
| `AccountActionToken` | Email verification and password reset actions |
 
**Key memory indexes:** a unique partial index on `userId` + `memoryKey`, a TTL index on `expiresAt`, and the Atlas Vector Search index on the embedding field.
 
Other practices: schema validation, timestamps, connection monitoring, and slow-query monitoring.
 
---
 
## 🛡️ Security
 
```mermaid
flowchart LR
    Req["Incoming request"] --> H["Helmet headers"]
    H --> CORS["CORS origin check"]
    CORS --> Body["Body size limit"]
    Body --> RL["Rate limiting"]
    RL --> JWT["JWT verification"]
    JWT --> Own["User-scope check"]
    Own --> Handler["Controller"]
    Handler --> Err["Centralized error handler"]
```
 
- bcrypt password hashing
- JWT authentication with refresh-token rotation
- Protected, user-scoped routes and data isolation
- Helmet security headers and CORS origin configuration
- Request body size limits
- Layered rate limiting (e.g. authentication: 10 requests / 15 min per IP; account actions: 5 requests / hour per IP)
- Centralized error handling
- Environment-based secrets and sensitive log-field redaction
- Expiring account-action tokens
- HTTPS in production
 
**Security practices:** use strong, unique JWT secrets · never commit environment files · restrict API credentials to required permissions · keep production and local credentials separate.
 
---
 
## 📊 Logging & Monitoring
 
Pino provides structured JSON logging with configurable levels, request ID tracking, request duration, database connection monitoring, slow-query monitoring, and Groq retry/error logging.
 
**Never logged:** passwords, tokens, API keys, prompts and private messages, memory contents, conversation summaries.
 
| Endpoint | Purpose |
|---|---|
| `/` | Basic application health response |
| `/health/live` | Process liveness |
| `/health/ready` | Readiness (MongoDB connection state) |
 
```mermaid
flowchart LR
    Sig["Shutdown signal"] --> A["Stop accepting<br/>new connections"]
    A --> B["Close active<br/>connections"]
    B --> C["Disconnect MongoDB"]
    C --> D["Exit cleanly"]
```
 
---
 
## 📡 API Reference
 
All routes use the `/api` prefix.
 
### Authentication
 
| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/auth/register` | Register a new account | Public |
| POST | `/api/auth/login` | Authenticate a user | Public |
| POST | `/api/auth/logout` | Log out and invalidate session | Protected |
| POST | `/api/auth/refresh` | Refresh authentication tokens | Refresh token |
| GET | `/api/auth/me` | Retrieve authenticated user | Protected |
| POST | `/api/auth/verify-email` | Verify email address | Public |
| POST | `/api/auth/resend-verification` | Resend verification email | Public |
| POST | `/api/auth/forgot-password` | Request password recovery | Public |
| POST | `/api/auth/reset-password` | Reset password | Public |
| DELETE | `/api/auth/me` | Delete account and associated data (password required) | Protected |
 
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
 
Refer to the backend route files for exact request payloads and response formats.
 
---
 
## 🔧 Environment Configuration
 
The backend reads variables from `OpenAI_Key/src/.env`. Configuration and validation rules are centralized in `OpenAI_Key/src/config/config.js`.
 
> 🚫 **Never commit `.env` files or expose API keys, database credentials, or JWT secrets.**
 
| Variable | Purpose |
|---|---|
| `NODE_ENV` | Application environment |
| `LOG_LEVEL` | Logging level |
| `PORT` | Backend server port |
| `TRUST_PROXY_HOPS` | Trusted reverse-proxy configuration |
| `JSON_BODY_LIMIT` | Maximum JSON request body size |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `MONGODB_SLOW_QUERY_MS` | Slow database query threshold |
| `GROQ_API_KEY` | Groq API credential |
| `GROQ_MODEL` | Main Groq model |
| `GROQ_SUMMARIZATION_MODEL` | Summarization model |
| `JWT_ACCESS_SECRET` | Access-token signing secret |
| `JWT_REFRESH_SECRET` | Refresh-token signing secret |
| `JWT_ACCESS_EXPIRES_IN` | Access-token expiration |
| `JWT_REFRESH_EXPIRES_IN` | Refresh-token expiration |
| `FRONTEND_URL` | Allowed frontend origin |
| `RESEND_API_KEY` | Resend API credential |
| `RESEND_FROM_EMAIL` | Sender email address |
| `EMAIL_VERIFICATION_EXPIRES_MINUTES` | Verification token expiration |
| `PASSWORD_RESET_EXPIRES_MINUTES` | Password reset token expiration |
| *Cloudflare Workers AI variables* | Embedding credentials and model settings - see the exact names in `src/config/config.js` |
 
Production environment variables are configured separately from local development in the Render and Vercel dashboards.
 
---
 
## 🚀 Getting Started
 
```mermaid
flowchart LR
    A["1. Clone"] --> B["2. Install backend"]
    B --> C["3. Create src/.env"]
    C --> D["4. Start backend :5000"]
    D --> E["5. Install frontend"]
    E --> F["6. Start frontend :5173"]
    F --> G["7. Register and chat 🎉"]
```
 
### Prerequisites
 
- Node.js and npm
- Git
- MongoDB Atlas account and database (with a Vector Search index)
- Groq API key
- Cloudflare account with Workers AI access
- Resend account for email
 
### 1. Clone
 
```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd Groq_chatbot
```
 
### 2. Configure and start the backend
 
```bash
cd OpenAI_Key
npm install
```
 
Create `OpenAI_Key/src/.env` using the variable names in `src/config/config.js`, then:
 
```bash
npm run dev
```
 
If you prefer to run the server directly:
 
```bash
node --env-file=src/.env server.js
```
 
The backend runs at `http://localhost:5000`.
 
### 3. Configure and start the frontend
 
In a new terminal:
 
```bash
cd groq-chatbot-frontend
npm install
npm run dev
```
 
Set the frontend's API base URL to `http://localhost:5000` for local development. The frontend runs at `http://localhost:5173`.
 
### 4. Verify
 
- `http://localhost:5000/health/live`
- `http://localhost:5000/health/ready`
- Open `http://localhost:5173`, register an account, and start chatting.
 
---
 
## 📜 Scripts & Commands
 
| Location | Command | Description |
|---|---|---|
| Backend | `npm install` | Install dependencies |
| Backend | `npm run dev` | Start in watch mode |
| Backend | `npm start` | Start the server |
| Frontend | `npm install` | Install dependencies |
| Frontend | `npm run dev` | Start Vite dev server |
| Frontend | `npm run build` | TypeScript checks + production build |
| Frontend | `npm run lint` | Run Oxlint |
| Frontend | `npm run preview` | Preview production build |
 
---
 
## 🧪 Testing & QA
 
| Area | Status |
|---|---|
| Frontend production build | ✅ Passing |
| Frontend lint (Oxlint) | ✅ Passing |
| Authentication workflows | ✅ Tested |
| Authorization and protected routes | ✅ Tested |
| Email verification | ✅ Tested |
| Password recovery | ✅ Tested |
| Account deletion | ✅ Tested |
| Chat and SSE streaming | ✅ Tested |
| Conversation management | ✅ Tested |
| Memory isolation | ✅ Tested |
| Memory conflict resolution | ✅ Tested |
| RAG and cross-conversation retrieval | ✅ Validated |
| Memory store automated tests | ✅ 12 / 12 passing |
| Frontend workflow validation | ✅ Completed |
| Backend QA | ✅ Completed |
| Production deployment workflows | ✅ Verified |
 
QA combined automated tests (where available) with manual workflow validation.
 
---
 
## 🌐 Production Deployment
 
```mermaid
flowchart TB
    Users([👥 Users]) -->|HTTPS| Vercel["Frontend<br/>Vercel"]
    Vercel -->|"HTTPS · REST + SSE"| Render["Backend<br/>Render"]
    Render --> Atlas[("MongoDB Atlas<br/>data + Vector Search")]
    Render --> Groq["Groq API<br/>chat"]
    Render --> CF["Cloudflare Workers AI<br/>embeddings"]
    Render --> Resend["Resend<br/>email"]
```
 
| Component | Platform |
|---|---|
| Frontend | Vercel - [smart-groq-chatbot.vercel.app](https://smart-groq-chatbot.vercel.app/) |
| Backend | Render |
| Database | MongoDB Atlas |
| Chat AI | Groq API |
| Embeddings | Cloudflare Workers AI |
| Email | Resend |
 
- **Frontend:** deployed on Vercel.
- **Backend:** deployed on Render with production environment variables configured separately from local development; reverse-proxy behavior is configured through backend deployment settings.
- **Database:** MongoDB Atlas stores accounts, conversations, refresh sessions, memories, and embeddings; Atlas Vector Search powers semantic memory retrieval.
 
### Deployment Checklist
 
- [x] Frontend deployed
- [x] Backend deployed
- [x] MongoDB Atlas connected
- [x] Groq API integration verified
- [x] Cloudflare Workers AI integration verified
- [x] Authentication workflows validated
- [x] Chat and streaming workflows validated
- [x] Memory and RAG workflows validated
- [x] Frontend production build verified
- [x] Production application workflows tested
 
---
 
## 🩺 Troubleshooting
 
| Problem | What to check |
|---|---|
| **Env file not found** | File must be at `OpenAI_Key/src/.env`; for direct runs use `node --env-file=src/.env server.js`. |
| **MongoDB connection failure** | Connection string, credentials, Atlas network access (IP allow-list), database availability. |
| **Groq API errors** | API key, model availability, rate limits, tokens-per-minute limits, request size. |
| **Embedding / RAG errors** | Cloudflare credentials and model name, vector dimensions (`768`) matching the Atlas Vector Search index. |
| **Frontend can't reach backend** | Backend URL in frontend config, `FRONTEND_URL` matches the frontend origin, CORS, browser console, backend logs. |
| **Emails not arriving** | Resend API key, verified sender address (`RESEND_FROM_EMAIL`), spam folder. |
 
---
 
## 🗺️ Roadmap & Project Status
 
| Phase | Description | Status |
|---|---|---|
| Phase 1 | Core chatbot and full-stack implementation | ✅ Complete |
| Phase 2 | Persistent memory, embeddings, and RAG | ✅ Complete |
| Phase 3 | Frontend production readiness and backend QA | ✅ Complete |
| Phase 4 | Production deployment and verification | ✅ Complete |
 
**Development status:** Complete · **Deployment status:** Verified and live
 
The project is feature-complete and deployed. It will be maintained as needed, with fixes and improvements handled as issues or new requirements arise.
 
### Possible Future Enhancements
 
- Expanded automated backend integration and end-to-end tests
- MongoDB Atlas backup and recovery strategy
- Redis-based distributed rate limiting if scaling requires it
- Background job processing and message queues
- Usage analytics and AI token-cost tracking
- Admin dashboard
- Production monitoring and alerting improvements
- CI/CD automation
- Multi-provider LLM support
 
---
 
## 👨‍💻 Development Notes
 
- Keep frontend and backend responsibilities separated.
- Keep user-specific data isolated by authenticated user ID.
- Avoid exposing secrets in source code or logs.
- Keep embedding dimensions consistent with the Atlas Vector Search index.
- Validate changes locally before deploying.
- Update this documentation when architecture or configuration changes.
 
---
 
<div align="center">
 
*Built as a full-stack AI application to explore modern web development, LLM integration, persistent memory, embeddings, and Retrieval-Augmented Generation.*
 
</div>

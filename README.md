# Nexus AI — Multi-Model AI Workspace

Nexus AI is a full-stack multi-model AI workspace that brings model discovery, intelligent routing, and streamed conversations into one interface. The React + Vite frontend connects to a FastAPI backend for authentication, conversation management, and AI generation.

<p align="center">
  <strong>Think beyond the ordinary.</strong><br/>
  One workspace. Multiple minds.
</p>

<p align="center">
  <a href="https://www.nexus-ai-nv.run.place/">Live application</a> ·
  <a href="https://github.com/abhi1036/nexus-ai">Backend repository</a> ·
  <a href="https://github.com/abhi1036/nexus-ai-frontend">Frontend repository</a>
</p>

> **Deployment status:** Nexus AI is deployed as a full-stack application. The React + Vite frontend is hosted on Cloudflare Pages, and the FastAPI backend is hosted on Oracle Cloud. The production application is available at [www.nexus-ai-nv.run.place](https://www.nexus-ai-nv.run.place/).

## Product overview

Nexus AI is designed as one workspace for multiple AI models, rather than a chat interface tied to a single model. The frontend provides a consistent experience while model selection, provider credentials, inference, and fallback decisions are handled by the backend.

### Welcome workspace

<p align="center">
  <img src="docs/screenshots/01-welcome-dark.svg" alt="Illustrative Nexus AI welcome workspace" width="900"/>
</p>

### Conversation experience

<p align="center">
  <img src="docs/screenshots/02-chat-and-model-details.svg" alt="Illustrative Nexus AI conversation screen" width="900"/>
</p>

### Responsive mobile layout

<p align="center">
  <img src="docs/screenshots/03-mobile-layout.svg" alt="Illustrative Nexus AI mobile workspace" width="360"/>
</p>

> The images above are SVG documentation mockups based on the interface design. They illustrate the layout and are not screenshots of live model responses.

## Features

- **Multi-model chat:** Select an available model or use the backend-provided Auto option.
- **Intelligent model routing:** Delegate task classification and model selection to the backend.
- **Streaming responses:** Receive assistant output progressively through authenticated Server-Sent Events.
- **Account authentication:** Create an account, sign in, and verify an email address.
- **Conversation history:** Create, search, reopen, rename, and delete conversations.
- **Markdown responses:** Render formatted text, lists, headings, links, blockquotes, and code blocks.
- **Code actions:** Copy an entire assistant response or an individual code block.
- **Generation controls:** Stop an in-progress response while retaining partial output in the current view.
- **Keyboard shortcuts:** Quickly create conversations, search history, and send messages.
- **Session restoration:** Restore an existing sign-in after refresh and handle temporary backend unavailability.
- **Live web intelligence:** Automatically search current web/news sources for freshness-sensitive prompts and show source links with publication dates.
- **Responsive dark interface:** Workspace navigation, animated aurora background, and purple visual accents.
- **Media upload entry point:** The Add media control currently displays a coming-soon notice.
- **Context awareness:** Displays the selected model's configured context window and reports the approximate context size used for each response.
- **Usage & limits dashboard:** Shows per-account token consumption, remaining rolling 24-hour allowance, and usage breakdown by model.
- **Admin usage overview:** Displays registered/active users and per-user usage only for backend-allowlisted admin accounts.
- **Long conversation support:** Works with backend sliding-window context selection and rolling summaries of older turns.


## Architecture

The frontend is a client application. It communicates with the Nexus AI FastAPI backend over HTTPS and uses an authenticated Server-Sent Events connection for streamed chat responses.

### System architecture

```mermaid
flowchart LR
  U["User / Browser"] --> FE["React + Vite Frontend"]
  FE <-->|"HTTPS / REST"| API["FastAPI Backend"]
  FE <-->|"Authenticated SSE"| CHAT["Chat stream endpoint"]

  subgraph Frontend["Frontend hosting"]
    FE --> CF["Cloudflare Pages"]
    CF --> DOMAIN["www.nexus-ai-nv.run.place"]
  end

  subgraph Backend["Oracle Cloud backend"]
    API --> AUTH["Authentication"]
    API --> SESS["Session & conversation APIs"]
    API --> CLASS["Task classifier"]
    CLASS --> SELECT["Model selector / router"]
    SELECT --> EXEC["Model executor & fallback"]
    EXEC --> PROVIDER["Provider integration"]
  end

  PROVIDER --> NVIDIA["NVIDIA API"]
  SESS <--> DB[("PostgreSQL")]
```

### Chat request lifecycle

```mermaid
sequenceDiagram
  actor User
  participant UI as React frontend
  participant API as FastAPI backend
  participant Router as Classifier / selector
  participant Exec as Model executor
  participant Provider as Provider adapter
  participant Model as Selected model

  User->>UI: Submit prompt
  UI->>API: Authenticated chat request
  API->>API: Validate user, session and payload
  API->>Router: Classify task and select model
  Router-->>API: Selected model configuration
  API->>Exec: Execute generation
  Exec->>Provider: Send provider request
  Provider->>Model: Inference request
  loop Generated response chunks
    Model-->>Provider: Response chunk
    Provider-->>Exec: Stream chunk
    Exec-->>UI: SSE event
  end
  Exec-->>API: Completion / usage metadata
  API->>API: Persist conversation and metrics
  API-->>UI: Completion event
  UI-->>User: Render final response
```

### Model failure and fallback

```mermaid
flowchart TD
  A["Incoming chat request"] --> B["Classify task"]
  B --> C["Select model from registry"]
  C --> D["Execute through provider adapter"]
  D --> E{"Successful?"}
  E -->|Yes| F["Stream response"]
  E -->|Retryable failure before output| G["Choose eligible fallback"]
  G --> H["Execute fallback model"]
  H --> I{"Fallback succeeds?"}
  I -->|Yes| F
  I -->|No| J["Return structured error"]
  E -->|Failure after partial output| K["Preserve partial output / report stream failure"]
```

For additional detail, see **[Architecture documentation](docs/architecture.md)**.

## Technology stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React 19, Vite | Browser application and UI |
| Language | JavaScript | Client-side application logic |
| Styling | CSS | Responsive dark workspace |
| HTTP client | Axios | Backend API communication |
| Streaming | Server-Sent Events | Progressive chat responses |
| Icons | Lucide React | Interface icons |
| Backend | Python, FastAPI | Authentication, chat APIs, and orchestration |
| Database | PostgreSQL | Persistent application data |
| AI integration | NVIDIA API through provider adapters | Model inference |
| Live web search | Tavily Search API | Current information retrieval and source metadata |
| Transactional email | Brevo API | Account verification messages |
| Frontend hosting | Cloudflare Pages | Production frontend |
| Backend hosting | Oracle Cloud | Production FastAPI service |

## Getting started

### Prerequisites

- Node.js and npm
- A running Nexus AI backend

### 1. Clone the repository

```bash
git clone https://github.com/abhi1036/nexus-ai-frontend.git
cd nexus-ai-frontend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure the backend URL

Copy the example environment file:

**PowerShell**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux**
```bash
cp .env.example .env
```

Set `VITE_API_BASE_URL` in `.env` to the public HTTPS API URL of your running backend. For local development, the example value is:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Only the public backend URL belongs in a `VITE_*` variable. Never place API keys, passwords, database URLs, or other secrets in frontend environment variables because Vite embeds them into the browser build.

### 4. Start the development server

```bash
npm run dev
```

Open the local URL printed by Vite.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run lint` | Run ESLint |
| `npm run build` | Create a production build |
| `npm run preview` | Preview the production build locally |

## Repository structure

```text
.
├── docs/
│   ├── architecture.md
│   └── screenshots/
│       ├── 01-welcome-dark.svg
│       ├── 02-chat-and-model-details.svg
│       └── 03-mobile-layout.svg
├── public/
├── src/
│   ├── api/
│   │   └── client.js
│   ├── assets/
│   ├── App.jsx
│   ├── App.css
│   ├── index.css
│   └── main.jsx
├── Dockerfile
├── nginx.conf
└── package.json
```

## Configuration

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Public base URL of the Nexus AI backend API |

Never commit a real `.env` file, provider credentials, or database passwords.

## Deployment

### Frontend — Cloudflare Pages

The frontend is connected to GitHub and automatically builds from the `main` branch.

| Setting | Value |
| --- | --- |
| Provider | Cloudflare Pages |
| Repository | `abhi1036/nexus-ai-frontend` |
| Production branch | `main` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Canonical application URL | [www.nexus-ai-nv.run.place](https://www.nexus-ai-nv.run.place/) |

### Backend — Oracle Cloud

The production FastAPI backend is hosted on Oracle Cloud. It handles authentication, conversations, model routing, provider calls, and streamed chat responses.

The frontend's `VITE_API_BASE_URL` is configured as a Cloudflare Pages build variable and points to the backend's public HTTPS API endpoint. The backend is configured with the canonical frontend origin for CORS and email verification links.

### Production request flow

1. A user opens the canonical application URL.
2. Cloudflare Pages serves the React frontend.
3. The frontend communicates with the FastAPI service hosted on Oracle Cloud.
4. The backend authenticates the user and reads or writes conversation data in PostgreSQL.
5. Chat requests are classified and routed to an eligible model through the NVIDIA API.
6. Responses are streamed to the browser, and transactional verification messages are sent through Brevo.

## Project status

- [x] React + Vite frontend implemented.
- [x] GitHub-connected Cloudflare Pages deployment.
- [x] Canonical custom domain configured.
- [x] FastAPI backend deployed on Oracle Cloud.
- [x] PostgreSQL integration and database migrations.
- [x] Authentication and email verification flow.
- [x] Conversation persistence and session management.
- [x] Model discovery, intelligent routing, and fallback execution.
- [x] Authenticated streaming chat.
- [x] Per-model context indicators and response context metadata.
- [x] Per-account usage dashboard and backend-enforced token quota.

- [x] Production frontend/backend integration.
- [ ] Media and file uploads (coming soon).

## Security

- Keep provider API keys and database credentials on the backend.
- Do not expose secrets through `VITE_*` variables.
- Use HTTPS for API and streaming traffic.
- Restrict CORS to known production frontend origins.
- Keep access-token handling and session validation in the backend's authentication flow.

## License

See [LICENSE](LICENSE) for the terms governing use of this repository.

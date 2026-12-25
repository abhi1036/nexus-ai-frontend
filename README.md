# Nexus AI — Multi-Model AI Workspace

Nexus AI is a multi-model AI workspace that brings model discovery, intelligent routing and streamed conversations into one interface. The React + Vite frontend connects to a separate FastAPI backend for authentication, conversation management and AI generation.

<p align="center">
  <strong>Think beyond the ordinary.</strong><br/>
  One workspace. Multiple minds.
</p>

<p align="center">
  <a href="https://www.nexus-ai-nv.run.place/">Live application</a> ·
  <a href="https://nexus-ai-enr.pages.dev/">Cloudflare Pages deployment</a> ·
  <a href="docs/architecture.md">Architecture documentation</a>
</p>

> **Deployment status:** The frontend is deployed on Cloudflare Pages. The FastAPI backend is maintained separately and its Oracle Cloud deployment is still pending. The live UI can load while chat, authentication and model operations remain unavailable until the backend is reachable.

## Product overview

Nexus AI is designed as one workspace for multiple AI models, rather than a chat interface tied to a single model. The frontend provides a consistent experience while model selection, provider credentials, inference and fallback decisions are handled by the backend.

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

> The images above are SVG documentation mockups based on the current interface design. They are not screenshots of live model responses or proof of backend availability. Replace or supplement them with current browser captures as the deployed product evolves.

## Features

- **Multi-model chat:** Select an available model or use the backend-provided Auto option.
- **Intelligent model routing:** Delegate task classification and model selection to the backend.
- **Streaming responses:** Receive assistant output progressively through authenticated Server-Sent Events.
- **Account authentication:** Sign in, create an account and verify an email address.
- **Conversation history:** Create, search, reopen, rename and delete conversations.
- **Markdown responses:** Render formatted text, lists, headings, links, blockquotes and code blocks.
- **Code actions:** Copy an entire assistant response or an individual code block.
- **Generation controls:** Stop an in-progress response while retaining partial output in the current view.
- **Keyboard shortcuts:** Quickly create conversations, search history and send messages.
- **Responsive dark interface:** Workspace navigation, animated aurora background and purple visual accents.

## Architecture

The frontend is a client application. It communicates with the Nexus AI FastAPI backend over HTTP and uses an authenticated Server-Sent Events connection for streamed chat responses.

### System architecture

```mermaid
flowchart LR
  U["User / Browser"] --> FE["React + Vite Frontend"]
  FE <-->|"HTTPS / REST"| API["FastAPI Backend"]
  FE <-->|"Authenticated SSE"| CHAT["Chat stream endpoint"]

  subgraph Backend["Backend application"]
    AUTH["Authentication"]
    SESS["Session & conversation APIs"]
    CLASS["Task classifier"]
    SELECT["Model selector / router"]
    EXEC["Model executor & fallback"]
    PROVIDER["Provider integration"]
    AUTH --> SESS
    SESS --> CLASS --> SELECT --> EXEC --> PROVIDER
  end

  API --- AUTH
  CHAT --- SESS
  PROVIDER --> NVIDIA["NVIDIA API"]
  SELECT --> REG["Model registry"]
  SESS <--> DB[("PostgreSQL")]
  FE -. "Frontend: deployed" .-> CF["Cloudflare Pages"]
  API -. "Backend: planned" .-> OCI["Oracle Cloud VM"]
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
| Backend | Python, FastAPI | Authentication, chat APIs and orchestration |
| Database | PostgreSQL | Persistent application data |
| AI integration | NVIDIA API through provider adapter | Model inference |
| Frontend hosting | Cloudflare Pages | Static production frontend |
| Planned backend hosting | Oracle Cloud VM | FastAPI and supporting services |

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

Set `VITE_API_BASE_URL` in `.env` to the base URL of your running backend. For local development, the example value is:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Only the public backend URL belongs in a `VITE_*` variable. Never place API keys, passwords, database URLs or other secrets in frontend environment variables because Vite embeds them into the browser build.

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
├── public/             # Static public assets
├── src/
│   ├── api/
│   │   └── client.js   # Backend HTTP and streaming API client
│   ├── assets/         # Frontend assets
│   ├── App.jsx         # Main application and workspace UI
│   ├── App.css         # Application styles
│   ├── index.css       # Global styles
│   └── main.jsx        # React application entry point
├── Dockerfile
├── nginx.conf
└── package.json
```

## Configuration

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Base URL of the Nexus AI backend |

Never commit a real `.env` file, provider credentials or database passwords.

## Deployment

### Frontend — Cloudflare Pages

The frontend is connected to the GitHub repository and deploys automatically from the `main` branch.

| Setting | Value |
| --- | --- |
| Provider | Cloudflare Pages |
| Repository | `abhi1036/nexus-ai-frontend` |
| Production branch | `main` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Pages URL | [nexus-ai-enr.pages.dev](https://nexus-ai-enr.pages.dev/) |
| Custom domain | [www.nexus-ai-nv.run.place](https://www.nexus-ai-nv.run.place/) |

### Backend — planned

The existing FastAPI backend is intended to run on an Oracle Cloud Always Free eligible Ampere A1 VM, subject to resource availability and free-tier limits. The planned deployment includes Docker Compose, Nginx with HTTPS, PostgreSQL and optional Redis.

After the backend is deployed:

1. Configure `VITE_API_BASE_URL` in Cloudflare Pages to the backend's public HTTPS URL.
2. Configure FastAPI CORS to allow the production frontend origin.
3. Verify authentication and session APIs.
4. Test authenticated SSE streaming, model selection and fallback behavior.
5. Confirm secrets remain server-side.

The backend deployment is not complete yet, so the public frontend should not be described as a fully operational AI service until these checks pass.

## Project status

- [x] React + Vite frontend implemented.
- [x] GitHub-connected Cloudflare Pages deployment.
- [x] Custom frontend domain and SSL enabled.
- [x] Frontend architecture and UI documentation.
- [ ] Oracle Cloud backend deployment.
- [ ] Production API URL and CORS configuration.
- [ ] End-to-end production chat, authentication and streaming verification.

## Security

- Keep provider API keys and database credentials on the backend.
- Do not expose secrets through `VITE_*` variables.
- Use HTTPS for API and streaming traffic.
- Restrict CORS to known production frontend origins.
- Keep access tokens and session handling in the backend's approved authentication flow.

## License

See [LICENSE](LICENSE) for the terms governing use of this repository.

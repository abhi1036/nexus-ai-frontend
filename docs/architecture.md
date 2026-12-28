# Nexus AI architecture

Nexus AI is a deployed multi-model AI workspace. This repository contains the React + Vite client; the FastAPI backend is maintained separately.

**Live application:** https://www.nexus-ai-nv.run.place/  
**Frontend hosting:** Cloudflare Pages  
**Backend hosting:** Oracle Cloud

## 1. System architecture

```mermaid
flowchart LR
  U["User / Browser"] --> DOMAIN["www.nexus-ai-nv.run.place"]
  DOMAIN --> CF["Cloudflare Pages"]
  CF --> FE["React + Vite Frontend"]
  FE <-->|"HTTPS / REST"| API["FastAPI Backend"]
  FE <-->|"Authenticated SSE"| STREAM["Chat stream endpoint"]

  subgraph OCI["Oracle Cloud"]
    API --> AUTH["Authentication"]
    API --> CHAT["Chat API"]
    API --> SESS["Sessions API"]
    API --> MODELS["Model discovery"]
    CHAT --> WEB["Freshness intent detection"]
    WEB --> TAVILY["Tavily Search API"]
    WEB --> ROUTER["Task classifier & model router"]
    CHAT --> CTX["Context manager / token budget"]
    CTX --> SUMMARY["Rolling conversation summary"]
    API --> USAGE["Per-user usage & quota APIs"]
    ROUTER --> EXEC["Executor & fallback"]
    EXEC --> PROVIDER["Provider adapters"]
  end

  PROVIDER --> NVIDIA["NVIDIA API"]
  AUTH <--> DB[("PostgreSQL")]
  SESS <--> DB
  CHAT <--> DB
  AUTH --> BREVO["Brevo transactional email"]
```

## 2. Chat request lifecycle

```mermaid
sequenceDiagram
  actor User
  participant UI as React client
  participant API as FastAPI on Oracle Cloud
  participant Router as Classifier / selector
  participant Exec as Model executor
  participant Provider as Provider adapter
  participant Model as Selected LLM

  User->>UI: Submit prompt
  UI->>API: Authenticated chat request
  API->>API: Validate user, session and payload
  API->>Router: Classify task and select model
  Router-->>API: Selected model configuration
  API->>Exec: Execute generation
  Exec->>Provider: Provider request
  Provider->>Model: Inference request
  loop Generated chunks
    Model-->>Provider: Response chunk
    Provider-->>Exec: Stream chunk
    Exec-->>UI: SSE event
  end
  Exec-->>API: Completion / usage metadata
  API->>API: Persist conversation and metrics
  API-->>UI: Completion event
  UI-->>User: Render final response
```

## 3. Failure and fallback flow

```mermaid
flowchart TD
  A["Incoming chat request"] --> B["Classify task"]
  B --> C["Select model from registry"]
  C --> D["Execute through provider adapter"]
  D --> E{"Successful?"}
  E -->|Yes| F["Stream response to client"]
  E -->|Retryable failure before output| G["Choose eligible fallback"]
  G --> H["Execute fallback model"]
  H --> I{"Fallback succeeds?"}
  I -->|Yes| F
  I -->|No| J["Return structured error"]
  E -->|Failure after partial output| K["Preserve partial output / report stream failure"]
```

Fallback is constrained by execution state: automatically restarting after visible partial output can duplicate content, so post-output failures are handled separately.

## 4. Frontend responsibilities

- Render the chat workspace and responsive navigation.
- Manage sign-in, registration, and email verification flows.
- Discover available models and expose Auto/manual model selection.
- Create, search, reopen, rename, and delete conversation sessions.
- Consume authenticated Server-Sent Events for assistant output.
- Restore the current user's session after a page refresh.
- Render formatted responses and provide copy, stop, and keyboard actions.

## 5. Backend responsibilities

The frontend delegates privileged and persistent operations to the FastAPI service:

- Authentication, access-token validation, and user identity.
- Session and conversation persistence.
- Model discovery, model registry, and routing decisions.
- Freshness-sensitive web search, source validation, and source metadata.
- Provider credentials and model inference.
- Stream lifecycle, error handling, fallback policy, and usage metrics.
- Per-user chat rate limiting.
- Transactional email verification.

Provider API keys, database credentials, and other secrets remain on the backend. Never put secrets in frontend source code or `VITE_*` variables.

## 6. Production deployment

| Component | Platform | Status |
| --- | --- | --- |
| React + Vite frontend | Cloudflare Pages | Deployed |
| Canonical frontend domain | `www.nexus-ai-nv.run.place` | Active |
| FastAPI backend | Oracle Cloud | Deployed |
| Persistent application data | PostgreSQL | Integrated |
| Model inference | NVIDIA API | Integrated |
| Transactional email | Brevo HTTPS API | Integrated |
| Live web search | Tavily Search API | Optional; enable with `TAVILY_API_KEY` |
| Context management | Backend context manager | Per-model limits, sliding window, rolling summaries |
| Usage analytics | PostgreSQL usage events | Per-user and per-model token accounting |
| Token quotas | Backend rolling 24-hour reservations | Configurable per-user budget |


### Request and configuration flow

- The browser loads the frontend from [www.nexus-ai-nv.run.place](https://www.nexus-ai-nv.run.place/).
- The Cloudflare Pages build receives `VITE_API_BASE_URL`, which points to the public HTTPS endpoint of the Oracle Cloud backend.
- The backend's `CORS_ORIGINS` allow-list includes the exact production frontend origin.
- The backend's `FRONTEND_URL` is set to the canonical frontend URL so account-verification links return users to the correct site.
- NVIDIA and Brevo credentials, JWT secrets, and database credentials are configured only in the backend environment.

## 7. Local development

For local frontend development, set the API base URL in `.env`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Start the backend locally, then run:

```bash
npm install
npm run dev
```

For production, use the Oracle Cloud backend endpoint rather than the local development URL.

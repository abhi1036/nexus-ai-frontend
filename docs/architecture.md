# Nexus AI architecture

This repository contains the React + Vite client. The FastAPI backend is maintained separately. The diagrams below describe the application boundaries and request flow; the Oracle backend deployment is planned, not yet live.

## 1. System architecture

```mermaid
flowchart LR
  U["User / Browser"] --> FE["Nexus AI Frontend<br/>React + Vite"]
  FE <-->|"HTTPS / REST"| API["FastAPI Backend"]
  FE <-->|"Authenticated SSE"| STREAM["Chat stream endpoint"]
  subgraph Backend["Backend application"]
    AUTH["Authentication"]
    CHAT["Chat API"]
    SESS["Sessions API"]
    MODELS["Model discovery"]
    ROUTER["Task classifier & model router"]
    EXEC["Executor & fallback"]
    PROVIDER["Provider adapters"]
    AUTH --> CHAT
    CHAT --> ROUTER --> EXEC --> PROVIDER
    SESS --- CHAT
    MODELS --- ROUTER
  end
  API --- AUTH
  STREAM --- CHAT
  PROVIDER --> NVIDIA["NVIDIA API"]
  CHAT <--> DB[("PostgreSQL")]
  AUTH <--> DB
  SESS <--> DB
  ROUTER --> REG["Model registry"]
  FE -. "Frontend hosting: deployed" .-> CF["Cloudflare Pages"]
  API -. "Backend hosting: planned" .-> OCI["Oracle Cloud VM"]
```

## 2. Chat request lifecycle

```mermaid
sequenceDiagram
  actor User
  participant UI as React client
  participant API as FastAPI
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

Fallback is constrained by execution state: automatically restarting after visible partial output can duplicate content, so post-output failures must be handled separately.

## 4. Frontend responsibilities

- Render the chat workspace and responsive navigation.
- Manage sign-in, registration and email verification flows.
- Discover available models and expose Auto/manual model selection.
- Create, search, reopen, rename and delete conversation sessions.
- Consume authenticated Server-Sent Events for assistant output.
- Render formatted responses and provide copy, stop and keyboard actions.

## 5. Backend responsibilities

The frontend delegates privileged and persistent operations to FastAPI:

- Authentication, access-token validation and user identity.
- Session and conversation persistence.
- Model discovery, model registry and routing decisions.
- Provider credentials and model inference.
- Stream lifecycle, error handling, fallback policy and usage metrics.
- Per-user chat rate limiting.

Provider API keys, database credentials and other secrets must remain on the backend. Never put secrets in frontend source code or `VITE_*` variables.

## 6. Deployment boundary

| Component | Platform | Status |
| --- | --- | --- |
| React + Vite frontend | Cloudflare Pages | Deployed |
| Frontend custom domain | Cloudflare Pages custom domain | Active |
| FastAPI backend | Oracle Cloud VM | Planned |
| PostgreSQL | Backend host / managed database | Backend deployment pending |
| NVIDIA inference | NVIDIA API | Backend integration implemented; production connectivity pending |

The frontend requires `VITE_API_BASE_URL` to point to the public HTTPS backend URL at build time. The backend must allow the deployed frontend origin through CORS. Use HTTPS for API and streaming traffic.

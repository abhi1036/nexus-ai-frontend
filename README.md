# Nexus AI — Multi-Model AI Workspace

Nexus AI is a chat workspace that brings multiple language models into one interface. The frontend connects to a separate FastAPI backend for authentication, model discovery, conversation history, and streamed AI responses.

## Features

- **Multi-model chat:** Select an available model or use the Auto option provided by the backend.
- **Streaming responses:** Receive assistant responses progressively through Server-Sent Events.
- **Account authentication:** Sign in, create an account, and verify an email address.
- **Conversation history:** Create, search, reopen, rename, and delete conversations.
- **Markdown responses:** Render formatted text, lists, headings, links, blockquotes, and code blocks.
- **Code actions:** Copy an entire assistant response or an individual code block.
- **Generation controls:** Stop an in-progress response while retaining the partial output in the current view.
- **Keyboard shortcuts:** Quickly create conversations, search history, and send messages.
- **Dark interface:** A responsive workspace with an animated aurora background and purple visual accents.

## Technology Stack

- React
- Vite
- JavaScript
- Axios
- Lucide React
- CSS

## Architecture

The frontend is a client application. It communicates with the Nexus AI FastAPI backend over HTTP and uses an authenticated Server-Sent Events connection for streamed chat responses.

```text
Browser
  |
  v
Nexus AI Frontend (React + Vite)
  |
  | HTTP / Server-Sent Events
  v
Nexus AI Backend (FastAPI)
  |
  +-- Authentication
  +-- Model discovery and routing
  +-- Conversation persistence
  +-- Streaming model responses
```

Provider credentials and other server-side secrets belong in the backend environment. They must never be placed in frontend source code or `VITE_*` variables, because frontend environment variables are included in the browser build.

## Getting Started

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

Do not put API keys, passwords, database URLs, or other secrets in this file.

### 4. Start the development server

```bash
npm run dev
```

Open the local URL printed by Vite in your terminal.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run lint` | Run ESLint |
| `npm run build` | Create a production build |
| `npm run preview` | Preview the production build locally |

## Repository Structure

```text
src/
  api/
    client.js       # Backend HTTP and streaming API client
  assets/           # Frontend assets
  App.jsx           # Main application and workspace UI
  App.css           # Application styles
  index.css         # Global styles
  main.jsx          # React application entry point
public/             # Static public assets
```

## Configuration

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Base URL of the Nexus AI backend |

Only non-secret configuration should use the `VITE_*` prefix. Never commit a real `.env` file or provider credentials.

## Project Status

This repository contains the Nexus AI frontend. The backend is maintained separately.

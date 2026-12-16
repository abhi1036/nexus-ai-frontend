import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  Globe2,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  SquarePen,
  Zap,
} from "lucide-react";
import { checkApiHealth, fetchModels } from "./api/client.js";
import "./App.css";

const autoModel = {
  id: "auto",
  name: "Auto",
  detail: "Intelligent model routing",
  tag: "RECOMMENDED",
};

const starterChats = [
  "Design a scalable API architecture",
  "Explain Linux process management",
  "AWS high availability patterns",
  "Python data structures",
];

const suggestions = [
  { title: "Build something", description: "Design systems & write code", icon: Cpu, prompt: "Help me design a scalable backend architecture." },
  { title: "Explore an idea", description: "Learn, reason & discover", icon: Sparkles, prompt: "Explain a complex topic in a simple way." },
  { title: "Research deeply", description: "Connect facts & insights", icon: Globe2, prompt: "Help me research and compare some options." },
  { title: "Work with files", description: "Summarize & analyze content", icon: FileText, prompt: "Help me summarize and analyze a document." },
];

function App() {
  const ambientRef = useRef(null);
  const [activeModel, setActiveModel] = useState("auto");
  const [modelOpen, setModelOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState([]);
  const [activeChat, setActiveChat] = useState("new");
  const [search, setSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [apiStatus, setApiStatus] = useState("checking");
  const [availableModels, setAvailableModels] = useState([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState("");

  useEffect(() => {
    let isMounted = true;

    checkApiHealth()
      .then(() => {
        if (isMounted) setApiStatus("online");
      })
      .catch(() => {
        if (isMounted) setApiStatus("offline");
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    fetchModels()
      .then((data) => {
        if (!isMounted) return;

        const enabledModels = Array.isArray(data?.models)
          ? data.models.filter((model) => model.enabled)
          : [];

        setAvailableModels(enabledModels);
        setModelsError("");
      })
      .catch(() => {
        if (isMounted) {
          setModelsError("Could not load models. Check the backend connection.");
        }
      })
      .finally(() => {
        if (isMounted) setModelsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const models = useMemo(
    () => [
      autoModel,
      ...availableModels.map((model) => ({
        ...model,
        detail: `${model.provider} · ${(model.capabilities ?? []).slice(0, 2).join(" · ")}`,
        tag: (model.primary_use ?? "available").replaceAll("_", " ").toUpperCase(),
      })),
    ],
    [availableModels],
  );

  const selectedModel = models.find((model) => model.id === activeModel) ?? autoModel;
  const filteredChats = useMemo(
    () => starterChats.filter((chat) => chat.toLowerCase().includes(search.toLowerCase())),
    [search],
  );

  function handleAmbientPointerMove(event) {
    if (!ambientRef.current || event.pointerType === "touch") return;

    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;

    const x = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
    const y = Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height));

    // Move the existing colour fields themselves; do not create a cursor glow.
    const offsetX = (x - 0.5) * 260;
    const offsetY = (y - 0.5) * 200;
    const layer = ambientRef.current;

    layer.style.setProperty("--mouse-x-primary", `${offsetX * 0.72}px`);
    layer.style.setProperty("--mouse-y-primary", `${offsetY * 0.72}px`);
    layer.style.setProperty("--mouse-x-secondary", `${offsetX * -0.95}px`);
    layer.style.setProperty("--mouse-y-secondary", `${offsetY * -0.9}px`);
    layer.style.setProperty("--mouse-x-tertiary", `${offsetX * 0.48}px`);
    layer.style.setProperty("--mouse-y-tertiary", `${offsetY * -0.58}px`);
  }

  function resetAmbientPointer() {
    if (!ambientRef.current) return;
    const layer = ambientRef.current;

    [
      "--mouse-x-primary", "--mouse-y-primary",
      "--mouse-x-secondary", "--mouse-y-secondary",
      "--mouse-x-tertiary", "--mouse-y-tertiary",
    ].forEach((property) => layer.style.setProperty(property, "0px"));
  }

  function startNewChat() {
    setMessages([]);
    setPrompt("");
    setActiveChat("new");
    setModelOpen(false);
  }

  function sendMessage(event) {
    event.preventDefault();
    const value = prompt.trim();
    if (!value) return;

    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", content: value },
    ]);
    setPrompt("");
    setActiveChat(value.length > 30 ? `${value.slice(0, 30)}…` : value);
  }

  return (
    <main className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}>
        <div className="brand-row">
          <div className="brand-mark"><span>N</span><i /></div>
          {sidebarOpen && (
            <div className="brand-copy">
              <span className="brand-name">NEXUS<span>AI</span></span>
              <small>INTELLIGENCE, UNIFIED</small>
            </div>
          )}
          {sidebarOpen && (
            <button className="icon-button sidebar-toggle" onClick={() => setSidebarOpen(false)} aria-label="Collapse sidebar">
              <ChevronLeft size={17} />
            </button>
          )}
        </div>

        {sidebarOpen ? (
          <>
            <button className="new-chat-button" onClick={startNewChat}>
              <SquarePen size={16} /><span>New conversation</span><kbd>⌘ K</kbd>
            </button>

            <div className="sidebar-tools">
              <button className="sidebar-tool" onClick={() => setShowSearch((value) => !value)}>
                <Search size={15} /> Search conversations
              </button>
              {showSearch && (
                <input
                  className="search-input"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search chats..."
                  autoFocus
                />
              )}
            </div>

            <div className="history-heading">
              <span>YOUR WORKSPACE</span>
              <button className="icon-button" aria-label="More options"><MoreHorizontal size={17} /></button>
            </div>
            <div className="history-list">
              <div className="history-label">RECENT</div>
              {filteredChats.map((chat, index) => (
                <button
                  key={chat}
                  className={`history-item ${activeChat === chat ? "history-active" : ""}`}
                  onClick={() => { setActiveChat(chat); setMessages([]); }}
                >
                  <MessageSquare size={15} />
                  <span>{chat}</span>
                  {index === 0 && <span className="history-dot" />}
                </button>
              ))}
              {filteredChats.length === 0 && <p className="empty-search">No matching conversations</p>}
            </div>

            <div className="sidebar-bottom">
              <div className="workspace-card">
                <div className="workspace-card-top">
                  <span>BACKEND CONNECTION</span>
                  <span className={`preview-indicator api-status-${apiStatus}`}>
                    <i />
                    {apiStatus === "online" ? "API ONLINE" : apiStatus === "offline" ? "OFFLINE" : "CHECKING"}
                  </span>
                </div>
                <div className="workspace-card-title">
                  <Activity size={15} />
                  {apiStatus === "online" ? "FastAPI is connected" : apiStatus === "offline" ? "Backend unreachable" : "Checking backend..."}
                </div>
                <div className="workspace-card-caption">
                  {apiStatus === "online"
                    ? modelsLoading
                      ? "Connected. Loading available models..."
                      : `Connected · ${availableModels.length} models available.`
                    : apiStatus === "offline"
                      ? "Check the API terminal and CORS settings."
                      : "Checking the local API..."}
                </div>
              </div>
              <button className="profile-row">
                <div className="avatar">N</div>
                <div className="profile-copy"><strong>Your workspace</strong><span>Personal edition</span></div>
                <MoreHorizontal size={17} className="profile-more" />
              </button>
            </div>
          </>
        ) : (
          <button className="icon-button expand-sidebar" onClick={() => setSidebarOpen(true)} aria-label="Expand sidebar">
            <ChevronRight size={18} />
          </button>
        )}
      </aside>

      <section
        className="main-panel"
        onMouseMove={handleAmbientPointerMove}
        onMouseLeave={resetAmbientPointer}
      >
        <div className="ambient-backdrop" aria-hidden="true" ref={ambientRef}>
          <span className="ambient-glow ambient-glow-primary" />
          <span className="ambient-glow ambient-glow-secondary" />
          <span className="ambient-glow ambient-glow-tertiary" />
          <span className="ambient-particle particle-one" />
          <span className="ambient-particle particle-two" />
          <span className="ambient-particle particle-three" />
          <span className="ambient-particle particle-four" />
          <span className="ambient-particle particle-five" />
          <span className="ambient-particle particle-six" />
          <span className="ambient-particle particle-seven" />
          <span className="ambient-particle particle-eight" />
        </div>
        <header className="topbar">
          <div className="topbar-left">
            {!sidebarOpen && (
              <button className="icon-button" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar">
                <Menu size={18} />
              </button>
            )}
            <div className="breadcrumb"><span>Workspace</span><ChevronRight size={13} /><strong>{activeChat === "new" ? "New conversation" : activeChat}</strong></div>
          </div>
          <div className="topbar-right">
            <div className="secure-label"><ShieldCheck size={14} /><span>PRIVATE WORKSPACE</span></div>
            <button className="icon-button settings-button" aria-label="Settings"><Settings2 size={17} /></button>
          </div>
        </header>

        <div className="content-area">
          {messages.length === 0 ? (
            <div className="welcome-screen">
              <div className="welcome-orb" aria-hidden="true">
                <div className="orb-ring orb-ring-one" />
                <div className="orb-ring orb-ring-two" />
                <div className="orb-core"><Sparkles size={25} strokeWidth={1.5} /></div>
                <span className="orb-particle particle-one" />
                <span className="orb-particle particle-two" />
                <span className="orb-particle particle-three" />
              </div>

              <div className="eyebrow"><span /> YOUR INTELLIGENCE, AMPLIFIED</div>
              <h1>Think beyond<br /><span>the ordinary.</span></h1>
              <p className="welcome-description">One workspace. Multiple minds.<br />What would you like to explore today?</p>

              <div className="suggestion-grid">
                {suggestions.map(({ title, description, icon: Icon, prompt: suggestionPrompt }) => (
                  <button className="suggestion-card" key={title} onClick={() => setPrompt(suggestionPrompt)}>
                    <span className="suggestion-icon"><Icon size={17} /></span>
                    <span className="suggestion-text"><strong>{title}</strong><small>{description}</small></span>
                    <ArrowUp size={15} className="suggestion-arrow" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="conversation-view">
              <div className="conversation-date">LOCAL PREVIEW · NOT CONNECTED TO AI YET</div>
              {messages.map((message) => (
                <div className={`message-row ${message.role}`} key={message.id}>
                  <div className="message-bubble">{message.content}</div>
                </div>
              ))}
              <div className="mock-response-note"><Sparkles size={14} /> Your message is displayed locally. API streaming will be connected in the next milestone.</div>
            </div>
          )}
        </div>

        <footer className="composer-area">
          <form className="composer" onSubmit={sendMessage}>
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  sendMessage(event);
                }
              }}
              placeholder="Message Nexus AI..."
              rows={1}
              aria-label="Message Nexus AI"
            />
            <div className="composer-toolbar">
              <div className="composer-actions">
                <button type="button" className="composer-icon" aria-label="Attach file"><Paperclip size={17} /></button>
                <div className="model-picker-wrap">
                  <button
                    type="button"
                    className={`model-picker ${modelOpen ? "model-picker-open" : ""}`}
                    onClick={() => setModelOpen((value) => !value)}
                    aria-expanded={modelOpen}
                  >
                    <span className="model-indicator" /><span>{selectedModel.name}</span><ChevronDown size={14} />
                  </button>
                  {modelOpen && (
                    <div className="model-menu">
                      <div className="model-menu-heading">CHOOSE YOUR MODEL</div>
                      {modelsLoading && (
                        <div className="model-menu-message">Loading available models...</div>
                      )}
                      {modelsError && (
                        <div className="model-menu-message model-menu-error">{modelsError}</div>
                      )}
                      {models.map((model) => (
                        <button
                          type="button"
                          key={model.id}
                          className={`model-option ${activeModel === model.id ? "model-option-active" : ""}`}
                          onClick={() => { setActiveModel(model.id); setModelOpen(false); }}
                        >
                          <span className="model-option-icon"><Zap size={15} /></span>
                          <span className="model-option-copy"><strong>{model.name}</strong><small>{model.detail}</small></span>
                          <span className="model-tag">{model.tag}</span>
                          {activeModel === model.id && <Check size={14} className="model-check" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="composer-right">
                <span className="composer-hint">ENTER TO SEND</span>
                <button type="submit" className="send-button" disabled={!prompt.trim()} aria-label="Send message">
                  <ArrowUp size={18} />
                </button>
              </div>
            </div>
          </form>
          <div className="disclaimer">Nexus AI is in development. Messages are local-only in this preview. <span>·</span> Multiple models, one workspace</div>
        </footer>
      </section>
    </main>
  );
}

export default App;

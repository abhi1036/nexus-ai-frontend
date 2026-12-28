import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  RefreshCw,
  ArrowUp,
  Check,
  Copy,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  Globe2,
  KeyRound,
  Mail,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Square,
  Paperclip,
  PanelLeft,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  SquarePen,
  Trash2,
  Zap,
} from "lucide-react";
import {
  checkApiHealth,
  clearAccessToken,
  createSession,
  deleteSession,
  fetchModels,
  fetchSession,
  fetchSessions,
  fetchMyUsage,
  fetchAdminUsage,
  getCurrentUser,
  hasAccessToken,
  login as loginUser,
  logout as logoutUser,
  register as registerUser,
  resendVerification,
  streamChat,
  updateSession,
  verifyEmail,
} from "./api/client.js";
import "./App.css";

const autoModel = {
  id: "auto",
  name: "Auto",
  detail: "Intelligent model routing",
  tag: "RECOMMENDED",
};

function formatContextWindow(tokens) {
  const value = Number(tokens || 0);
  if (!value) return "";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M context`;
  return `${Math.round(value / 1024)}K context`;
}

const suggestions = [
  { title: "Build something", description: "Design systems & write code", icon: Cpu, prompt: "Help me design a scalable backend architecture." },
  { title: "Explore an idea", description: "Learn, reason & discover", icon: Sparkles, prompt: "Explain a complex topic in a simple way." },
  { title: "Research deeply", description: "Connect facts & insights", icon: Globe2, prompt: "Help me research and compare some options." },
  { title: "Work with files", description: "Summarize & analyze content", icon: FileText, prompt: "Help me summarize and analyze a document." },
];

function renderInlineMarkdown(text, keyPrefix) {
  const tokenPattern = /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*.+?\*\*|__.+?__|`[^`]+`|\*[^*]+\*|_[^_]+_)/g;
  const parts = String(text).split(tokenPattern);

  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);

    if (linkMatch) {
      try {
        const url = new URL(linkMatch[2]);
        if (url.protocol === "http:" || url.protocol === "https:") {
          return (
            <a key={key} href={url.href} target="_blank" rel="noopener noreferrer">
              {linkMatch[1]}
            </a>
          );
        }
      } catch {
        // Render invalid links as plain text.
      }
    }

    if ((part.startsWith("**") && part.endsWith("**")) ||
        (part.startsWith("__") && part.endsWith("__"))) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }

    if (part.startsWith("`") && part.endsWith("`")) {
      return <code className="markdown-inline-code" key={key}>{part.slice(1, -1)}</code>;
    }

    if ((part.startsWith("*") && part.endsWith("*")) ||
        (part.startsWith("_") && part.endsWith("_"))) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }

    return part;
  });
}

function MarkdownContent({ content, messageId, onCopyCode, copiedItemId }) {
  const lines = String(content ?? "").replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let index = 0;

  const isBlockStart = (line) => (
    /^\s*`{3}/.test(line) ||
    /^\s{0,3}#{1,6}\s+/.test(line) ||
    /^\s{0,3}[-*+]\s+/.test(line) ||
    /^\s{0,3}\d+[.)]\s+/.test(line) ||
    /^\s{0,3}>\s?/.test(line) ||
    /^\s{0,3}(---+|___+|\*\*\*+)\s*$/.test(line)
  );

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fenceMatch = line.match(/^\s*```([\w+-]*)\s*$/);
    if (fenceMatch) {
      const language = fenceMatch[1];
      index += 1;
      const codeLines = [];

      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) {
        codeLines.push(lines[index]);
        index += 1;
      }

      if (index < lines.length) index += 1;

      const codeBlockId = `${messageId}-code-${blocks.length}`;
      blocks.push(
        <div className="markdown-code-wrapper" key={`block-${blocks.length}`}>
          <pre className="markdown-code-block">
            {language && <span className="markdown-code-language">{language}</span>}
            <button
              type="button"
              className="code-copy-button"
              onClick={() => onCopyCode(codeLines.join("\n"), codeBlockId)}
              aria-label="Copy code block"
              title="Copy code"
            >
              {copiedItemId === codeBlockId ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedItemId === codeBlockId ? "Copied" : "Copy"}</span>
            </button>
            <code>{codeLines.join("\n")}</code>
          </pre>
        </div>,
      );
      continue;
    }

    const headingMatch = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (headingMatch) {
      const Heading = `h${Math.min(headingMatch[1].length + 1, 6)}`;
      blocks.push(
        <Heading className="markdown-heading" key={`block-${blocks.length}`}>
          {renderInlineMarkdown(headingMatch[2], `heading-${blocks.length}`)}
        </Heading>,
      );
      index += 1;
      continue;
    }

    if (/^\s{0,3}(---+|___+|\*\*\*+)\s*$/.test(line)) {
      blocks.push(<hr className="markdown-divider" key={`block-${blocks.length}`} />);
      index += 1;
      continue;
    }

    if (/^\s{0,3}>\s?/.test(line)) {
      const quoteLines = [];
      while (index < lines.length && /^\s{0,3}>\s?/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^\s{0,3}>\s?/, ""));
        index += 1;
      }
      blocks.push(
        <blockquote className="markdown-quote" key={`block-${blocks.length}`}>
          {quoteLines.map((quoteLine, quoteIndex) => (
            <p key={`quote-${quoteIndex}`}>
              {renderInlineMarkdown(quoteLine, `quote-${blocks.length}-${quoteIndex}`)}
            </p>
          ))}
        </blockquote>,
      );
      continue;
    }

    const unordered = line.match(/^\s{0,3}[-*+]\s+(.+)$/);
    const ordered = line.match(/^\s{0,3}\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      const isOrdered = Boolean(ordered);
      const items = [];

      while (index < lines.length) {
        const itemMatch = lines[index].match(
          isOrdered
            ? /^\s{0,3}\d+[.)]\s+(.+)$/
            : /^\s{0,3}[-*+]\s+(.+)$/,
        );
        if (!itemMatch) break;

        items.push(itemMatch[1]);
        index += 1;
      }

      const List = isOrdered ? "ol" : "ul";
      blocks.push(
        <List className="markdown-list" key={`block-${blocks.length}`}>
          {items.map((item, itemIndex) => (
            <li key={`item-${itemIndex}`}>
              {renderInlineMarkdown(item, `list-${blocks.length}-${itemIndex}`)}
            </li>
          ))}
        </List>,
      );
      continue;
    }

    const paragraphLines = [];
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
      paragraphLines.push(lines[index].trim());
      index += 1;
    }

    if (paragraphLines.length === 0) {
      paragraphLines.push(lines[index]);
      index += 1;
    }

    blocks.push(
      <p className="markdown-paragraph" key={`block-${blocks.length}`}>
        {renderInlineMarkdown(paragraphLines.join(" "), `paragraph-${blocks.length}`)}
      </p>,
    );
  }

  return <div className="markdown-content">{blocks}</div>;
}

function displayStoredContent(value) {
  if (typeof value !== "string") {
    return value == null ? "" : JSON.stringify(value, null, 2);
  }

  const trimmed = value.trim();
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      return typeof parsed === "string" ? parsed : JSON.stringify(parsed, null, 2);
    } catch {
      return value;
    }
  }

  return value;
}

function App() {
  const ambientRef = useRef(null);
  const verificationStartedRef = useRef(false);
  const messagesEndRef = useRef(null);
  const contentAreaRef = useRef(null);
  const shouldAutoScrollRef = useRef(true);
  const activeChatControllerRef = useRef(null);
  const [activeModel, setActiveModel] = useState("auto");
  const [modelOpen, setModelOpen] = useState(false);
  const [mediaNoticeOpen, setMediaNoticeOpen] = useState(false);
  const [usageOpen, setUsageOpen] = useState(false);
  const [usageData, setUsageData] = useState(null);
  const [adminUsageData, setAdminUsageData] = useState(null);
  const [usageBusy, setUsageBusy] = useState(false);
  const [usageError, setUsageError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [activeChat, setActiveChat] = useState("new");
  const [sessionActionId, setSessionActionId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [renameError, setRenameError] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState("");
  const [copiedItemId, setCopiedItemId] = useState("");
  const [search, setSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [apiStatus, setApiStatus] = useState("checking");
  const [availableModels, setAvailableModels] = useState([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState("");
  const [isVerificationRoute] = useState(
    () => window.location.pathname === "/verify-email",
  );
  const [authOpen, setAuthOpen] = useState(
    () => window.location.pathname === "/verify-email",
  );
  const [authMode, setAuthMode] = useState(() => {
    if (window.location.pathname !== "/verify-email") return "login";
    return new URL(window.location.href).searchParams.has("token")
      ? "verifying"
      : "verify";
  });
  const [authEmail, setAuthEmail] = useState(
    () => sessionStorage.getItem("nexus_pending_verification_email") || "",
  );
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState(() => (
    window.location.pathname === "/verify-email" &&
    !new URL(window.location.href).searchParams.has("token")
      ? "This verification link is missing its token. Request a new verification email."
      : ""
  ));
  const [authNotice, setAuthNotice] = useState("");
  const [resendBusy, setResendBusy] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [sessionRestoreStatus, setSessionRestoreStatus] = useState(
    () => hasAccessToken() ? "restoring" : "ready",
  );

  useEffect(() => {
    if (!isVerificationRoute || verificationStartedRef.current) return undefined;

    const verificationUrl = new URL(window.location.href);
    const verificationToken = verificationUrl.searchParams.get("token");

    // A missing token is already reflected in the initial verification screen state.
    if (!verificationToken) return undefined;

    // Prevent duplicate one-time token requests when React Strict Mode replays effects.
    verificationStartedRef.current = true;

    // Remove the one-time token from the visible address bar and browser history.
    window.history.replaceState({}, document.title, "/verify-email");

    verifyEmail(verificationToken)
      .then((result) => {
        sessionStorage.removeItem("nexus_pending_verification_email");
        setAuthMode("verified");
        setAuthNotice(
          result?.message || "Your email has been verified. You can now sign in.",
        );
      })
      .catch((error) => {
        const detail = error?.response?.data?.detail;
        const message = Array.isArray(detail)
          ? detail.map((item) => item.msg).filter(Boolean).join(" ")
          : typeof detail === "string"
            ? detail
            : "This verification link is invalid or expired. Request a new verification email.";
        setAuthMode("verify");
        setAuthError(message);
      });

    return undefined;
  }, [isVerificationRoute]);

  useEffect(() => {
    if (!hasAccessToken()) return undefined;

    let isMounted = true;
    let retryTimer;

    async function restoreSession() {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const user = await getCurrentUser();
          if (isMounted) {
            setCurrentUser(user);
            setSessionRestoreStatus("ready");
          }
          return;
        } catch (error) {
          // Only an explicit unauthorized response proves that the token is invalid.
          // Network errors and server errors must not sign the user out.
          if (error?.response?.status === 401) {
            clearAccessToken();
            if (isMounted) {
              setCurrentUser(null);
              setSessionRestoreStatus("ready");
            }
            return;
          }

          if (attempt === 0) {
            await new Promise((resolve) => {
              retryTimer = window.setTimeout(resolve, 1500);
            });
            continue;
          }

          if (isMounted) {
            setSessionRestoreStatus("unavailable");
          }
        }
      }
    }

    restoreSession();

    return () => {
      isMounted = false;
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, []);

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
        detail: [
          model.provider,
          ...(model.capabilities ?? []).slice(0, 2),
          formatContextWindow(model.context_window_tokens),
        ].filter(Boolean).join(" · "),
        tag: (model.primary_use ?? "available").replaceAll("_", " ").toUpperCase(),
      })),
    ],
    [availableModels],
  );

  const selectedModel = models.find((model) => model.id === activeModel) ?? autoModel;
  const filteredChats = useMemo(
    () => sessions.filter((session) =>
      session.title.toLowerCase().includes(search.toLowerCase()),
    ),
    [sessions, search],
  );

  useEffect(() => {
    if (!currentUser) return undefined;

    let isMounted = true;
    const timer = window.setTimeout(() => {
      setSessionsLoading(true);
      fetchSessions(search.trim() ? { search: search.trim() } : {})
        .then((data) => {
          if (isMounted) setSessions(Array.isArray(data) ? data : []);
        })
        .catch(() => {
          if (isMounted) {
            setChatError("Could not load your conversations. Please refresh the page.");
          }
        })
        .finally(() => {
          if (isMounted) setSessionsLoading(false);
        });
    }, search.trim() ? 250 : 0);

    return () => {
      isMounted = false;
      window.clearTimeout(timer);
    };
  }, [currentUser, search]);

  useEffect(() => {
    const scrollContainer = contentAreaRef.current;
    if (!scrollContainer || !shouldAutoScrollRef.current) return;

    // Follow streamed output only while the reader is already at the bottom.
    // If they scroll upward, preserve their reading position until they return.
    scrollContainer.scrollTop = scrollContainer.scrollHeight;
  }, [messages]);

  useEffect(() => () => {
    activeChatControllerRef.current?.abort();
  }, []);

  const startNewChat = useCallback(() => {
    if (chatBusy) return;
    setMessages([]);
    setPrompt("");
    setActiveSessionId(null);
    setActiveChat("new");
    setChatError("");
    setModelOpen(false);
  }, [chatBusy]);

  useEffect(() => {
    function handleKeyboardShortcuts(event) {
      const modifierPressed = event.ctrlKey || event.metaKey;
      if (!modifierPressed || authOpen) return;

      if (event.key.toLowerCase() === "k" && !event.shiftKey) {
        event.preventDefault();
        startNewChat();
        return;
      }

      if (event.key.toLowerCase() === "s" && event.shiftKey) {
        event.preventDefault();
        setSidebarOpen((open) => !open);
        return;
      }

      if (event.key.toLowerCase() === "f" && event.altKey) {
        event.preventDefault();
        setSidebarOpen(true);
        setShowSearch(true);
        window.requestAnimationFrame(() => {
          document.getElementById("conversation-search")?.focus();
        });
        return;
      }

      if (event.key === "Enter" && prompt.trim() && !chatBusy) {
        event.preventDefault();
        document.querySelector(".composer")?.requestSubmit();
      }
    }

    window.addEventListener("keydown", handleKeyboardShortcuts);
    return () => window.removeEventListener("keydown", handleKeyboardShortcuts);
  }, [authOpen, prompt, chatBusy, startNewChat]);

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

  async function openSession(session) {
    if (chatBusy || sessionActionId) return;

    setSessionActionId(session.id);
    setChatError("");

    try {
      const detail = await fetchSession(session.id);
      setActiveSessionId(detail.id);
      setActiveChat(detail.title);
      setPrompt("");
      setMessages((detail.messages ?? []).map((message) => ({
        id: message.id,
        role: message.role,
        content: displayStoredContent(message.content),
        model_name: message.model_name,
        prompt_tokens: message.prompt_tokens,
        completion_tokens: message.completion_tokens,
        total_time: message.total_time,
        created_at: message.created_at,
      })));
      setModelOpen(false);
    } catch (error) {
      setChatError(getAuthError(
        error,
        "Could not open this conversation. Please try again.",
      ));
    } finally {
      setSessionActionId(null);
    }
  }

  function removeSession(event, session) {
    event.stopPropagation();
    if (chatBusy || sessionActionId) return;
    setDeleteTarget(session);
  }

  async function confirmDeleteSession() {
    if (!deleteTarget || chatBusy || sessionActionId) return;

    const session = deleteTarget;
    setSessionActionId(session.id);
    setChatError("");

    try {
      await deleteSession(session.id);
      setSessions((current) => current.filter((item) => item.id !== session.id));
      if (activeSessionId === session.id) {
        setMessages([]);
        setActiveSessionId(null);
        setActiveChat("new");
      }
      setDeleteTarget(null);
    } catch (error) {
      setChatError(getAuthError(error, "Could not delete this conversation."));
      setDeleteTarget(null);
    } finally {
      setSessionActionId(null);
    }
  }

  function renameSession(event, session) {
    event.stopPropagation();
    if (chatBusy || sessionActionId) return;

    setRenameTarget(session);
    setRenameTitle(session.title);
    setRenameError("");
  }

  async function confirmRenameSession(event) {
    event.preventDefault();
    if (!renameTarget || chatBusy || sessionActionId) return;

    const session = renameTarget;
    const title = renameTitle.trim().slice(0, 255);
    if (!title) {
      setRenameError("A conversation name is required.");
      return;
    }
    if (title === session.title) {
      setRenameTarget(null);
      return;
    }

    setSessionActionId(session.id);
    setRenameError("");

    try {
      const updated = await updateSession(session.id, { title });
      setSessions((current) => current.map((item) =>
        item.id === session.id ? { ...item, ...updated } : item,
      ));
      if (activeSessionId === session.id) {
        setActiveChat(updated.title);
      }
      setRenameTarget(null);
    } catch (error) {
      setRenameError(getAuthError(error, "Could not rename this conversation."));
    } finally {
      setSessionActionId(null);
    }
  }

  async function copyToClipboard(text, itemId) {
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      setCopiedItemId(itemId);
    } catch {
      setChatError("Clipboard access was blocked by the browser. Check site permissions and try again.");
    }
  }

  function stopGeneration() {
    activeChatControllerRef.current?.abort();
  }

  function openAuth(mode = "login") {
    setAuthMode(currentUser ? "account" : mode);
    setAuthError("");
    setAuthNotice("");
    setAuthOpen(true);
  }

  async function handleProfileClick() {
    if (sessionRestoreStatus === "unavailable" && hasAccessToken()) {
      setSessionRestoreStatus("restoring");

      try {
        const user = await getCurrentUser();
        setCurrentUser(user);
        setSessionRestoreStatus("ready");
      } catch (error) {
        if (error?.response?.status === 401) {
          clearAccessToken();
          setSessionRestoreStatus("ready");
        } else {
          setSessionRestoreStatus("unavailable");
        }
        setCurrentUser(null);
      }
      return;
    }

    openAuth();
  }

  function returnToSignIn() {
    if (window.location.pathname === "/verify-email") {
      window.history.replaceState({}, document.title, "/");
    }
    setAuthMode("login");
    setAuthError("");
    setAuthNotice("");
  }

  async function openUsageDashboard() {
    if (!currentUser) {
      openAuth("login");
      return;
    }

    setUsageOpen(true);
    setUsageBusy(true);
    setUsageError("");

    try {
      const data = await fetchMyUsage();
      setUsageData(data);
      setAdminUsageData(null);

      try {
        const adminData = await fetchAdminUsage();
        setAdminUsageData(adminData);
      } catch (error) {
        // Platform-wide data is intentionally hidden unless this email is
        // explicitly configured in the backend ADMIN_EMAILS allow-list.
        if (error?.response?.status !== 403) {
          console.warn("Admin usage summary could not be loaded.", error);
        }
      }
    } catch (error) {
      setUsageError(
        error?.response?.data?.detail ||
          "Usage information could not be loaded. Please try again.",
      );
    } finally {
      setUsageBusy(false);
    }
  }

  async function refreshUsageDashboard() {
    setUsageBusy(true);
    setUsageError("");
    try {
      const data = await fetchMyUsage();
      setUsageData(data);
      if (adminUsageData) {
        const adminData = await fetchAdminUsage();
        setAdminUsageData(adminData);
      }
    } catch (error) {
      if (error?.response?.status === 403 && adminUsageData) {
        setAdminUsageData(null);
      } else {
        setUsageError(
          error?.response?.data?.detail ||
            "Usage information could not be refreshed.",
        );
      }
    } finally {
      setUsageBusy(false);
    }
  }

  function getAuthError(error, fallback) {
    const detail = error?.response?.data?.detail;
    if (Array.isArray(detail)) {
      return detail.map((item) => item.msg).filter(Boolean).join(" ");
    }
    if (typeof detail === "string") return detail;
    return error?.response?.data?.message || error?.message || fallback;
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    setAuthNotice("");

    try {
      if (authMode === "register") {
        const result = await registerUser(authEmail.trim(), authPassword);
        sessionStorage.setItem("nexus_pending_verification_email", authEmail.trim());
        setAuthPassword("");
        setAuthMode("verify");
        setAuthNotice(
          result?.message ||
            `A verification email has been requested for ${authEmail.trim()}.`,
        );
        return;
      }

      await loginUser(authEmail.trim(), authPassword);
      const user = await getCurrentUser();
      setCurrentUser(user);
      sessionStorage.removeItem("nexus_pending_verification_email");
      setAuthPassword("");
      setAuthOpen(false);
      setAuthMode("login");
    } catch (error) {
      const message = getAuthError(
        error,
        authMode === "register"
          ? "Registration could not be completed. Please try again."
          : "Sign in failed. Check your credentials and email verification.",
      );

      if (
        authMode === "register" &&
        /account was created|verification email could not be sent/i.test(message)
      ) {
        sessionStorage.setItem("nexus_pending_verification_email", authEmail.trim());
        setAuthMode("verify");
        setAuthNotice(message);
        setAuthError("");
      } else if (
        authMode === "login" &&
        /verify your email|email.*not verified|not verified/i.test(message)
      ) {
        sessionStorage.setItem("nexus_pending_verification_email", authEmail.trim());
        setAuthMode("verify");
        setAuthNotice("Your account exists but its email is not verified. Request a fresh verification link.");
        setAuthError("");
      } else {
        setAuthError(message);
      }
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleResendVerification() {
    setResendBusy(true);
    setAuthError("");
    setAuthNotice("");

    try {
      const result = await resendVerification(authEmail.trim());
      setAuthNotice(result?.message || "A new verification email has been requested.");
    } catch (error) {
      setAuthError(getAuthError(error, "Could not resend the verification email."));
    } finally {
      setResendBusy(false);
    }
  }

  async function handleLogout() {
    setAuthBusy(true);
    try {
      await logoutUser();
    } catch {
      // The local access token is cleared by the API client even when logout fails.
    } finally {
      clearAccessToken();
      setCurrentUser(null);
      setSessions([]);
      setSessionsLoading(false);
      setMessages([]);
      setActiveSessionId(null);
      setActiveChat("new");
      setAuthBusy(false);
      setAuthOpen(false);
      setAuthMode("login");
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    const value = prompt.trim();
    if (!value || chatBusy) return;

    if (!currentUser) {
      setAuthMode("login");
      setAuthError("Sign in to start a conversation with Nexus AI.");
      setAuthOpen(true);
      return;
    }

    const userMessageId = crypto.randomUUID();
    const assistantMessageId = crypto.randomUUID();
    const title = value.length > 52 ? `${value.slice(0, 52).trim()}…` : value;
    const controller = new AbortController();

    activeChatControllerRef.current = controller;
    setModelOpen(false);
    setChatBusy(true);
    setChatError("");
    setCopiedItemId("");
    setPrompt("");
    setMessages((current) => [
      ...current,
      {
        id: userMessageId,
        role: "user",
        content: value,
        created_at: new Date().toISOString(),
      },
      {
        id: assistantMessageId,
        role: "assistant",
        content: "",
        streaming: true,
      },
    ]);

    let sessionId = activeSessionId;
    let requestTimedOut = false;
    // Keep a consistent request guard for every selected model and its
    // configured fallback chain.
    const requestTimeoutMs = 150_000;
    const requestTimeoutId = window.setTimeout(() => {
      requestTimedOut = true;
      controller.abort();
    }, requestTimeoutMs);

    try {
      if (!sessionId) {
        const created = await createSession(title);
        sessionId = created.id;
        setActiveSessionId(created.id);
        setActiveChat(created.title);
        setSessions((current) => [
          created,
          ...current.filter((session) => session.id !== created.id),
        ]);
      }

      if (controller.signal.aborted) {
        throw new DOMException("Generation stopped by user.", "AbortError");
      }

      const payload = {
        messages: [{ role: "user", content: value }],
        session_id: sessionId,
        model: activeModel === "auto" ? null : activeModel,
        temperature: 0.6,
        max_tokens: 2048,
        enable_thinking: false,
      };

      const result = await streamChat(payload, {
        signal: controller.signal,
        onContent: (chunk) => {
          setMessages((current) => current.map((message) =>
            message.id === assistantMessageId
              ? { ...message, content: message.content + chunk }
              : message,
          ));
        },
        onMetrics: (metrics) => {
          setMessages((current) => current.map((message) =>
            message.id === assistantMessageId
              ? {
                  ...message,
                  model_id: metrics.model_id,
                  model_name: metrics.model_name,
                  prompt_tokens: metrics.prompt_tokens,
                  completion_tokens: metrics.completion_tokens,
                  first_token_latency: metrics.first_token_latency,
                  total_time: metrics.total_time,
                }
              : message,
          ));
        },
        onEvent: (event) => {
          if (event?.type === "fallback") {
            setMessages((current) => current.map((message) =>
              message.id === assistantMessageId
                ? { ...message, fallbackNotice: event.message }
                : message,
            ));
            return;
          }

          if (event?.type === "context") {
            setMessages((current) => current.map((message) =>
              message.id === assistantMessageId
                ? {
                    ...message,
                    contextInfo: {
                      estimatedInputTokens: event.estimated_input_tokens,
                      contextWindowTokens: event.context_window_tokens,
                      summaryUsed: Boolean(event.summary_used),
                    },
                  }
                : message,
            ));
            return;
          }

          if (event?.type === "web_search") {
            setMessages((current) => current.map((message) =>
              message.id === assistantMessageId
                ? {
                    ...message,
                    webSearch: {
                      status: event.status,
                      query: event.query,
                      searchedAt: event.searched_at,
                      sources: Array.isArray(event.sources) ? event.sources : [],
                    },
                  }
                : message,
            ));
          }
        },
      });

      setMessages((current) => current.map((message) =>
        message.id === assistantMessageId
          ? { ...message, streaming: false, ...(result.metrics ?? {}) }
          : message,
      ));
    } catch (error) {
      if (error?.name === "AbortError" && !requestTimedOut) {
        setMessages((current) => current.map((item) => {
          if (item.id !== assistantMessageId) return item;

          return {
            ...item,
            streaming: false,
            stopped: true,
            content: item.content
              ? `${item.content}\n\nGeneration stopped.`
              : "Generation stopped.",
          };
        }));
      } else {
        const message = requestTimedOut
          ? "This model request timed out. Please retry or choose another model."
          : getAuthError(
              error,
              "Nexus AI could not complete this response. Please try again.",
            );

        setMessages((current) => current.map((item) => {
          if (item.id !== assistantMessageId) return item;

          return {
            ...item,
            streaming: false,
            isError: true,
            content: item.content
              ? `${item.content}\n\nResponse interrupted: ${message}`
              : message,
          };
        }));

        if (error?.status === 401) {
          clearAccessToken();
          setCurrentUser(null);
          setSessions([]);
          setAuthMode("login");
          setAuthError("Your session expired. Please sign in again.");
          setAuthOpen(true);
        }
      }
    } finally {
      window.clearTimeout(requestTimeoutId);
      if (activeChatControllerRef.current === controller) {
        activeChatControllerRef.current = null;
      }
      setChatBusy(false);
      fetchSessions()
        .then((data) => setSessions(Array.isArray(data) ? data : []))
        .catch(() => {});
      if (usageOpen && currentUser) {
        fetchMyUsage().then(setUsageData).catch(() => {});
      }
    }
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
            <button className="icon-button sidebar-toggle" onClick={() => setSidebarOpen(false)} aria-label="Collapse sidebar" title="Collapse sidebar (Ctrl+Shift+S)">
              <ChevronLeft size={17} />
            </button>
          )}
        </div>

        {sidebarOpen ? (
          <>
            <button className="new-chat-button" onClick={startNewChat} title="New conversation (Ctrl+K)">
              <SquarePen size={16} /><span>New conversation</span><kbd>Ctrl K</kbd>
            </button>

            <div className="sidebar-tools">
              <button
                className="sidebar-tool"
                onClick={() => setShowSearch((value) => !value)}
                title="Search conversations (Ctrl+Alt+F)"
              >
                <Search size={15} /> Search conversations
              </button>
              {showSearch && (
                <input
                  id="conversation-search"
                  className="search-input"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search chats..."
                  autoFocus
                />
              )}
            </div>
            <button
              type="button"
              className="sidebar-tool usage-sidebar-tool"
              onClick={openUsageDashboard}
              title="View token usage and limits"
            >
              <BarChart3 size={15} /> Usage & limits
            </button>

            <div className="history-heading">
              <span>YOUR WORKSPACE</span>
              <button className="icon-button" aria-label="More options"><MoreHorizontal size={17} /></button>
            </div>
            <div className="history-list">
              <div className="history-label">RECENT CONVERSATIONS</div>
              {sessionsLoading && (
                <p className="empty-search">Loading conversations...</p>
              )}
              {filteredChats.map((session) => (
                <div className="history-item-row" key={session.id}>
                  <button
                    type="button"
                    className={`history-item ${activeSessionId === session.id ? "history-active" : ""}`}
                    onClick={() => openSession(session)}
                    disabled={Boolean(sessionActionId) || chatBusy}
                    title={session.title}
                  >
                    <MessageSquare size={15} />
                    <span>{session.title}</span>
                  </button>
                  <button
                    type="button"
                    className="history-action-button"
                    onClick={(event) => renameSession(event, session)}
                    disabled={Boolean(sessionActionId) || chatBusy}
                    aria-label={`Rename ${session.title}`}
                    title="Rename conversation"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    className="history-delete-button"
                    onClick={(event) => removeSession(event, session)}
                    disabled={Boolean(sessionActionId) || chatBusy}
                    aria-label={`Delete ${session.title}`}
                    title="Delete conversation"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              {!sessionsLoading && filteredChats.length === 0 && (
                <p className="empty-search">
                  {currentUser
                    ? search.trim() ? "No matching conversations" : "No conversations yet"
                    : "Sign in to view your conversations"}
                </p>
              )}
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
              <button className="profile-row" onClick={handleProfileClick}>
                <div className="avatar">{currentUser?.email?.charAt(0)?.toUpperCase() || "N"}</div>
                <div className="profile-copy">
                  <strong>
                    {currentUser?.email ||
                      (sessionRestoreStatus === "restoring"
                        ? "Restoring your session..."
                        : sessionRestoreStatus === "unavailable" && hasAccessToken()
                          ? "Session temporarily unavailable"
                          : "Sign in to Nexus AI")}
                  </strong>
                  <span>
                    {currentUser
                      ? "Account connected"
                      : sessionRestoreStatus === "restoring"
                        ? "Reconnecting to your workspace"
                        : sessionRestoreStatus === "unavailable" && hasAccessToken()
                          ? "Your saved sign-in is intact · Click to retry"
                          : "Personal workspace · Preview"}
                  </span>
                </div>
                <MoreHorizontal size={17} className="profile-more" />
              </button>
            </div>
          </>
        ) : (
          <button
            className="icon-button collapsed-sidebar-toggle"
            onClick={() => setSidebarOpen(true)}
            aria-label="Expand sidebar"
            title="Expand sidebar (Ctrl+Shift+S)"
          >
            <PanelLeft size={18} />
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
            <div className="breadcrumb"><span>Workspace</span><ChevronRight size={13} /><strong>{activeChat === "new" ? "New conversation" : activeChat}</strong></div>
          </div>
          <div className="topbar-right">
            <div className="secure-label"><ShieldCheck size={14} /><span>PRIVATE WORKSPACE</span></div>
            <button className="icon-button settings-button" aria-label="Settings"><Settings2 size={17} /></button>
          </div>
        </header>

        <div
          className="content-area"
          ref={contentAreaRef}
          onScroll={(event) => {
            const element = event.currentTarget;
            const distanceFromBottom =
              element.scrollHeight - element.scrollTop - element.clientHeight;
            shouldAutoScrollRef.current = distanceFromBottom < 120;
          }}
        >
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
              <div className="conversation-date">
                {activeChat === "new" ? "NEW CONVERSATION" : activeChat}
              </div>
              {messages.map((message) => (
                <div className={`message-row ${message.role} ${message.isError ? "message-error" : ""}`} key={message.id}>
                  <div className="message-bubble">
                    {message.role === "assistant" && !message.isError
                      ? (
                        <MarkdownContent
                          content={message.content || (message.streaming ? "Thinking..." : "")}
                          messageId={message.id}
                          onCopyCode={copyToClipboard}
                          copiedItemId={copiedItemId}
                        />
                      )
                      : message.content || (message.streaming ? "Thinking..." : "")}
                    {message.fallbackNotice && (
                      <div className="model-fallback-notice" role="status">
                        {message.fallbackNotice}
                      </div>
                    )}
                    {message.contextInfo && (
                      <div className="context-usage-note">
                        <span>
                          Estimated context · {Number(message.contextInfo.estimatedInputTokens || 0).toLocaleString()} /{" "}
                          {Number(message.contextInfo.contextWindowTokens || 0).toLocaleString()} tokens
                        </span>
                        {message.contextInfo.summaryUsed && <small>Older history summarized</small>}
                      </div>
                    )}
                    {message.webSearch && (
                      <div className="web-search-meta" aria-label="Web search information">
                        <div className="web-search-heading">
                          <Globe2 size={13} />
                          <span>
                            {message.webSearch.status === "completed"
                              ? `Searched the web · ${message.webSearch.sources.length} sources`
                              : message.webSearch.status === "empty"
                                ? "Web search found no usable sources"
                                : "Live web search unavailable"}
                          </span>
                        </div>
                        {message.webSearch.sources.length > 0 && (
                          <div className="web-search-source-list">
                            {message.webSearch.sources.map((source) => (
                              <a
                                className="web-search-source"
                                key={source.url}
                                href={source.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={source.title}
                              >
                                <span>{source.title}</span>
                                {source.published_date && <small>{source.published_date}</small>}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {message.streaming && <span className="message-stream-cursor" />}
                    {message.role === "assistant" && !message.streaming && message.content && (
                      <div className="message-actions">
                        <button
                          type="button"
                          className="message-copy-button"
                          onClick={() => copyToClipboard(message.content, message.id)}
                          title="Copy response"
                          aria-label="Copy response"
                        >
                          {copiedItemId === message.id ? <Check size={14} /> : <Copy size={14} />}
                          <span>{copiedItemId === message.id ? "Copied" : "Copy response"}</span>
                        </button>
                      </div>
                    )}
                    {message.stopped && (
                      <div className="message-stopped-label">Generation stopped · partial response is not saved to history</div>
                    )}
                    {message.role === "assistant" && message.model_name && (
                      <div className="message-meta">
                        <span>{message.model_name}</span>
                        {Number.isFinite(message.total_time) && (
                          <span>{message.total_time.toFixed(2)}s</span>
                        )}
                        {Number.isFinite(message.completion_tokens) && (
                          <span>{message.completion_tokens} tokens</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {chatError && <div className="chat-inline-error">{chatError}</div>}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <footer className="composer-area">
          <form className={`composer ${chatBusy ? "composer-busy" : ""}`} onSubmit={sendMessage}>
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              disabled={chatBusy}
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
                <button
                  type="button"
                  className="composer-icon"
                  onClick={() => setMediaNoticeOpen(true)}
                  aria-label="Add media"
                  title="Add media"
                >
                  <Paperclip size={17} />
                </button>
                <div className="model-picker-wrap">
                  <button
                    type="button"
                    className={`model-picker ${modelOpen ? "model-picker-open" : ""}`}
                    onClick={() => setModelOpen((value) => !value)}
                    aria-expanded={modelOpen && !chatBusy}
                    disabled={chatBusy}
                    aria-label="Choose model"
                  >
                    <span className="model-indicator" /><span>{selectedModel.name}</span><ChevronDown size={14} />
                  </button>
                  {modelOpen && !chatBusy && (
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
                <span
                  className="composer-hint"
                  title="Enter sends a message · Shift+Enter adds a new line · Ctrl+Enter also sends"
                >
                  {chatBusy ? "GENERATING" : "ENTER TO SEND"}
                </span>
                {chatBusy ? (
                  <button
                    type="button"
                    className="send-button stop-button"
                    onClick={stopGeneration}
                    aria-label="Stop generation"
                    title="Stop generation"
                  >
                    <Square size={13} fill="currentColor" />
                  </button>
                ) : (
                  <button type="submit" className="send-button" disabled={!prompt.trim() || !currentUser} aria-label="Send message">
                    <ArrowUp size={18} />
                  </button>
                )}
              </div>
            </div>
          </form>
          <div className="disclaimer">
            {chatBusy
              ? "Nexus AI is generating a response..."
              : sessionRestoreStatus === "restoring"
                ? "Restoring your signed-in session..."
                : sessionRestoreStatus === "unavailable" && hasAccessToken()
                  ? "Your saved session is intact. Click your profile to reconnect."
                  : currentUser
                    ? "Responses are streamed from your selected model. Verify important information."
                    : "Sign in to start a conversation. · Multiple models, one workspace"}
          </div>
        </footer>
      </section>
      {renameTarget && (
        <div
          className="confirm-overlay rename-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !sessionActionId && !chatBusy) {
              setRenameTarget(null);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !sessionActionId && !chatBusy) {
              setRenameTarget(null);
            }
          }}
        >
          <section
            className="rename-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rename-dialog-title"
            aria-describedby="rename-dialog-description"
          >
            <div className="rename-heading">
              <div className="rename-icon"><Pencil size={19} /></div>
              <div className="rename-copy">
                <div className="confirm-kicker">WORKSPACE ACTION</div>
                <h2 id="rename-dialog-title">Rename conversation</h2>
                <p id="rename-dialog-description">Give this conversation a name that is easy to recognize later.</p>
              </div>
            </div>
            <form className="rename-form" onSubmit={confirmRenameSession}>
              <label htmlFor="rename-conversation-title">Conversation name</label>
              <input
                id="rename-conversation-title"
                type="text"
                value={renameTitle}
                onChange={(event) => {
                  setRenameTitle(event.target.value);
                  if (renameError) setRenameError("");
                }}
                placeholder="Enter a conversation name"
                maxLength={255}
                autoFocus
                disabled={Boolean(sessionActionId)}
              />
              <div className="rename-field-meta">
                <span>Up to 255 characters</span>
                <span>{renameTitle.length}/255</span>
              </div>
              {renameError && <p className="rename-error" role="alert">{renameError}</p>}
              <div className="confirm-actions rename-actions">
                <button
                  type="button"
                  className="confirm-cancel-button"
                  onClick={() => {
                    setRenameTarget(null);
                    setRenameError("");
                  }}
                  disabled={Boolean(sessionActionId)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rename-save-button"
                  disabled={Boolean(sessionActionId) || !renameTitle.trim() || renameTitle.trim() === renameTarget.title}
                >
                  {sessionActionId === renameTarget.id ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {deleteTarget && (
        <div
          className="confirm-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !sessionActionId) {
              setDeleteTarget(null);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !sessionActionId) {
              setDeleteTarget(null);
            }
          }}
        >
          <section
            className="confirm-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            aria-describedby="delete-dialog-description"
          >
            <div className="confirm-icon">
              <Trash2 size={20} />
            </div>
            <div className="confirm-copy">
              <div className="confirm-kicker">WORKSPACE ACTION</div>
              <h2 id="delete-dialog-title">Delete conversation?</h2>
              <p id="delete-dialog-description">
                Are you sure you want to delete <strong>{deleteTarget.title}</strong>?
                This action cannot be undone.
              </p>
            </div>
            <div className="confirm-actions">
              <button
                type="button"
                className="confirm-cancel-button"
                onClick={() => setDeleteTarget(null)}
                disabled={Boolean(sessionActionId)}
                autoFocus
              >
                Cancel
              </button>
              <button
                type="button"
                className="confirm-delete-button"
                onClick={confirmDeleteSession}
                disabled={Boolean(sessionActionId)}
              >
                {sessionActionId === deleteTarget.id ? "Deleting..." : "Delete conversation"}
              </button>
            </div>
          </section>
        </div>
      )}
      {mediaNoticeOpen && (
        <div
          className="confirm-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setMediaNoticeOpen(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setMediaNoticeOpen(false);
          }}
        >
          <section
            className="rename-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="media-coming-soon-title"
            aria-describedby="media-coming-soon-description"
          >
            <div className="rename-heading">
              <div className="rename-icon"><Paperclip size={19} /></div>
              <div className="rename-copy">
                <div className="confirm-kicker">NEXUS AI FEATURE</div>
                <h2 id="media-coming-soon-title">Media uploads are coming soon.</h2>
                <p id="media-coming-soon-description">
                  Adding images and files to your conversations isn't available yet.
                  We're working on bringing this feature to Nexus AI.
                </p>
              </div>
            </div>
            <div className="confirm-actions rename-actions">
              <button
                type="button"
                className="rename-save-button"
                onClick={() => setMediaNoticeOpen(false)}
                autoFocus
              >
                Got it
              </button>
            </div>
          </section>
        </div>
      )}
      {usageOpen && (
        <div
          className="usage-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !usageBusy) setUsageOpen(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !usageBusy) setUsageOpen(false);
          }}
        >
          <section
            className="usage-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="usage-dialog-title"
          >
            <div className="usage-panel-header">
              <div>
                <div className="confirm-kicker">NEXUS AI ACCOUNT</div>
                <h2 id="usage-dialog-title">Usage & limits</h2>
                <p>Token consumption for your account. Your conversations remain private.</p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setUsageOpen(false)}
                aria-label="Close usage dashboard"
              >
                ×
              </button>
            </div>

            {usageBusy && !usageData ? (
              <div className="usage-state">Loading usage information...</div>
            ) : usageError ? (
              <div className="usage-error" role="alert">{usageError}</div>
            ) : usageData ? (
              <>
                <div className="usage-quota-card">
                  <div className="usage-quota-top">
                    <span>ROLLING 24-HOUR TOKEN BUDGET</span>
                    <strong>
                      {Number(usageData.daily_usage_percent || 0).toFixed(1)}%
                    </strong>
                  </div>
                  <div
                    className="usage-progress"
                    role="progressbar"
                    aria-valuenow={Number(usageData.daily_usage_percent || 0)}
                    aria-valuemin="0"
                    aria-valuemax="100"
                  >
                    <span
                      style={{
                        width: `${Math.min(100, Number(usageData.daily_usage_percent || 0))}%`,
                      }}
                    />
                  </div>
                  <div className="usage-quota-bottom">
                    <strong>
                      {Number(usageData.daily_used_tokens || 0).toLocaleString()} tokens used
                    </strong>
                    <span>
                      {Number(usageData.daily_remaining_tokens || 0).toLocaleString()} remaining of{" "}
                      {Number(usageData.daily_limit_tokens || 0).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="usage-stat-grid">
                  <div className="usage-stat">
                    <span>INPUT TOKENS · 24H</span>
                    <strong>{Number(usageData.daily?.input_tokens || 0).toLocaleString()}</strong>
                  </div>
                  <div className="usage-stat">
                    <span>OUTPUT TOKENS · 24H</span>
                    <strong>{Number(usageData.daily?.output_tokens || 0).toLocaleString()}</strong>
                  </div>
                  <div className="usage-stat">
                    <span>MODEL CALLS · 24H</span>
                    <strong>{Number(usageData.daily?.requests || 0).toLocaleString()}</strong>
                  </div>
                  <div className="usage-stat">
                    <span>TOKENS · LAST 30 DAYS</span>
                    <strong>
                      {(
                        Number(usageData.last_30_days?.input_tokens || 0) +
                        Number(usageData.last_30_days?.output_tokens || 0)
                      ).toLocaleString()}
                    </strong>
                  </div>
                </div>

                <div className="usage-section-heading">MODEL BREAKDOWN · LAST 30 DAYS</div>
                {usageData.by_model?.length ? (
                  <div className="usage-model-list">
                    {usageData.by_model.map((model) => (
                      <div className="usage-model-row" key={model.model_id}>
                        <div className="usage-model-copy">
                          <strong>{model.model_name}</strong>
                          <span>
                            {Number(model.requests || 0).toLocaleString()} calls ·{" "}
                            {(
                              Number(model.input_tokens || 0) +
                              Number(model.output_tokens || 0)
                            ).toLocaleString()} tokens
                          </span>
                        </div>
                        <div className="usage-model-cost">
                          {model.estimated_cost_usd == null
                            ? "—"
                            : `${Number(model.estimated_cost_usd).toFixed(6)}`}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="usage-empty">No model usage recorded yet.</div>
                )}

                <div className="usage-cost-note">
                  {usageData.cost_estimates_configured
                    ? "Costs are estimates based on the backend model pricing configuration."
                    : "Token usage is exact when supplied by the provider. USD estimates are disabled until model rates are configured."}
                </div>

                {adminUsageData && (
                  <>
                    <div className="usage-section-heading usage-admin-heading">
                      PLATFORM OVERVIEW · ADMIN ONLY
                    </div>
                    <div className="usage-stat-grid">
                      <div className="usage-stat">
                        <span>REGISTERED USERS</span>
                        <strong>{Number(adminUsageData.total_users || 0).toLocaleString()}</strong>
                      </div>
                      <div className="usage-stat">
                        <span>ACTIVE USERS · 30D</span>
                        <strong>{Number(adminUsageData.active_users_30d || 0).toLocaleString()}</strong>
                      </div>
                    </div>
                    <div className="usage-admin-list">
                      {adminUsageData.users?.map((user) => (
                        <div className="usage-admin-row" key={user.user_id}>
                          <span>{user.email}</span>
                          <strong>
                            {(
                              Number(user.input_tokens_30d || 0) +
                              Number(user.output_tokens_30d || 0)
                            ).toLocaleString()} tokens
                          </strong>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : (
              <div className="usage-state">Usage information is not available.</div>
            )}

            <div className="usage-panel-footer">
              <span>Limits are enforced by the backend, not the browser.</span>
              <div>
                <button
                  type="button"
                  className="confirm-cancel-button"
                  onClick={() => setUsageOpen(false)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="rename-save-button usage-refresh-button"
                  onClick={refreshUsageDashboard}
                  disabled={usageBusy}
                >
                  <RefreshCw size={13} />
                  {usageBusy ? "Refreshing..." : "Refresh"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
      {authOpen && (
        <div
          className="auth-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !authBusy) setAuthOpen(false);
          }}
        >
          <section className="auth-panel" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button
              type="button"
              className="auth-close icon-button"
              onClick={() => setAuthOpen(false)}
              aria-label="Close account dialog"
              disabled={authBusy}
            >
              ×
            </button>

            <div className="auth-brand-mark">N</div>
            {authMode === "account" ? (
              <>
                <div className="auth-kicker">NEXUS AI ACCOUNT</div>
                <h2 id="auth-title">You're signed in.</h2>
                <p className="auth-description">Your account is connected to this workspace.</p>
                <div className="auth-account-card">
                  <div className="auth-account-icon"><Mail size={17} /></div>
                  <div>
                    <strong>{currentUser?.email}</strong>
                    <span>{currentUser?.is_verified ? "Verified account" : "Email verification pending"}</span>
                  </div>
                </div>
                <button type="button" className="auth-submit auth-logout" onClick={handleLogout} disabled={authBusy}>
                  {authBusy ? "Signing out..." : "Sign out"}
                </button>
              </>
            ) : authMode === "verifying" ? (
              <>
                <div className="auth-kicker">SECURE VERIFICATION</div>
                <h2 id="auth-title">Verifying your email.</h2>
                <p className="auth-description">Please keep this window open while Nexus AI validates your verification link.</p>
                <div className="auth-verification-loader" aria-label="Verifying email">
                  <span />
                  <span />
                  <span />
                </div>
              </>
            ) : authMode === "verified" ? (
              <>
                <div className="auth-kicker">EMAIL VERIFIED</div>
                <h2 id="auth-title">You're all set.</h2>
                <p className="auth-description">Your email address is verified. Sign in to access your Nexus AI workspace.</p>
                {authNotice && <div className="auth-notice">{authNotice}</div>}
                <button
                  type="button"
                  className="auth-submit"
                  onClick={returnToSignIn}
                >
                  Continue to sign in
                </button>
              </>
            ) : authMode === "verify" ? (
              <>
                <div className="auth-kicker">EMAIL VERIFICATION</div>
                <h2 id="auth-title">Verify your account.</h2>
                <p className="auth-description">Enter the account email address and request a fresh verification link.</p>
                <div className="auth-form">
                  <label htmlFor="resend-email">Email address</label>
                  <div className="auth-input-wrap">
                    <Mail size={16} />
                    <input
                      id="resend-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={authEmail}
                      onChange={(event) => setAuthEmail(event.target.value)}
                      required
                    />
                  </div>
                </div>
                {authNotice && <div className="auth-notice">{authNotice}</div>}
                {authError && <div className="auth-error">{authError}</div>}
                <button
                  type="button"
                  className="auth-submit"
                  onClick={handleResendVerification}
                  disabled={resendBusy || !authEmail.trim()}
                >
                  {resendBusy ? "Sending..." : "Resend verification email"}
                </button>
                <button
                  type="button"
                  className="auth-text-button"
                  onClick={returnToSignIn}
                >
                  Back to sign in
                </button>
              </>
            ) : (
              <>
                <div className="auth-kicker">INTELLIGENCE, UNIFIED</div>
                <h2 id="auth-title">{authMode === "register" ? "Create your account." : "Welcome back."}</h2>
                <p className="auth-description">
                  {authMode === "register"
                    ? "Create your Nexus AI account to access your workspace."
                    : "Sign in to continue to your Nexus AI workspace."}
                </p>

                <div className="auth-tabs">
                  <button
                    type="button"
                    className={authMode === "login" ? "auth-tab auth-tab-active" : "auth-tab"}
                    onClick={returnToSignIn}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    className={authMode === "register" ? "auth-tab auth-tab-active" : "auth-tab"}
                    onClick={() => { setAuthMode("register"); setAuthError(""); setAuthNotice(""); }}
                  >
                    Create account
                  </button>
                </div>

                <form className="auth-form" onSubmit={handleAuthSubmit}>
                  <label htmlFor="auth-email">Email address</label>
                  <div className="auth-input-wrap">
                    <Mail size={16} />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={authEmail}
                      onChange={(event) => setAuthEmail(event.target.value)}
                      required
                    />
                  </div>

                  <label htmlFor="auth-password">Password</label>
                  <div className="auth-input-wrap">
                    <KeyRound size={16} />
                    <input
                      id="auth-password"
                      type="password"
                      autoComplete={authMode === "register" ? "new-password" : "current-password"}
                      placeholder={authMode === "register" ? "At least 8 characters" : "Enter your password"}
                      value={authPassword}
                      onChange={(event) => setAuthPassword(event.target.value)}
                      minLength={authMode === "register" ? 8 : 1}
                      maxLength={128}
                      required
                    />
                  </div>

                  {authNotice && <div className="auth-notice">{authNotice}</div>}
                  {authError && <div className="auth-error">{authError}</div>}

                  <button type="submit" className="auth-submit" disabled={authBusy}>
                    {authBusy
                      ? "Please wait..."
                      : authMode === "register"
                        ? "Create account"
                        : "Sign in"}
                  </button>
                </form>
                <p className="auth-footnote">
                  {authMode === "register"
                    ? "A verification email is required before your first sign in."
                    : "Your session token is stored only for this browser session."}
                </p>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export default App;

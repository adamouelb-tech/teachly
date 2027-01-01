"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type StudySession = {
  id: string;
  title: string;
  topic: string;
  problem: string;
  messages: Message[];
  createdAt: string;
  hintLevel: number;
};

type TutorRequest = {
  sessionId: string;
  messages: Message[];
  hintLevel: number;
};

const STORAGE_KEY = "teachly-sessions-v1";

function isMessage(value: unknown): value is Message {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    (message.role === "user" || message.role === "assistant") &&
    typeof message.content === "string"
  );
}

function isStudySession(value: unknown): value is StudySession {
  if (typeof value !== "object" || value === null) return false;
  const session = value as Record<string, unknown>;
  return (
    typeof session.id === "string" &&
    typeof session.title === "string" &&
    typeof session.topic === "string" &&
    typeof session.problem === "string" &&
    Array.isArray(session.messages) &&
    session.messages.every(isMessage) &&
    typeof session.createdAt === "string" &&
    typeof session.hintLevel === "number"
  );
}

function isTutorReply(value: unknown): value is { reply: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "reply" in value &&
    typeof value.reply === "string"
  );
}

function Icon({
  name,
  size = 20,
}: {
  name: "pencil" | "board" | "clip" | "plus" | "menu" | "trash" | "close" | "arrow";
  size?: number;
}) {
  const shared = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "pencil":
      return (
        <svg {...shared} aria-hidden="true">
          <path d="m14.5 6.5 3 3M4 20l4.2-.8L19 8.4a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20Z" />
          <path d="M4 20h16" />
        </svg>
      );
    case "board":
      return (
        <svg {...shared} aria-hidden="true">
          <rect x="3" y="4" width="18" height="13" rx="1.5" />
          <path d="M8 21l2-4m6 4-2-4M8 8h8M8 12h5" />
        </svg>
      );
    case "clip":
      return (
        <svg {...shared} aria-hidden="true">
          <path d="M8 7V5a4 4 0 0 1 8 0v12a3 3 0 0 1-6 0V7a2 2 0 0 1 4 0v9" />
        </svg>
      );
    case "plus":
      return (
        <svg {...shared} aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case "menu":
      return (
        <svg {...shared} aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      );
    case "trash":
      return (
        <svg {...shared} aria-hidden="true">
          <path d="M4 7h16M10 11v6m4-6v6M5 7l1 13h12l1-13M9 7V4h6v3" />
        </svg>
      );
    case "close":
      return (
        <svg {...shared} aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      );
    case "arrow":
      return (
        <svg {...shared} aria-hidden="true">
          <path d="M5 12h14m-6-6 6 6-6 6" />
        </svg>
      );
  }
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Saved session";
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export default function Home() {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [topicInput, setTopicInput] = useState("");
  const [problemInput, setProblemInput] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [loadingSessionIds, setLoadingSessionIds] = useState<string[]>([]);
  const [pendingRequests, setPendingRequests] = useState<
    Record<string, TutorRequest>
  >({});
  const [requestErrors, setRequestErrors] = useState<Record<string, string>>(
    {},
  );
  const [storageError, setStorageError] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const mobileMenuRef = useRef<HTMLButtonElement>(null);
  const drawerWasOpen = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed: unknown = JSON.parse(saved);
          if (typeof parsed === "object" && parsed !== null) {
            const data = parsed as Record<string, unknown>;
            const loadedSessions = Array.isArray(data.sessions)
              ? data.sessions.filter(isStudySession)
              : [];
            const savedActiveId =
              typeof data.activeSessionId === "string"
                ? data.activeSessionId
                : null;
            setSessions(loadedSessions);
            setActiveSessionId(
              loadedSessions.some((session) => session.id === savedActiveId)
                ? savedActiveId
                : (loadedSessions[0]?.id ?? null),
            );
          }
        }
      } catch {
        setStorageError("Saved sessions could not be loaded.");
      } finally {
        setIsHydrated(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 760px)");
    const updateViewport = () => setIsMobileViewport(mediaQuery.matches);
    updateViewport();
    mediaQuery.addEventListener("change", updateViewport);
    return () => mediaQuery.removeEventListener("change", updateViewport);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ sessions, activeSessionId }),
      );
    } catch {
      window.setTimeout(
        () =>
          setStorageError(
            "Changes could not be saved in this browser.",
          ),
        0,
      );
    }
  }, [sessions, activeSessionId, isHydrated]);

  useEffect(() => {
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    chatEndRef.current?.scrollIntoView({ behavior, block: "end" });
  }, [activeSessionId, sessions, loadingSessionIds]);

  useLayoutEffect(() => {
    if (drawerOpen) {
      sidebarRef.current?.querySelector<HTMLButtonElement>(".drawer-close")?.focus();
    } else if (drawerWasOpen.current) {
      mobileMenuRef.current?.focus();
    }
    drawerWasOpen.current = drawerOpen;
  }, [drawerOpen]);

  const activeSession =
    sessions.find((session) => session.id === activeSessionId) ?? null;
  const isLoading =
    activeSession !== null && loadingSessionIds.includes(activeSession.id);
  const visibleError =
    activeSession !== null ? (requestErrors[activeSession.id] ?? "") : "";

  function updateSession(
    sessionId: string,
    update: (session: StudySession) => StudySession,
  ) {
    setSessions((current) =>
      current.map((session) =>
        session.id === sessionId ? update(session) : session,
      ),
    );
  }

  async function requestTutor(
    session: StudySession,
    messages: Message[],
    hintLevel: number,
  ) {
    const request: TutorRequest = {
      sessionId: session.id,
      messages: messages.slice(-20),
      hintLevel,
    };
    setPendingRequests((current) => ({
      ...current,
      [session.id]: request,
    }));
    setRequestErrors((current) => {
      const next = { ...current };
      delete next[session.id];
      return next;
    });
    setLoadingSessionIds((current) =>
      current.includes(session.id) ? current : [...current, session.id],
    );

    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: session.topic,
          problem: session.problem,
          messages: request.messages,
          hintLevel: request.hintLevel,
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok || !isTutorReply(result)) {
        const errorMessage =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Could not get a tutor response.";
        throw new Error(errorMessage);
      }

      updateSession(session.id, (current) => ({
        ...current,
        messages: [...messages, { role: "assistant", content: result.reply }],
        hintLevel,
      }));
      setPendingRequests((current) => {
        const next = { ...current };
        delete next[session.id];
        return next;
      });
    } catch (error) {
      setRequestErrors((current) => ({
        ...current,
        [session.id]:
          error instanceof Error
            ? error.message
            : "Could not connect to the tutor.",
      }));
    } finally {
      setLoadingSessionIds((current) =>
        current.filter((id) => id !== session.id),
      );
    }
  }

  function beginSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = problemInput.trim();
    if (!problem || problem.length > 2000) return;

    const topic = topicInput.trim();
    const id = window.crypto.randomUUID();
    const session: StudySession = {
      id,
      title: (topic || problem).slice(0, 42),
      topic,
      problem,
      messages: [
        {
          role: "user",
          content: "I'd like to work through this step by step.",
        },
      ],
      createdAt: new Date().toISOString(),
      hintLevel: 0,
    };
    setSessions((current) => [session, ...current]);
    setActiveSessionId(id);
    setTopicInput("");
    setProblemInput("");
    setDrawerOpen(false);
    void requestTutor(session, session.messages, 0);
  }

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = messageInput.trim();
    if (!activeSession || !content || isLoading) return;

    const messages = [...activeSession.messages, { role: "user" as const, content }];
    updateSession(activeSession.id, (current) => ({
      ...current,
      messages,
      hintLevel: 0,
    }));
    setMessageInput("");
    void requestTutor(activeSession, messages, 0);
  }

  function askForHint() {
    if (!activeSession || isLoading || activeSession.hintLevel >= 3) return;
    void requestTutor(
      activeSession,
      activeSession.messages,
      Math.min(3, activeSession.hintLevel + 1),
    );
  }

  function retryRequest() {
    if (!activeSession) return;
    const pendingRequest = pendingRequests[activeSession.id];
    if (!pendingRequest) return;
    const session = sessions.find((item) => item.id === pendingRequest.sessionId);
    if (session) {
      void requestTutor(
        session,
        pendingRequest.messages,
        pendingRequest.hintLevel,
      );
    }
  }

  function deleteSession(sessionId: string) {
    const session = sessions.find((item) => item.id === sessionId);
    if (!session) return;
    const confirmed = window.confirm(
      `Delete the "${session.title}" session? This action cannot be undone.`,
    );
    if (!confirmed) return;

    const remaining = sessions.filter((item) => item.id !== sessionId);
    setSessions(remaining);
    if (activeSessionId === sessionId) {
      setActiveSessionId(remaining[0]?.id ?? null);
    }
    setPendingRequests((current) => {
      const next = { ...current };
      delete next[sessionId];
      return next;
    });
    setRequestErrors((current) => {
      const next = { ...current };
      delete next[sessionId];
      return next;
    });
  }

  function openSession(sessionId: string) {
    setActiveSessionId(sessionId);
    setDrawerOpen(false);
  }

  function startNewSession() {
    setActiveSessionId(null);
    setTopicInput("");
    setProblemInput("");
    setDrawerOpen(false);
  }

  function openDrawer() {
    setDrawerOpen(true);
    window.requestAnimationFrame(() => {
      sidebarRef.current
        ?.querySelector<HTMLButtonElement>(".drawer-close")
        ?.focus();
    });
  }

  return (
    <main className="app-shell">
      {drawerOpen && (
        <button
          className="drawer-backdrop"
          type="button"
          aria-label="Close the sessions menu"
          onClick={() => setDrawerOpen(false)}
        />
      )}
      <aside
        className={`sidebar ${drawerOpen ? "sidebar-open" : ""}`}
        role={drawerOpen ? "dialog" : "complementary"}
        aria-label="Sesiones de Teachly"
        aria-modal={drawerOpen ? true : undefined}
        aria-hidden={isMobileViewport && !drawerOpen ? true : undefined}
        inert={isMobileViewport && !drawerOpen}
        ref={sidebarRef}
        onKeyDown={(event) => {
          if (!drawerOpen) return;
          if (event.key === "Escape") {
            setDrawerOpen(false);
            return;
          }
          if (event.key !== "Tab") return;

          const focusable = sidebarRef.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled])',
          );
          if (!focusable?.length) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
      >
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">
            <Icon name="pencil" size={25} />
          </div>
          <div>
            <p className="brand-name">Teachly</p>
            <p className="brand-caption">Socratic tutor</p>
          </div>
          {drawerOpen && (
            <button
              autoFocus
              className="icon-button drawer-close"
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
            >
              <Icon name="close" />
            </button>
          )}
        </div>

        <button
          className="new-session-button"
          type="button"
          onClick={startNewSession}
        >
          <Icon name="plus" size={19} />
          <span>New session</span>
        </button>

        <div className="session-list-heading">
          <span>My notebook</span>
          <span className="session-count">{sessions.length}</span>
        </div>
        <nav className="session-list" aria-label="Sesiones guardadas">
          {sessions.length === 0 ? (
            <p className="session-empty">Your sessions will appear here.</p>
          ) : (
            sessions.map((session) => (
              <div
                className={`session-row ${
                  activeSessionId === session.id ? "session-row-active" : ""
                }`}
                key={session.id}
              >
                <button
                  className="session-open"
                  type="button"
                  aria-current={activeSessionId === session.id ? "page" : undefined}
                  onClick={() => openSession(session.id)}
                >
                  <span className="session-title">{session.title}</span>
                  <span className="session-date">
                    {formatDate(session.createdAt)}
                  </span>
                </button>
                <button
                  className="session-delete"
                  type="button"
                  aria-label={`Delete session ${session.title}`}
                  onClick={() => deleteSession(session.id)}
                >
                  <Icon name="trash" size={17} />
                </button>
              </div>
            ))
          )}
        </nav>
        <div className="sidebar-note">
          <Icon name="clip" size={18} />
          <p>Learning begins with the courage to think.</p>
        </div>
      </aside>

      <section className="workspace">
        <header className="mobile-header">
          <button
            className="icon-button mobile-menu-button"
            type="button"
            aria-label="Open sessions"
            ref={mobileMenuRef}
            onClick={openDrawer}
          >
            <Icon name="menu" />
          </button>
          <span>Teachly</span>
          <span className="mobile-header-spacer" />
        </header>

        {activeSession ? (
          <div className="tutor-view">
            <section className="chalkboard" aria-label="Session topic">
              <div className="chalkboard-topline">
                <span className="chalkboard-label">
                  <Icon name="board" size={18} />
                  Today&apos;s board
                </span>
                <span className="progress-seal">
                  Progress <strong>{activeSession.hintLevel}/3</strong>
                </span>
              </div>
              <h1>{activeSession.topic || "Our study session"}</h1>
              <p className="chalkboard-problem">{activeSession.problem}</p>
              <div className="chalk-underline" aria-hidden="true" />
            </section>

            <div className="chat-heading">
              <div>
                <h2>Think it through</h2>
              </div>
              <div
                className="hint-markers"
                role="img"
                aria-label={`Hint level ${activeSession.hintLevel} of 3`}
              >
                {[1, 2, 3].map((level) => (
                  <span
                    className={`hint-marker ${
                      activeSession.hintLevel >= level ? "hint-marker-on" : ""
                    }`}
                    key={level}
                  />
                ))}
              </div>
            </div>

            <div
              className="chat-log"
              role="log"
              aria-label="Conversation with your tutor"
              aria-live="polite"
              aria-relevant="additions text"
            >
              {activeSession.messages.length === 0 && (
                <p className="chat-empty">
                  Share your thinking and work through it one step at a time.
                </p>
              )}
              {activeSession.messages.map((message, index) => (
                <article
                  className={`message ${
                    message.role === "user" ? "message-student" : "message-tutor"
                  }`}
                  key={`${activeSession.id}-${index}`}
                >
                  <span className="message-author">
                    {message.role === "user" ? "My attempt" : "Your tutor"}
                  </span>
                  <p>{message.content}</p>
                </article>
              ))}
              {isLoading && (
                <div className="thinking" aria-live="polite">
                  <span>Your tutor is thinking</span>
                  <span className="thinking-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {visibleError && (
              <div className="error-banner" role="alert">
                <p>{visibleError}</p>
                <button
                  className="retry-button"
                  type="button"
                  disabled={isLoading}
                  onClick={retryRequest}
                >
                  Try again
                </button>
              </div>
            )}

            <div className="composer-wrap">
              <form className="composer" onSubmit={sendMessage}>
                <label className="sr-only" htmlFor="student-message">
                  Your response
                </label>
                <textarea
                  id="student-message"
                  value={messageInput}
                  onChange={(event) => setMessageInput(event.target.value)}
                  placeholder="What have you tried so far?"
                  rows={2}
                  disabled={isLoading}
                />
                <div className="composer-actions">
                  <button
                    className="hint-button"
                    type="button"
                    onClick={askForHint}
                    disabled={isLoading || activeSession.hintLevel >= 3}
                  >
                    <Icon name="pencil" size={18} />
                    <span>
                      {activeSession.hintLevel >= 3
                        ? "Max hints reached"
                        : "Ask for a hint"}
                    </span>
                  </button>
                  <button
                    className="send-button"
                    type="submit"
                    disabled={isLoading || !messageInput.trim()}
                  >
                    <span>Send</span>
                    <Icon name="arrow" size={18} />
                  </button>
                </div>
              </form>
              <p className="composer-caption">
                Every great idea starts with a good question.
              </p>
            </div>
          </div>
        ) : (
          <div className="new-session-view">
            <div className="notebook-page">
              <div className="paper-clip" aria-hidden="true">
                <Icon name="clip" size={25} />
              </div>
              <h1>Teachly</h1>
              <p className="intro-subtitle">Socratic tutor</p>
              <div className="intro-rule" aria-hidden="true" />
              <form className="session-form" onSubmit={beginSession}>
                <h2>New session</h2>
                <label htmlFor="topic">Topic or subject</label>
                <input
                  id="topic"
                  type="text"
                  value={topicInput}
                  onChange={(event) => setTopicInput(event.target.value)}
                  placeholder="For example: Algebra"
                  maxLength={120}
                />
                <label htmlFor="problem">Problem or question</label>
                <textarea
                  id="problem"
                  value={problemInput}
                  onChange={(event) => setProblemInput(event.target.value)}
                  placeholder="What would you like to understand? Describe the problem..."
                  rows={5}
                  maxLength={2000}
                  required
                />
                <div className="form-footer">
                  <span>{problemInput.length}/2000</span>
                  <button
                    className="send-button start-button"
                    type="submit"
                    disabled={!problemInput.trim()}
                  >
                    <span>Get started</span>
                    <Icon name="arrow" size={18} />
                  </button>
                </div>
              </form>
              <div className="desk-decoration" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
            </div>
            <p className="privacy-note">
              Your sessions are stored only in this browser.
            </p>
          </div>
        )}
        {storageError && (
          <p className="storage-warning" role="status">
            {storageError}
          </p>
        )}
      </section>
    </main>
  );
}

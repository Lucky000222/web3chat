"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

const PAGE_SIZE = 50;
const BOTTOM_GAP_PX = 20;
const LANG_STORAGE_KEY = "web3chat_ui_lang";
const THEME_STORAGE_KEY = "web3chat_ui_theme";
const ROOMS = [
  {
    id: "project-share",
    label: { zh: "项目分享", en: "Project Share" },
  },
  {
    id: "web3chat",
    label: { zh: "web3聊天室", en: "web3 Chat" },
  },
];
const PROJECT_TYPES = [
  { value: "打新", label: { zh: "打新", en: "Mint" } },
  { value: "测试网", label: { zh: "测试网", en: "Testnet" } },
  { value: "交互", label: { zh: "交互", en: "Interaction" } },
  { value: "刷交易", label: { zh: "刷交易", en: "Volume" } },
  { value: "0撸", label: { zh: "0撸", en: "Zero Cost" } },
];

const UI_TEXT = {
  zh: {
    rooms: "Rooms",
    syncing: "同步中...",
    noMessages: "暂无消息",
    sendFirst: "发送第一条消息吧。",
    unread: "条消息未读",
    addProject: "添加项目",
    inputPlaceholder: "输入消息... (Enter 发送, Tab 换行)",
    send: "发送",
    sending: "发送中",
    close: "关闭",
    projectModalTitle: "添加项目",
    projectName: "项目名称",
    projectNamePlaceholder: "输入项目名称",
    hasFunding: "是否有融资",
    yes: "是",
    no: "否",
    fundingM: "融资金额（M）",
    fundingPlaceholder: "例如 20",
    tutorial: "项目教程（链接）",
    types: "项目类型（多选）",
    publishProject: "发布项目",
    publishingProject: "发布中...",
    you: "你",
    anon: "匿名",
    loadError: "加载消息失败。",
    sendError: "发送失败。",
    projectNameRequired: "请填写项目名称",
    projectFundingRequired: "请填写融资金额（M）",
    projectTutorialRequired: "请填写项目教程链接",
    projectTypeRequired: "请至少选择一个项目类型",
    publishError: "发布失败",
    langToggle: "ZH / EN",
    dayTheme: "白天",
    nightTheme: "黑夜",
  },
  en: {
    rooms: "Rooms",
    syncing: "Syncing...",
    noMessages: "No Messages",
    sendFirst: "Send the first one.",
    unread: "unread",
    addProject: "Add Project",
    inputPlaceholder: "Type a message... (Enter to send, Tab for newline)",
    send: "Send",
    sending: "Sending",
    close: "Close",
    projectModalTitle: "Add Project",
    projectName: "Project Name",
    projectNamePlaceholder: "Project name",
    hasFunding: "Funded?",
    yes: "Yes",
    no: "No",
    fundingM: "Funding (M)",
    fundingPlaceholder: "e.g. 20",
    tutorial: "Tutorial Link",
    types: "Project Type (multi-select)",
    publishProject: "Publish",
    publishingProject: "Publishing...",
    you: "you",
    anon: "anon",
    loadError: "Failed to load messages.",
    sendError: "Send failed.",
    projectNameRequired: "Please enter project name",
    projectFundingRequired: "Please enter funding amount (M)",
    projectTutorialRequired: "Please enter tutorial link",
    projectTypeRequired: "Please select at least one project type",
    publishError: "Publish failed",
    langToggle: "ZH / EN",
    dayTheme: "Day",
    nightTheme: "Night",
  },
};

function SunIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="theme-toggle-icon"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="theme-toggle-icon"
      aria-hidden="true"
    >
      <path d="M12 3a7 7 0 1 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

function formatTimestampMs(ts) {
  return new Date(Number(ts)).toLocaleString();
}

function getLatestMessageId(list) {
  if (!Array.isArray(list) || list.length === 0) return 0;
  const id = Number(list[list.length - 1]?.id);
  return Number.isFinite(id) ? id : 0;
}

function mergeMessagesKeepHistory(prev, incoming) {
  const prevList = Array.isArray(prev) ? prev : [];
  const incomingList = Array.isArray(incoming) ? incoming : [];
  if (!incomingList.length) return prevList;

  const seen = new Set(prevList.map((item) => Number(item?.id)));
  const merged = [...prevList];
  for (const msg of incomingList) {
    const id = Number(msg?.id);
    if (!Number.isFinite(id) || seen.has(id)) continue;
    seen.add(id);
    merged.push(msg);
  }
  merged.sort((a, b) => Number(a?.id) - Number(b?.id));
  return merged;
}

function getOrCreateSenderId() {
  if (typeof window === "undefined") return "anon";
  const key = "web3chat_sender";
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;
  const next = `u_${Math.random().toString(16).slice(2, 8)}`;
  window.localStorage.setItem(key, next);
  return next;
}

function getInitialUiLang() {
  if (typeof window === "undefined") return "zh";
  const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
  return saved === "en" ? "en" : "zh";
}

function getInitialTheme() {
  if (typeof window === "undefined") return "day";
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  return saved === "night" ? "night" : "day";
}

async function fetchJson(url, options) {
  const res = await fetch(url, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options?.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.error || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data;
}

function roomLabel(roomId, lang) {
  return ROOMS.find((r) => r.id === roomId)?.label?.[lang] || roomId;
}

function projectTypeLabel(typeValue, lang) {
  return (
    PROJECT_TYPES.find((item) => item.value === typeValue)?.label?.[lang] ||
    typeValue
  );
}

export default function ChatClient() {
  const [mounted, setMounted] = useState(false);
  const [uiLang, setUiLang] = useState(getInitialUiLang);
  const [theme, setTheme] = useState(getInitialTheme);
  const [isMobileView, setIsMobileView] = useState(false);
  const [senderId, setSenderId] = useState("anon");
  const [room, setRoom] = useState("web3chat");
  const [messages, setMessages] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [draft, setDraft] = useState("");
  // Default back to the old compact size; user can drag to expand.
  const [inputHeight, setInputHeight] = useState(48);
  const [maxInputHeight, setMaxInputHeight] = useState(320);
  const [toasts, setToasts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectModalClosing, setProjectModalClosing] = useState(false);
  const [projectForm, setProjectForm] = useState({
    name: "",
    hasFunding: "no",
    fundingM: "",
    tutorialLink: "",
    types: [],
  });

  const pollRef = useRef(null);
  const uiLangRef = useRef(uiLang);
  const messagesScrollRef = useRef(null);
  const shouldScrollToLatestRef = useRef(true);
  const seenLatestIdRef = useRef(0);
  const dragRef = useRef({ dragging: false, startY: 0, startHeight: 0 });
  const projectModalTimerRef = useRef(null);
  const toastTimersRef = useRef(new Map());
  const text = UI_TEXT[uiLang] ?? UI_TEXT.zh;

  const getTextByLangRef = useCallback((key) => {
    const lang = uiLangRef.current === "en" ? "en" : "zh";
    return UI_TEXT?.[lang]?.[key] ?? UI_TEXT.zh?.[key] ?? "";
  }, []);

  const scrollToLatest = useCallback(() => {
    const el = messagesScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  const isNearBottom = useCallback(() => {
    const el = messagesScrollRef.current;
    if (!el) return false;
    const distance = el.scrollHeight - (el.scrollTop + el.clientHeight);
    return distance <= BOTTOM_GAP_PX;
  }, []);

  const showErrorToast = useCallback((message) => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setToasts((prev) => [...prev, { id, message, exiting: false }]);

    const exitTimer = setTimeout(() => {
      setToasts((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, exiting: true } : item,
        ),
      );
    }, 5000);

    const removeTimer = setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
      toastTimersRef.current.delete(id);
    }, 5400);

    toastTimersRef.current.set(id, [exitTimer, removeTimer]);
  }, []);

  const loadPage = useCallback(
    async (targetPage, targetRoom, { silent } = {}) => {
      if (!silent) {
        setIsLoading(true);
      }

      try {
        const data = await fetchJson(
          `/api/messages?page=${targetPage}&limit=${PAGE_SIZE}&room=${encodeURIComponent(targetRoom)}`,
          { method: "GET" },
        );
        const nextMessages = Array.isArray(data.messages) ? data.messages : [];
        const nextPage = Number(data.page ?? targetPage);
        setMessages(nextMessages);
        setTotal(Number(data.total ?? 0));
        setPage(nextPage);
        setPageCount(Number(data.pageCount ?? 1));
        if (nextPage === 1) {
          seenLatestIdRef.current = getLatestMessageId(nextMessages);
          setUnreadCount(0);
        }
      } catch (e) {
        if (!silent) showErrorToast(e?.message ?? getTextByLangRef("loadError"));
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [getTextByLangRef, showErrorToast],
  );

  useEffect(() => {
    setSenderId(getOrCreateSenderId());
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LANG_STORAGE_KEY, uiLang);
    }
    uiLangRef.current = uiLang;
  }, [uiLang]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", theme);
    }
  }, [theme]);

  useEffect(() => {
    const minHeight = 48;
    setIsMobileView(window.innerWidth <= 900);
    const computeMax = () => Math.max(120, Math.floor(window.innerHeight * 0.5));
    const nextMax = computeMax();
    setMaxInputHeight(nextMax);
    setInputHeight((h) => Math.min(nextMax, Math.max(minHeight, h)));

    const onResize = () => {
      setIsMobileView(window.innerWidth <= 900);
      const updatedMax = computeMax();
      setMaxInputHeight(updatedMax);
      setInputHeight((h) => Math.min(updatedMax, Math.max(minHeight, h)));
    };

    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    setPage(1);
    setUnreadCount(0);
    shouldScrollToLatestRef.current = true;
    loadPage(1, room);
  }, [loadPage, room]);

  useEffect(() => {
    if (room !== "project-share") {
      setProjectModalOpen(false);
      setProjectModalClosing(false);
    }
  }, [room]);

  useEffect(() => {
    if (page !== 1 || !messages.length) return;
    if (!shouldScrollToLatestRef.current) return;
    requestAnimationFrame(() => {
      scrollToLatest();
      shouldScrollToLatestRef.current = false;
    });
  }, [messages, page, scrollToLatest]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const pollForUnread = useCallback(async () => {
    try {
      const data = await fetchJson(
        `/api/messages?page=1&limit=${PAGE_SIZE}&room=${encodeURIComponent(room)}`,
        { method: "GET" },
      );
      const nextMessages = Array.isArray(data.messages) ? data.messages : [];
      const latestId = getLatestMessageId(nextMessages);
      const prevLatest = seenLatestIdRef.current;
      if (latestId <= prevLatest) return;

      const wasNearBottom = isNearBottom();
      seenLatestIdRef.current = latestId;
      setTotal(Number(data.total ?? 0));
      setPageCount(Number(data.pageCount ?? 1));
      setMessages((prev) => mergeMessagesKeepHistory(prev, nextMessages));
      if (wasNearBottom) {
        setUnreadCount(0);
        requestAnimationFrame(() => {
          scrollToLatest();
        });
      } else {
        setUnreadCount((prev) => prev + (latestId - prevLatest));
      }
    } catch {
      // Silent poll: keep UI stable on transient network issues.
    }
  }, [isNearBottom, room, scrollToLatest]);

  useEffect(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }

    pollRef.current = setInterval(() => {
      pollForUnread();
    }, 3000);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = null;
    };
  }, [pollForUnread]);

  const sendMessage = useCallback(async () => {
    const messageText = draft.trim();
    if (!messageText) return;

    setIsSending(true);
    shouldScrollToLatestRef.current = true;

    try {
      const data = await fetchJson("/api/messages", {
        method: "POST",
        body: JSON.stringify({ text: messageText, sender: senderId, room }),
      });

      const created = data?.message
        ? {
            id: Number(data.message.id),
            ts: Number(data.message.ts),
            sender: String(data.message.sender ?? senderId),
            text: String(data.message.text ?? messageText),
          }
        : null;

      setDraft("");
      setPage(1);
      setUnreadCount(0);
      if (created) {
        seenLatestIdRef.current = Math.max(
          seenLatestIdRef.current,
          Number(created.id) || 0,
        );
        setMessages((prev) => mergeMessagesKeepHistory(prev, [created]));
        setTotal((prevTotal) => {
          const nextTotal = prevTotal + 1;
          setPageCount(Math.max(1, Math.ceil(nextTotal / PAGE_SIZE)));
          return nextTotal;
        });
      }
      requestAnimationFrame(() => {
        scrollToLatest();
      });
    } catch (e) {
      showErrorToast(e?.message ?? text.sendError);
    } finally {
      setIsSending(false);
    }
  }, [draft, room, scrollToLatest, senderId, showErrorToast, text.sendError]);

  const showUnreadMessages = useCallback(() => {
    setUnreadCount(0);
    requestAnimationFrame(() => {
      scrollToLatest();
    });
  }, [scrollToLatest]);

  const loadOlderMessages = useCallback(async () => {
    if (isLoadingOlder) return;
    if (page >= pageCount) return;

    const nextPage = page + 1;
    setIsLoadingOlder(true);
    try {
      const data = await fetchJson(
        `/api/messages?page=${nextPage}&limit=${PAGE_SIZE}&room=${encodeURIComponent(room)}`,
        { method: "GET" },
      );
      const older = Array.isArray(data.messages) ? data.messages : [];
      setMessages((prev) => mergeMessagesKeepHistory(prev, older));
      setTotal(Number(data.total ?? 0));
      setPageCount(Number(data.pageCount ?? 1));
      setPage(Number(data.page ?? nextPage));
    } catch {
      // Ignore transient errors while loading older history by scroll.
    } finally {
      setIsLoadingOlder(false);
    }
  }, [isLoadingOlder, page, pageCount, room]);

  const handleMessagesScroll = useCallback(() => {
    const el = messagesScrollRef.current;
    if (!el) return;

    if (unreadCount > 0 && isNearBottom()) {
      setUnreadCount(0);
    }
    if (el.scrollTop <= 20) {
      loadOlderMessages();
    }
  }, [isNearBottom, loadOlderMessages, unreadCount]);

  const canSend = useMemo(
    () => draft.trim().length > 0 && !isSending,
    [draft, isSending],
  );

  const toggleLang = useCallback(() => {
    setUiLang((prev) => (prev === "zh" ? "en" : "zh"));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "night" ? "day" : "night"));
  }, []);

  const openProjectModal = useCallback(() => {
    setProjectModalClosing(false);
    setProjectModalOpen(true);
  }, []);

  const closeProjectModal = useCallback(() => {
    setProjectModalClosing(true);
    if (projectModalTimerRef.current) {
      clearTimeout(projectModalTimerRef.current);
      projectModalTimerRef.current = null;
    }
    projectModalTimerRef.current = setTimeout(() => {
      setProjectModalOpen(false);
      setProjectModalClosing(false);
      projectModalTimerRef.current = null;
    }, 220);
  }, []);

  useEffect(() => {
    return () => {
      if (projectModalTimerRef.current) {
        clearTimeout(projectModalTimerRef.current);
        projectModalTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      for (const timers of toastTimersRef.current.values()) {
        for (const timer of timers) {
          clearTimeout(timer);
        }
      }
      toastTimersRef.current.clear();
    };
  }, []);

  const toggleProjectType = useCallback((type) => {
    setProjectForm((prev) => {
      const exists = prev.types.includes(type);
      return {
        ...prev,
        types: exists
          ? prev.types.filter((item) => item !== type)
          : [...prev.types, type],
      };
    });
  }, []);

  const submitProject = useCallback(async () => {
    const name = projectForm.name.trim();
    const tutorialLink = projectForm.tutorialLink.trim();
    const fundingM = projectForm.fundingM.trim();

    if (!name) {
      showErrorToast(text.projectNameRequired);
      return;
    }
    if (projectForm.hasFunding === "yes" && !fundingM) {
      showErrorToast(text.projectFundingRequired);
      return;
    }
    if (!tutorialLink) {
      showErrorToast(text.projectTutorialRequired);
      return;
    }
    if (!projectForm.types.length) {
      showErrorToast(text.projectTypeRequired);
      return;
    }

    const lines = [
      `名称：${name}`,
      `融资：${projectForm.hasFunding === "yes" ? `${fundingM} M` : "无"}`,
      `教程：${tutorialLink}`,
      `类型：${projectForm.types.join("、")}`,
    ];

    setIsSending(true);
    shouldScrollToLatestRef.current = true;

    try {
      const data = await fetchJson("/api/messages", {
        method: "POST",
        body: JSON.stringify({
          text: lines.join("\n"),
          sender: senderId,
          room: "project-share",
        }),
      });

      const created = data?.message
        ? {
            id: Number(data.message.id),
            ts: Number(data.message.ts),
            sender: String(data.message.sender ?? senderId),
            text: String(data.message.text ?? lines.join("\n")),
          }
        : null;

      setProjectForm({
        name: "",
        hasFunding: "no",
        fundingM: "",
        tutorialLink: "",
        types: [],
      });
      closeProjectModal();
      setPage(1);
      setUnreadCount(0);
      if (created) {
        seenLatestIdRef.current = Math.max(
          seenLatestIdRef.current,
          Number(created.id) || 0,
        );
        setMessages((prev) => mergeMessagesKeepHistory(prev, [created]));
        setTotal((prevTotal) => {
          const nextTotal = prevTotal + 1;
          setPageCount(Math.max(1, Math.ceil(nextTotal / PAGE_SIZE)));
          return nextTotal;
        });
      }
      requestAnimationFrame(() => {
        scrollToLatest();
      });
    } catch (e) {
      showErrorToast(e?.message ?? text.publishError);
    } finally {
      setIsSending(false);
    }
  }, [
    closeProjectModal,
    projectForm,
    scrollToLatest,
    senderId,
    showErrorToast,
    text.projectFundingRequired,
    text.projectNameRequired,
    text.projectTutorialRequired,
    text.projectTypeRequired,
    text.publishError,
  ]);

  const startDrag = useCallback(
    (clientY) => {
      dragRef.current.dragging = true;
      dragRef.current.startY = clientY;
      dragRef.current.startHeight = inputHeight;
    },
    [inputHeight],
  );

  const onResizeHandleDown = useCallback(
    (event) => {
      // Works reliably across browsers: mouse drag with window listeners.
      event.preventDefault();
      startDrag(event.clientY);

      const onMove = (moveEvent) => {
        if (!dragRef.current.dragging) return;
        const minHeight = 48;
        const delta = dragRef.current.startY - moveEvent.clientY;
        const next = dragRef.current.startHeight + delta;
        setInputHeight(Math.min(maxInputHeight, Math.max(minHeight, next)));
      };

      const onUp = () => {
        dragRef.current.dragging = false;
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };

      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [maxInputHeight, startDrag],
  );

  return (
    <main className={`tech-stage ${theme === "day" ? "theme-day" : "theme-night"}`}>
      <div className="tech-grid" />
      <div className="tech-scanline" />
      <div className="tech-glow tech-glow-a" />
      <div className="tech-glow tech-glow-b" />

      <section className="relative z-10 mx-auto flex h-full w-full max-w-6xl gap-4 px-4 py-6 sm:py-8">
        <aside className="tech-panel room-sidebar w-48 shrink-0 rounded-2xl border border-cyan-300/20 p-3">
          <p className="mb-3 px-2 text-xs font-mono uppercase tracking-[0.18em] text-cyan-100/70">
            {text.rooms}
          </p>
          <div className="space-y-2">
            {ROOMS.map((item) => {
              const active = room === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`room-item ${active ? "room-item-active" : ""}`}
                  onClick={() => setRoom(item.id)}
                >
                  {item.label[uiLang]}
                </button>
              );
            })}
          </div>
        </aside>

        <div className="tech-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-[30px] border border-cyan-300/25">
          <div className="flex items-center justify-between gap-3 border-b border-cyan-200/15 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-cyan-200/80">
              <span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(74,222,128,0.9)]" />
              <span>{roomLabel(room, uiLang)}</span>
            </div>
            <div className="top-controls">
              <button
                type="button"
                className="top-control-btn"
                onClick={toggleLang}
              >
                {text.langToggle}
              </button>
              <button
                type="button"
                className="top-control-btn top-control-icon-btn"
                onClick={toggleTheme}
                aria-label={uiLang === "zh" ? "切换主题" : "Toggle theme"}
                title={uiLang === "zh" ? "切换主题" : "Toggle theme"}
              >
                <span className="theme-toggle-inner">
                  {theme === "night" ? <MoonIcon /> : <SunIcon />}
                </span>
              </button>
            </div>
          </div>

          <div className="mobile-room-bar border-b border-cyan-200/15 px-4 py-2 sm:px-6">
            {ROOMS.map((item) => {
              const active = room === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`mobile-room-item ${active ? "mobile-room-item-active" : ""}`}
                  onClick={() => setRoom(item.id)}
                >
                  {item.label[uiLang]}
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 min-h-0">
            <div
              ref={messagesScrollRef}
              className="tech-scroll h-full overflow-y-auto px-4 py-5 sm:px-6"
              onScroll={handleMessagesScroll}
            >
              {isLoading ? (
                <p className="font-mono text-sm text-cyan-100/75">{text.syncing}</p>
              ) : messages.length ? (
                <ul className="space-y-3">
                  {messages.map((msg) => {
                    const own = msg.sender === senderId;
                    return (
                      <li
                        key={`${room}-${msg.id}`}
                        className={`flex ${own ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`tech-msg w-fit max-w-[90%] rounded-2xl border px-4 py-3 text-sm sm:max-w-[74%] ${
                            own ? "tech-msg-own" : "tech-msg-peer"
                          }`}
                        >
                          <div className="mb-1.5 flex items-center gap-2 text-[11px] font-mono text-cyan-100/70">
                            <span>{own ? text.you : msg.sender || text.anon}</span>
                            <span className="text-cyan-300/60">|</span>
                            <span>{formatTimestampMs(msg.ts)}</span>
                          </div>
                          <p className="whitespace-pre-wrap break-words text-zinc-100">
                            {msg.text}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="flex h-full items-center justify-center text-center text-cyan-100/75">
                  <div>
                    <p className="font-mono text-sm uppercase tracking-[0.2em]">{text.noMessages}</p>
                    <p className="mt-2 text-sm text-zinc-300">{text.sendFirst}</p>
                  </div>
                </div>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                className="unread-tip-btn"
                onClick={showUnreadMessages}
              >
                {uiLang === "zh"
                  ? `有 ${unreadCount} ${text.unread}`
                  : `${unreadCount} ${text.unread}`}
              </button>
            )}
          </div>

          {room === "project-share" ? (
            <div className="composer-shell border-t border-cyan-200/15 px-4 py-4 sm:px-6">
              <button
                type="button"
                onClick={openProjectModal}
                className="project-add-btn h-12 w-full rounded-xl text-base font-semibold"
              >
                {text.addProject}
              </button>
            </div>
          ) : (
            <div className="composer-shell relative border-t border-cyan-200/15 px-4 py-4 sm:px-6">
              <div className="resize-handle" onMouseDown={onResizeHandleDown} />
              <div className="flex items-end gap-3">
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={280}
                  rows={1}
                  placeholder={isMobileView ? "" : text.inputPlaceholder}
                  className="tech-input min-h-12 w-full rounded-xl border px-4 py-3 text-sm text-zinc-100 outline-none"
                  style={{ height: inputHeight }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      sendMessage();
                      return;
                    }

                    if (event.key === "Tab") {
                      event.preventDefault();
                      const el = event.currentTarget;
                      const start = el.selectionStart;
                      const end = el.selectionEnd;
                      const next = `${draft.slice(0, start)}\n${draft.slice(end)}`;
                      setDraft(next);
                      queueMicrotask(() => {
                        el.selectionStart = el.selectionEnd = start + 1;
                      });
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={sendMessage}
                  disabled={!canSend}
                  className="tech-send-btn h-12 rounded-xl px-6 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isSending ? text.sending : text.send}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {projectModalOpen && (
        <div
          className={`project-modal-overlay ${projectModalClosing ? "project-overlay-exit" : "project-overlay-enter"}`}
          onClick={closeProjectModal}
        >
          <div
            className={`project-modal-shell ${projectModalClosing ? "project-modal-exit" : "project-modal-enter"}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-cyan-50">{text.projectModalTitle}</h3>
              <button
                type="button"
                className="project-modal-close"
                onClick={closeProjectModal}
              >
                {text.close}
              </button>
            </div>

            <div className="space-y-3">
              <label className="project-field">
                <span>{text.projectName}</span>
                <input
                  value={projectForm.name}
                  onChange={(event) =>
                    setProjectForm((prev) => ({ ...prev, name: event.target.value }))
                  }
                  className="project-input"
                  placeholder={text.projectNamePlaceholder}
                />
              </label>

              <div className="project-field">
                <span>{text.hasFunding}</span>
                <div className="project-choice-row">
                  <button
                    type="button"
                    className={`project-choice ${projectForm.hasFunding === "yes" ? "project-choice-active" : ""}`}
                    onClick={() =>
                      setProjectForm((prev) => ({ ...prev, hasFunding: "yes" }))
                    }
                  >
                    {text.yes}
                  </button>
                  <button
                    type="button"
                    className={`project-choice ${projectForm.hasFunding === "no" ? "project-choice-active" : ""}`}
                    onClick={() =>
                      setProjectForm((prev) => ({ ...prev, hasFunding: "no" }))
                    }
                  >
                    {text.no}
                  </button>
                </div>
              </div>

              {projectForm.hasFunding === "yes" && (
                <label className="project-field">
                  <span>{text.fundingM}</span>
                  <div className="project-input-with-unit">
                    <input
                      value={projectForm.fundingM}
                      onChange={(event) =>
                        setProjectForm((prev) => ({
                          ...prev,
                          fundingM: event.target.value.replace(/[^\d.]/g, ""),
                        }))
                      }
                      className="project-input"
                      placeholder={text.fundingPlaceholder}
                    />
                    <span className="project-unit">M</span>
                  </div>
                </label>
              )}

              <label className="project-field">
                <span>{text.tutorial}</span>
                <input
                  value={projectForm.tutorialLink}
                  onChange={(event) =>
                    setProjectForm((prev) => ({
                      ...prev,
                      tutorialLink: event.target.value,
                    }))
                  }
                  className="project-input"
                  placeholder="https://..."
                />
              </label>

              <div className="project-field">
                <span>{text.types}</span>
                <div className="project-types-grid">
                  {PROJECT_TYPES.map((type) => {
                    const active = projectForm.types.includes(type.value);
                    return (
                      <button
                        key={type.value}
                        type="button"
                        className={`project-type-item ${active ? "project-type-item-active" : ""}`}
                        onClick={() => toggleProjectType(type.value)}
                      >
                        {projectTypeLabel(type.value, uiLang)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                className="project-submit-btn"
                onClick={submitProject}
                disabled={isSending}
              >
                {isSending ? text.publishingProject : text.publishProject}
              </button>
            </div>
          </div>
        </div>
      )}

      {mounted &&
        createPortal(
          <div className="toast-stack" aria-live="assertive" aria-atomic="false">
            {toasts.map((toast) => (
              <div
                key={toast.id}
                className={`toast-item ${toast.exiting ? "toast-item-out" : "toast-item-in"}`}
              >
                {toast.message}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </main>
  );
}

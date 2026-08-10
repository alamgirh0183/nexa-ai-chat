import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ImageIcon,
  LibraryBig,
  Mic,
  PanelLeft,
  PencilLine,
  Plus,
  Search,
  Settings,
  Trash2,
  Video,
} from "lucide-react";

import logo from "@/assets/spark-logo.png";
import { cn } from "@/lib/utils";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  PromptInputButton,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import {
  createChat,
  loadChats,
  newId,
  saveChats,
  sendToWorkflow,
  titleFrom,
  type Chat,
} from "@/lib/chat-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nexa AI — Chat with your automation workflow" },
      {
        name: "description",
        content:
          "A fast, focused chat interface that sends your messages to your own automation workflow and streams the answer back.",
      },
      { property: "og:title", content: "Nexa AI — Chat with your automation workflow" },
      {
        property: "og:description",
        content:
          "A fast, focused chat interface wired to your own automation workflow endpoint.",
      },
    ],
  }),
  component: Index,
});

const NAV = [
  { label: "New chat", icon: PencilLine, action: "new" as const },
  { label: "Search chats", icon: Search, action: "search" as const },
  { label: "Images", icon: ImageIcon, action: "none" as const },
  { label: "Videos", icon: Video, action: "none" as const },
  { label: "Library", icon: LibraryBig, action: "none" as const },
];

function Index() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [pending, setPending] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    const stored = loadChats();
    if (stored.length) {
      setChats(stored);
      setActiveId(stored[0]!.id);
    } else {
      const chat = createChat();
      setChats([chat]);
      setActiveId(chat.id);
    }
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (hydrated.current) saveChats(chats);
  }, [chats]);

  const active = useMemo(
    () => chats.find((c) => c.id === activeId) ?? null,
    [chats, activeId],
  );

  const visibleChats = useMemo(() => {
    if (!query.trim()) return chats;
    const q = query.toLowerCase();
    return chats.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [chats, query]);

  const startNewChat = () => {
    const existingEmpty = chats.find((c) => c.messages.length === 0);
    if (existingEmpty) {
      setActiveId(existingEmpty.id);
      return;
    }
    const chat = createChat();
    setChats((prev) => [chat, ...prev]);
    setActiveId(chat.id);
  };

  const deleteChat = (id: string) => {
    setChats((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (next.length === 0) {
        const chat = createChat();
        setActiveId(chat.id);
        return [chat];
      }
      if (id === activeId) setActiveId(next[0]!.id);
      return next;
    });
  };

  const handleSend = async (text: string) => {
    const message = text.trim();
    if (!message || pending || !active) return;
    const chatId = active.id;
    const userMsg = { id: newId(), role: "user" as const, content: message };

    setChats((prev) =>
      prev.map((c) =>
        c.id === chatId
          ? {
              ...c,
              title: c.messages.length === 0 ? titleFrom(message) : c.title,
              messages: [...c.messages, userMsg],
            }
          : c,
      ),
    );
    setPending(true);

    try {
      const reply = await sendToWorkflow({ message });
      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                messages: [
                  ...c.messages,
                  { id: newId(), role: "assistant" as const, content: reply },
                ],
              }
            : c,
        ),
      );
    } catch (error) {
      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                messages: [
                  ...c.messages,
                  {
                    id: newId(),
                    role: "assistant" as const,
                    error: true,
                    content:
                      error instanceof Error
                        ? `Couldn't reach the workflow: ${error.message}`
                        : "Couldn't reach the workflow.",
                  },
                ],
              }
            : c,
        ),
      );
    } finally {
      setPending(false);
    }
  };

  const isEmpty = !active || active.messages.length === 0;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      <aside
        className={cn(
          "flex h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-300",
          sidebarOpen ? "w-72" : "w-16",
        )}
      >
        <div className="flex items-center justify-between px-3 py-4">
          <div className="flex min-w-0 items-center gap-2">
            <img src={logo} alt="Nexa AI logo" width={28} height={28} className="size-7" />
            {sidebarOpen && (
              <span className="truncate text-lg font-semibold tracking-tight">Nexa</span>
            )}
          </div>
          <button
            aria-label="Toggle sidebar"
            onClick={() => setSidebarOpen((v) => !v)}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <PanelLeft className="size-4" />
          </button>
        </div>

        <nav className="space-y-1 px-2">
          {NAV.map(({ label, icon: Icon, action }) => (
            <button
              key={label}
              onClick={() => {
                if (action === "new") startNewChat();
                if (action === "search") setSearching((v) => !v);
              }}
              className={cn(
                "flex w-full items-center gap-3 rounded-full px-3 py-2 text-sm text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                label === "New chat" && "bg-sidebar-accent text-sidebar-accent-foreground",
                !sidebarOpen && "justify-center px-0",
              )}
            >
              <Icon className="size-4 shrink-0" />
              {sidebarOpen && <span className="truncate">{label}</span>}
            </button>
          ))}
        </nav>

        {sidebarOpen && (
          <>
            {searching && (
              <div className="px-4 pt-4">
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter chats…"
                  className="w-full rounded-full border border-sidebar-border bg-background/60 px-3 py-1.5 text-sm outline-none placeholder:text-muted-foreground focus:border-ring"
                />
              </div>
            )}
            <div className="px-4 pt-6 text-xs font-medium text-muted-foreground">Recents</div>
            <div className="mt-2 flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
              {visibleChats.map((chat) => (
                <div
                  key={chat.id}
                  className={cn(
                    "group flex items-center gap-2 rounded-full px-3 py-2 text-sm transition-colors",
                    chat.id === activeId
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60",
                  )}
                >
                  <button
                    onClick={() => setActiveId(chat.id)}
                    className="min-w-0 flex-1 truncate text-left"
                  >
                    {chat.title}
                  </button>
                  <button
                    aria-label={`Delete ${chat.title}`}
                    onClick={() => deleteChat(chat.id)}
                    className="opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
              ))}
              {visibleChats.length === 0 && (
                <p className="px-3 py-2 text-sm text-muted-foreground">No matching chats.</p>
              )}
            </div>
          </>
        )}

        <div className="mt-auto flex items-center gap-3 border-t border-sidebar-border px-3 py-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
            N
          </span>
          {sidebarOpen && (
            <>
              <span className="min-w-0 flex-1 truncate text-sm">Workflow user</span>
              <Settings className="size-4 text-muted-foreground" />
            </>
          )}
        </div>
      </aside>

      <main className="relative flex min-w-0 flex-1 flex-col">
        <div className="pointer-events-none absolute inset-0 chat-glow" aria-hidden />

        <header className="relative z-10 flex items-center justify-end gap-3 px-6 py-4">
          <button className="inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition-colors hover:bg-accent">
            <Plus className="size-4" /> Connected workflow
          </button>
        </header>

        {isEmpty ? (
          <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4">
            <h1 className="text-brand-gradient text-4xl font-normal tracking-tight md:text-5xl">
              Ready when you are
            </h1>
            <div className="mt-10 w-full max-w-3xl">
              <Composer onSend={handleSend} pending={pending} />
            </div>
          </div>
        ) : (
          <>
            <Conversation className="relative z-10 flex-1">
              <ConversationContent className="mx-auto w-full max-w-3xl gap-6 pb-6">
                {active.messages.map((m) => (
                  <Message key={m.id} from={m.role}>
                    <MessageContent
                      className={cn(m.error && "text-destructive")}
                    >
                      <MessageResponse>{m.content}</MessageResponse>
                    </MessageContent>
                  </Message>
                ))}
                {pending && (
                  <Message from="assistant">
                    <MessageContent>
                      <Shimmer>Thinking…</Shimmer>
                    </MessageContent>
                  </Message>
                )}
              </ConversationContent>
              <ConversationScrollButton />
            </Conversation>
            <div className="relative z-10 mx-auto w-full max-w-3xl px-4 pb-6">
              <Composer onSend={handleSend} pending={pending} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function Composer({
  onSend,
  pending,
}: {
  onSend: (text: string) => void;
  pending: boolean;
}) {
  const [text, setText] = useState("");

  return (
    <PromptInput
      className="rounded-3xl border-border bg-card/90 shadow-lg backdrop-blur"
      onSubmit={(_message, event) => {
        event.preventDefault();
        if (!text.trim() || pending) return;
        onSend(text);
        setText("");
      }}
    >
      <PromptInputTextarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Ask anything"
        className="min-h-14"
      />
      <PromptInputFooter className="justify-between">
        <PromptInputTools>
          <PromptInputButton disabled aria-label="Voice input">
            <Mic className="size-4" />
          </PromptInputButton>
        </PromptInputTools>
        <PromptInputSubmit
          {...(pending ? { status: "submitted" as const } : {})}
          disabled={pending || !text.trim()}
        />
      </PromptInputFooter>
    </PromptInput>
  );
}

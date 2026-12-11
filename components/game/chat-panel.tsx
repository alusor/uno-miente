"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Lock, Send } from "lucide-react";
import { sendChat } from "@/lib/game/api";
import type { ChatMessage, PublicCase, Teammate } from "@/lib/game/types";
import { cn } from "@/lib/utils";

type Pending = { tempId: string; content: string; afterId: number; to: string };

async function readError(err: unknown): Promise<string> {
  const fallback = "La línea se cortó. Intenta de nuevo, detective.";
  if (!err || typeof err !== "object") return fallback;
  const ctx = (err as { context?: unknown }).context;
  if (ctx && typeof (ctx as Response).clone === "function") {
    try {
      const body = await (ctx as Response).clone().json();
      // Edge Functions reply { error: { code, message } }
      const msg = body?.error?.message ?? body?.error ?? body?.message;
      if (typeof msg === "string" && msg.trim()) return msg;
    } catch {
      try {
        const text = await (ctx as Response).clone().text();
        if (text.trim()) return text.slice(0, 200);
      } catch {
        /* ignore */
      }
    }
  }
  return fallback;
}

/** Narrator line with a light typewriter reveal (only for lines that arrive live). */
function Typewriter({ text, animate }: { text: string; animate: boolean }) {
  const [count, setCount] = useState(animate ? 0 : text.length);
  useEffect(() => {
    if (!animate) return;
    const step = Math.max(1, Math.ceil(text.length / 120));
    const id = setInterval(() => {
      setCount((c) => {
        const next = Math.min(text.length, c + step);
        if (next >= text.length) clearInterval(id);
        return next;
      });
    }, 22);
    return () => clearInterval(id);
  }, [animate, text]);
  const done = count >= text.length;
  return (
    <>
      {text.slice(0, count)}
      {!done && <span className="ml-0.5 inline-block w-2 animate-pulse">▍</span>}
    </>
  );
}

function Avatar({ mate, size = "md" }: { mate?: Teammate; size?: "sm" | "md" }) {
  const color = mate?.color ?? "#8f877a";
  const [imgFailed, setImgFailed] = useState(false);
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-[var(--noir-bg)]",
        size === "md" ? "h-9 w-9 text-lg" : "h-6 w-6 text-xs",
      )}
      style={{ borderColor: color, boxShadow: `0 0 12px ${color}33` }}
      aria-hidden
    >
      {mate?.image_url && !imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={mate.image_url}
          alt=""
          className="h-full w-full object-cover grayscale"
          onError={() => setImgFailed(true)}
        />
      ) : (
        (mate?.emoji ?? "🕵️")
      )}
    </div>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1">
      {[0, 150, 300].map((d) => (
        <span
          key={d}
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--noir-muted)]"
          style={{ animationDelay: `${d}ms` }}
        />
      ))}
    </span>
  );
}

export function ChatPanel({
  gameId,
  gameCase,
  messages,
  onMessages,
  draft,
  onDraftChange,
  disabled,
  inputRef,
}: {
  gameId: string;
  gameCase: PublicCase;
  messages: ChatMessage[];
  onMessages: (m: ChatMessage[]) => void;
  draft: string;
  onDraftChange: (v: string) => void;
  disabled?: boolean;
  inputRef?: RefObject<HTMLTextAreaElement | null>;
}) {
  const [to, setTo] = useState<string>("all");
  const [pending, setPending] = useState<Pending[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Lines that existed on first render are shown instantly; later narrator lines type out.
  const [initialMaxId] = useState(() => messages.at(-1)?.id ?? 0);

  const mates = useMemo(() => {
    const map = new Map<string, Teammate>();
    for (const t of gameCase.teammates) map.set(t.id, t);
    return map;
  }, [gameCase.teammates]);

  // Optimistic bubbles disappear once the real player row arrives (via Realtime or response).
  const visiblePending = useMemo(
    () =>
      pending.filter(
        (p) =>
          !messages.some(
            (m) => m.author === "player" && m.id > p.afterId && m.content === p.content,
          ),
      ),
    [pending, messages],
  );

  // Who is "typing": addressed teammates that haven't replied since the latest send.
  const typing = useMemo(() => {
    if (!sending || pending.length === 0) return [] as Teammate[];
    const last = pending[pending.length - 1];
    const targets = last.to === "all" ? gameCase.teammates : gameCase.teammates.filter((t) => t.id === last.to);
    return targets.filter(
      (t) => !messages.some((m) => m.author === t.id && m.id > last.afterId),
    );
  }, [sending, pending, messages, gameCase.teammates]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length, visiblePending.length, typing.length]);

  async function handleSend() {
    const content = draft.trim();
    if (!content || sending || disabled) return;
    const afterId = messages.at(-1)?.id ?? 0;
    const p: Pending = { tempId: `tmp-${Date.now()}`, content, afterId, to };
    setPending((prev) => [...prev, p]);
    setSending(true);
    setError(null);
    onDraftChange("");
    try {
      const res = await sendChat({ game_id: gameId, content, to });
      if (res?.messages?.length) onMessages(res.messages);
    } catch (err) {
      setPending((prev) => prev.filter((x) => x.tempId !== p.tempId));
      onDraftChange(content);
      setError(await readError(err));
    } finally {
      setSending(false);
    }
  }

  const recipientName = to === "all" ? "todo el equipo" : (mates.get(to)?.name ?? "el equipo");

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--noir-bg)]/60">
      {/* Messages */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-5 md:px-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-1">
          {messages.length === 0 && visiblePending.length === 0 && (
            <p className="py-10 text-center font-mono text-sm italic text-[var(--noir-muted)]">
              La sala de interrogatorios está en silencio. Rompe el hielo.
            </p>
          )}

          {messages.map((m, i) => {
            const prev = messages[i - 1];
            const grouped = prev && prev.author === m.author;

            if (m.author === "narrator") {
              return (
                <div key={m.id} className="my-4 flex justify-center px-2 duration-500 animate-in fade-in">
                  <p className="max-w-xl border-y border-[var(--noir-line)] py-3 text-center font-mono text-[13px] italic leading-relaxed text-[var(--noir-muted)]">
                    <Typewriter text={m.content} animate={m.id > initialMaxId} />
                  </p>
                </div>
              );
            }

            if (m.author === "player") {
              return (
                <div key={m.id} className={cn("flex justify-end", grouped ? "mt-1" : "mt-3")}>
                  <PlayerBubble content={m.content} />
                </div>
              );
            }

            const mate = mates.get(m.author);
            const color = mate?.color ?? "#8f877a";
            return (
              <div
                key={m.id}
                className={cn("flex items-end gap-2 duration-300 animate-in fade-in slide-in-from-left-2", grouped ? "mt-1" : "mt-3")}
              >
                <div className="w-9 shrink-0">{!grouped && <Avatar mate={mate} />}</div>
                <div className="flex min-w-0 max-w-[80%] flex-col">
                  {!grouped && (
                    <span className="mb-1 ml-1 font-mono text-[11px] uppercase tracking-wider" style={{ color }}>
                      {mate?.name ?? m.author}
                    </span>
                  )}
                  <div
                    className="whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm border border-[var(--noir-line)] bg-[var(--noir-panel)] px-4 py-2.5 text-[15px] leading-relaxed"
                    style={{ borderLeftColor: color, borderLeftWidth: 3 }}
                  >
                    {m.content}
                  </div>
                </div>
              </div>
            );
          })}

          {visiblePending.map((p) => (
            <div key={p.tempId} className="mt-3 flex justify-end opacity-70">
              <PlayerBubble content={p.content} />
            </div>
          ))}

          {typing.length > 0 && (
            <div className="mt-3 flex items-center gap-2 pl-1 text-sm text-[var(--noir-muted)]">
              <div className="flex -space-x-2">
                {typing.map((t) => (
                  <Avatar key={t.id} mate={t} size="sm" />
                ))}
              </div>
              <span className="font-mono text-xs italic">
                {typing.length === 1
                  ? `${typing[0].name} está escribiendo`
                  : `${typing.map((t) => t.name).join(", ")} están escribiendo`}
              </span>
              <TypingDots />
            </div>
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-[var(--noir-line)] bg-[var(--noir-panel)] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:px-6">
        <div className="mx-auto max-w-3xl">
          {disabled ? (
            <p className="flex items-center justify-center gap-2 py-3 font-mono text-xs uppercase tracking-widest text-[var(--noir-muted)]">
              <Lock className="h-3.5 w-3.5" aria-hidden /> El caso está cerrado. El equipo ya no responde.
            </p>
          ) : (
            <>
              <div className="mb-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
                <Chip active={to === "all"} onClick={() => setTo("all")} color="#c8a35a">
                  👥 Todos
                </Chip>
                {gameCase.teammates.map((t) => (
                  <Chip key={t.id} active={to === t.id} onClick={() => setTo(t.id)} color={t.color}>
                    {t.emoji} {t.name}
                  </Chip>
                ))}
              </div>

              {error && (
                <p
                  role="alert"
                  className="mb-2 rounded-sm border border-[var(--noir-blood)]/50 bg-[var(--noir-blood)]/10 px-3 py-2 text-sm text-[#f0b4ae]"
                >
                  {error}
                </p>
              )}

              <form
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
              >
                <textarea
                  ref={inputRef}
                  value={draft}
                  onChange={(e) => onDraftChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  rows={1}
                  maxLength={500}
                  placeholder={`Pregúntale a ${recipientName}…`}
                  className="max-h-32 min-h-[44px] flex-1 resize-none rounded-sm border border-[var(--noir-line)] bg-[var(--noir-bg)] px-3 py-2.5 text-[16px] text-[var(--noir-text)] placeholder:text-[var(--noir-muted)] focus:border-[var(--noir-brass)] focus:outline-none md:text-[15px]"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="Enviar"
                  className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-sm bg-[var(--noir-brass)] text-[var(--noir-ink)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-4 w-4" aria-hidden />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function PlayerBubble({ content }: { content: string }) {
  return (
    <div className="max-w-[80%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-[var(--noir-brass)] px-4 py-2.5 text-[15px] leading-relaxed text-[var(--noir-ink)] shadow-[0_2px_12px_rgba(200,163,90,0.15)] duration-300 animate-in fade-in slide-in-from-right-2">
      {content}
    </div>
  );
}

function Chip({
  active,
  onClick,
  color,
  children,
}: {
  active: boolean;
  onClick: () => void;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs transition-colors",
        active ? "text-[var(--noir-ink)]" : "border-[var(--noir-line)] text-[var(--noir-muted)] hover:text-[var(--noir-text)]",
      )}
      style={active ? { backgroundColor: color, borderColor: color } : undefined}
    >
      {children}
    </button>
  );
}

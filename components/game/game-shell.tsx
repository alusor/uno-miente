"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Clock, FolderOpen, Gavel, Users } from "lucide-react";
import type { AccuseResponse, ChatMessage, Game, PublicCase } from "@/lib/game/types";
import { CaseFile } from "@/components/game/case-file";
import { AccuseDialog } from "@/components/game/accuse-dialog";
import { RevealScene } from "@/components/game/reveal-scene";
import { ChatPanel } from "@/components/game/chat-panel";
import { cn } from "@/lib/utils";

type Tab = "expediente" | "equipo";

function formatElapsed(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function useElapsed(startedAt: string, endedAt: string | null) {
  const [label, setLabel] = useState("--:--");
  useEffect(() => {
    const start = new Date(startedAt).getTime();
    const tick = () => {
      const end = endedAt ? new Date(endedAt).getTime() : Date.now();
      setLabel(formatElapsed(end - start));
    };
    tick();
    if (endedAt) return;
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [startedAt, endedAt]);
  return label;
}

export function GameShell({
  gameId,
  gameCase,
  initialGame,
  messages,
  onMessages,
}: {
  gameId: string;
  gameCase: PublicCase;
  initialGame: Game;
  messages: ChatMessage[];
  onMessages: (m: ChatMessage[]) => void;
}) {
  const [game, setGame] = useState<Game>(initialGame);
  const [tab, setTab] = useState<Tab>("equipo");
  const [draft, setDraft] = useState("");
  const [accuseOpen, setAccuseOpen] = useState(false);
  const [result, setResult] = useState<AccuseResponse | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const ended = Boolean(game.ended_at);
  const elapsed = useElapsed(game.started_at, game.ended_at);

  const handleAskAbout = useCallback((text: string) => {
    setDraft(text);
    setTab("equipo");
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }, []);

  const handleResult = useCallback((r: AccuseResponse) => {
    setGame(r.game);
    setResult(r);
    setAccuseOpen(false);
  }, []);

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-[var(--noir-bg)] text-[var(--noir-text)]">
      {/* atmosphere: lamp glow + grain-ish vignette */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(200,163,90,0.07),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(0,0,0,0.6),transparent_70%)]"
      />

      {/* Header */}
      <header className="relative z-10 flex items-center gap-3 border-b border-[var(--noir-line)] bg-[var(--noir-panel)]/90 px-4 py-3 backdrop-blur md:px-6">
        {/* festive string lights along the bottom edge */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -bottom-[3px] flex justify-around px-3"
        >
          {Array.from({ length: 18 }, (_, i) => {
            const c = ["#b3261e", "#c8a35a", "#2f7d4f"][i % 3];
            return (
              <span
                key={i}
                className="h-1.5 w-1.5 animate-pulse rounded-full"
                style={{
                  backgroundColor: c,
                  boxShadow: `0 0 6px 1px ${c}`,
                  animationDelay: `${(i % 5) * 350}ms`,
                  animationDuration: "2.4s",
                }}
              />
            );
          })}
        </div>
        <Link
          href="/"
          className="hidden font-mono text-[10px] uppercase tracking-[0.35em] text-[var(--noir-blood)] hover:text-[var(--noir-brass)] sm:block"
        >
          Uno Miente
        </Link>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[var(--noir-muted)]">
            Robo de tokens · CDMX
          </p>
          <h1 className="truncate font-serif text-lg leading-tight md:text-xl">{gameCase.title}</h1>
        </div>
        <div
          className="flex items-center gap-1.5 rounded-sm border border-[var(--noir-line)] px-2.5 py-1.5 font-mono text-sm tabular-nums text-[var(--noir-brass)]"
          title="Tiempo en el caso"
        >
          <Clock className="h-3.5 w-3.5" aria-hidden />
          {elapsed}
        </div>
        <button
          type="button"
          onClick={() => setAccuseOpen(true)}
          disabled={ended}
          className="group flex items-center gap-2 rounded-sm bg-[var(--noir-blood)] px-3 py-2 font-mono text-sm font-bold uppercase tracking-widest text-white shadow-[0_0_20px_rgba(179,38,30,0.35)] transition hover:brightness-110 hover:shadow-[0_0_28px_rgba(179,38,30,0.55)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none md:px-5"
        >
          <Gavel className="h-4 w-4 transition-transform group-hover:-rotate-12" aria-hidden />
          Acusar
        </button>
      </header>

      {ended && (
        <div className="relative z-10 border-b border-[var(--noir-blood)]/40 bg-[var(--noir-blood)]/15 px-4 py-2 text-center font-mono text-xs uppercase tracking-[0.25em] text-[var(--noir-text)]">
          Caso cerrado — puntaje {game.score ?? 0}
        </div>
      )}

      {/* Mobile tabs */}
      <nav className="relative z-10 flex border-b border-[var(--noir-line)] bg-[var(--noir-panel)] md:hidden">
        {(
          [
            { id: "expediente", label: "Expediente", Icon: FolderOpen },
            { id: "equipo", label: "Equipo", Icon: Users },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 border-b-2 py-2.5 font-mono text-xs uppercase tracking-widest transition-colors",
              tab === id
                ? "border-[var(--noir-brass)] text-[var(--noir-brass)]"
                : "border-transparent text-[var(--noir-muted)]",
            )}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </button>
        ))}
      </nav>

      {/* Body */}
      <div className="relative z-10 flex min-h-0 flex-1">
        <aside
          className={cn(
            "min-h-0 w-full flex-col overflow-y-auto border-r border-[var(--noir-line)] md:flex md:w-[42%] lg:w-[38%] xl:w-[34%]",
            tab === "expediente" ? "flex" : "hidden",
          )}
        >
          <CaseFile gameCase={gameCase} onAskAbout={ended ? undefined : handleAskAbout} />
        </aside>
        <section
          className={cn(
            "min-h-0 min-w-0 flex-1 flex-col md:flex",
            tab === "equipo" ? "flex" : "hidden",
          )}
        >
          <ChatPanel
            gameId={gameId}
            gameCase={gameCase}
            messages={messages}
            onMessages={onMessages}
            draft={draft}
            onDraftChange={setDraft}
            disabled={ended}
            inputRef={inputRef}
          />
        </section>
      </div>

      <AccuseDialog
        open={accuseOpen}
        onOpenChange={setAccuseOpen}
        gameCase={gameCase}
        gameId={gameId}
        onResult={handleResult}
      />

      {result && <RevealScene gameCase={gameCase} result={result} />}
    </div>
  );
}

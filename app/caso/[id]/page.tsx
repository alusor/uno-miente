"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ensureSession, subscribeToMessages } from "@/lib/game/api";
import type { ChatMessage, Game, PublicCase } from "@/lib/game/types";
import { GameShell } from "@/components/game/game-shell";

type LoadState =
  | { status: "loading" }
  | { status: "error"; reason: "not-found" | "failed" }
  | { status: "ready"; game: Game; gameCase: PublicCase };

function mergeById(prev: ChatMessage[], incoming: ChatMessage[]) {
  if (incoming.length === 0) return prev;
  const map = new Map<number, ChatMessage>();
  for (const m of prev) map.set(m.id, m);
  for (const m of incoming) map.set(m.id, m);
  return Array.from(map.values()).sort((a, b) => a.id - b.id);
}

function CasoPageInner() {
  const params = useParams<{ id: string }>();
  const gameId = params?.id ?? "";
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const addMessages = useCallback((incoming: ChatMessage[]) => {
    setMessages((prev) => mergeById(prev, incoming));
  }, []);

  useEffect(() => {
    if (!gameId) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      try {
        await ensureSession();
        if (cancelled) return;

        // Subscribe first so nothing slips between the initial fetch and Realtime.
        unsubscribe = subscribeToMessages(gameId, (m) => {
          if (!cancelled) addMessages([m]);
        });

        const supabase = createClient();
        const { data: game, error: gameError } = await supabase
          .from("games")
          .select(
            "id,case_id,player_name,started_at,ended_at,accused_suspect_id,accused_traitor_id,solved_culprit,caught_traitor,score",
          )
          .eq("id", gameId)
          .maybeSingle();

        if (cancelled) return;
        if (gameError || !game) {
          setState({ status: "error", reason: "not-found" });
          return;
        }

        const [caseRes, msgRes] = await Promise.all([
          supabase
            .from("cases")
            .select("id,title,setting,intro,victim,suspects,evidence,teammates")
            .eq("id", game.case_id)
            .maybeSingle(),
          supabase
            .from("messages")
            .select("id,game_id,author,content,created_at")
            .eq("game_id", gameId)
            .order("id", { ascending: true }),
        ]);

        if (cancelled) return;
        if (caseRes.error || !caseRes.data) {
          setState({ status: "error", reason: "not-found" });
          return;
        }

        addMessages((msgRes.data ?? []) as ChatMessage[]);
        setState({
          status: "ready",
          game: game as Game,
          gameCase: caseRes.data as unknown as PublicCase,
        });
      } catch {
        if (!cancelled) setState({ status: "error", reason: "failed" });
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [gameId, addMessages]);

  if (state.status === "loading") return <NoirLoading />;
  if (state.status === "error") return <NoirError reason={state.reason} />;

  return (
    <GameShell
      gameId={gameId}
      gameCase={state.gameCase}
      initialGame={state.game}
      messages={messages}
      onMessages={addMessages}
    />
  );
}

function NoirLoading() {
  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-4 bg-[var(--noir-bg)] text-[var(--noir-text)]">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--noir-line)] border-t-[var(--noir-brass)]" />
      <p className="font-mono text-sm italic tracking-wide text-[var(--noir-muted)]">
        Abriendo el expediente…
      </p>
    </main>
  );
}

function NoirError({ reason }: { reason: "not-found" | "failed" }) {
  return (
    <main className="relative flex h-dvh items-center justify-center overflow-hidden bg-[var(--noir-bg)] px-6 text-[var(--noir-text)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(200,163,90,0.08),transparent_60%)]"
      />
      <div className="relative max-w-md border border-[var(--noir-line)] bg-[var(--noir-panel)] p-8 text-center shadow-2xl">
        <p className="mb-2 font-mono text-xs uppercase tracking-[0.3em] text-[var(--noir-blood)]">
          {reason === "not-found" ? "Expediente no encontrado" : "Línea cortada"}
        </p>
        <h1 className="mb-4 font-serif text-2xl">
          {reason === "not-found"
            ? "Este caso no existe… o no es tuyo."
            : "Algo salió mal en la comisaría."}
        </h1>
        <p className="mb-6 text-sm leading-relaxed text-[var(--noir-muted)]">
          {reason === "not-found"
            ? "Revisamos los archivos dos veces, detective. Nadie recuerda haberte asignado esta investigación."
            : "No pudimos abrir el expediente. Intenta de nuevo en un momento."}
        </p>
        <Link
          href="/"
          className="inline-block border border-[var(--noir-brass)] px-5 py-2 font-mono text-sm uppercase tracking-widest text-[var(--noir-brass)] transition-colors hover:bg-[var(--noir-brass)] hover:text-[var(--noir-ink)]"
        >
          Volver a la comisaría
        </Link>
      </div>
    </main>
  );
}

export default function CasoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--noir-bg)] font-mono text-[var(--noir-muted)]">
          Abriendo el expediente…
        </div>
      }
    >
      <CasoPageInner />
    </Suspense>
  );
}

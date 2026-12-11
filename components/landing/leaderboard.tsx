"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Row = {
  id: string;
  player_name: string | null;
  score: number | null;
  solved_culprit: boolean | null;
  caught_traitor: boolean | null;
  seconds: number | null;
  case_title: string | null;
  ended_at: string | null;
};

function fmtTime(s: number | null) {
  if (s == null || !Number.isFinite(s)) return "—";
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function Leaderboard() {
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("leaderboard")
          .select("*")
          .order("score", { ascending: false, nullsFirst: false })
          .limit(10);
        if (error) throw error;
        if (alive) setRows((data as Row[] | null) ?? []);
      } catch (err) {
        console.warn("leaderboard unavailable", err);
        if (alive) setRows([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="mx-auto w-full max-w-6xl px-5 pb-16" aria-labelledby="ranking">
      <div className="flex items-end justify-between gap-4">
        <h2 id="ranking" className="um-display text-3xl font-black sm:text-4xl">
          Ranking de detectives
        </h2>
        <span className="um-type hidden text-xs uppercase tracking-widest text-[var(--noir-muted)] sm:block">
          Top 10 · casos cerrados
        </span>
      </div>

      <div className="mt-6 overflow-hidden rounded-sm border border-[var(--noir-line)] bg-[var(--noir-panel)]">
        {rows === null ? (
          <ul aria-busy="true">
            {Array.from({ length: 3 }).map((_, i) => (
              <li key={i} className="flex items-center gap-3 border-b border-[var(--noir-line)] px-4 py-3 last:border-0">
                <span className="h-4 w-6 animate-pulse rounded bg-[var(--noir-line)]" />
                <span className="h-4 flex-1 animate-pulse rounded bg-[var(--noir-line)]" />
                <span className="h-4 w-12 animate-pulse rounded bg-[var(--noir-line)]" />
              </li>
            ))}
          </ul>
        ) : rows.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="um-display text-xl font-bold">Aún nadie ha cerrado un caso</p>
            <p className="um-type mt-2 text-sm text-[var(--noir-muted)]">
              El primer nombre en esta lista puede ser el tuyo.
            </p>
          </div>
        ) : (
          <ol>
            {rows.map((r, i) => (
              <li
                key={r.id ?? i}
                className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 border-b border-[var(--noir-line)] px-4 py-3 last:border-0 sm:grid-cols-[2.5rem_1fr_auto_auto_4rem]"
              >
                <span
                  className={`um-display text-lg font-black ${i === 0 ? "text-[var(--noir-brass)]" : "text-[var(--noir-muted)]"}`}
                >
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <div className="truncate font-semibold">{r.player_name?.trim() || "Detective anónimo"}</div>
                  <div className="um-type truncate text-xs text-[var(--noir-muted)]">{r.case_title ?? "Caso sin título"}</div>
                </div>
                <div className="hidden items-center gap-2 text-xs sm:flex">
                  <Badge ok={!!r.solved_culprit} label="Ladrón" />
                  <Badge ok={!!r.caught_traitor} label="Traidor" />
                </div>
                <span className="um-type hidden text-sm text-[var(--noir-muted)] sm:block">{fmtTime(r.seconds)}</span>
                <span className="um-display text-right text-lg font-black text-[var(--noir-brass)]">{r.score ?? 0}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

function Badge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 ${
        ok
          ? "border-[color:color-mix(in_srgb,var(--noir-brass)_50%,transparent)] text-[var(--noir-brass)]"
          : "border-[var(--noir-line)] text-[var(--noir-muted)] line-through"
      }`}
    >
      {ok ? <Check className="h-3 w-3" aria-hidden /> : <X className="h-3 w-3" aria-hidden />}
      {label}
    </span>
  );
}

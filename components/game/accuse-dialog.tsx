"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Gavel, Loader2, X } from "lucide-react";
import { accuse } from "@/lib/game/api";
import type { AccuseResponse, PublicCase } from "@/lib/game/types";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  gameCase: PublicCase;
  gameId: string;
  onResult: (r: AccuseResponse) => void;
};

export function AccuseDialog({ open, onOpenChange, gameCase, gameId, onResult }: Props) {
  const [step, setStep] = useState<1 | 2>(1);
  const [suspectId, setSuspectId] = useState<string | null>(null);
  const [traitorId, setTraitorId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (loading) return;
    onOpenChange(false);
    setStep(1);
    setSuspectId(null);
    setTraitorId(null);
    setError(null);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, loading, onOpenChange]);

  if (!open) return null;

  const submit = async () => {
    if (!suspectId || !traitorId || loading) return;
    setLoading(true);
    setError(null);
    try {
      const result = await accuse({ game_id: gameId, suspect_id: suspectId, traitor_id: traitorId });
      setLoading(false);
      onResult(result);
      onOpenChange(false);
      setStep(1);
      setSuspectId(null);
      setTraitorId(null);
    } catch (e) {
      setLoading(false);
      setError(
        e instanceof Error && e.message
          ? `No se pudo cerrar el caso: ${e.message}`
          : "No se pudo cerrar el caso. Intenta de nuevo.",
      );
    }
  };

  const suspect = gameCase.suspects.find((s) => s.id === suspectId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="accuse-title"
        className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-xl border border-[var(--noir-line)] bg-[var(--noir-panel)] text-[var(--noir-text)] shadow-2xl sm:rounded-xl"
        style={{ animation: "um-accuse-in 220ms ease-out" }}
      >
        <style>{`@keyframes um-accuse-in{from{opacity:0;transform:translateY(16px) scale(.98)}to{opacity:1;transform:none}}`}</style>

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--noir-line)] px-5 py-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.25em] text-[var(--noir-brass)]">
              Acusación formal · Paso {step} de 2
            </p>
            <h2 id="accuse-title" className="mt-1 font-serif text-xl sm:text-2xl">
              {step === 1 ? "¿Quién se robó los tokens?" : "¿Quién del equipo te mintió?"}
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={loading}
            aria-label="Cerrar"
            className="rounded-md p-1.5 text-[var(--noir-muted)] transition hover:bg-white/5 hover:text-[var(--noir-text)] disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[var(--noir-brass)]" />
              <p className="font-serif text-lg italic text-[var(--noir-text)]">
                El director revisa el expediente…
              </p>
            </div>
          ) : step === 1 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {gameCase.suspects.map((s) => {
                const selected = s.id === suspectId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSuspectId(s.id)}
                    aria-pressed={selected}
                    className={cn(
                      "group relative rounded-lg border p-4 text-left transition",
                      selected
                        ? "border-[var(--noir-blood)] bg-[color:color-mix(in_srgb,var(--noir-blood)_10%,transparent)] ring-1 ring-[var(--noir-blood)]"
                        : "border-[var(--noir-line)] bg-black/20 hover:border-[color:color-mix(in_srgb,var(--noir-brass)_60%,transparent)]",
                    )}
                  >
                    <p className="font-serif text-lg leading-tight">{s.name}</p>
                    <p className="mt-0.5 text-xs uppercase tracking-wider text-[var(--noir-brass)]">
                      {s.role}
                    </p>
                    <p className="mt-2 line-clamp-3 text-sm text-[var(--noir-muted)]">{s.description}</p>
                    {selected && (
                      <span className="absolute right-3 top-3 rotate-6 rounded border-2 border-[var(--noir-blood)] px-1.5 text-[10px] font-bold uppercase tracking-widest text-[var(--noir-blood)]">
                        Acusado
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {suspect && (
                <p className="text-sm text-[var(--noir-muted)]">
                  Acusas a <span className="text-[var(--noir-text)]">{suspect.name}</span>. Ahora
                  señala al detective que jugó en tu contra.
                </p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {gameCase.teammates.map((t) => {
                  const selected = t.id === traitorId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTraitorId(t.id)}
                      aria-pressed={selected}
                      className={cn(
                        "flex items-center gap-3 rounded-lg border p-4 text-left transition sm:flex-col sm:text-center",
                        selected
                          ? "border-[var(--noir-blood)] bg-[color:color-mix(in_srgb,var(--noir-blood)_10%,transparent)] ring-1 ring-[var(--noir-blood)]"
                          : "border-[var(--noir-line)] bg-black/20 hover:border-[color:color-mix(in_srgb,var(--noir-brass)_60%,transparent)]",
                      )}
                    >
                      <span
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl"
                        style={{ background: `${t.color}33`, boxShadow: `0 0 0 2px ${t.color}` }}
                      >
                        {t.emoji}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-serif text-base" style={{ color: t.color }}>
                          {t.name}
                        </span>
                        <span className="mt-0.5 block text-xs text-[var(--noir-muted)]">{t.persona}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && !loading && (
            <p className="mt-4 rounded-md border border-[color:color-mix(in_srgb,var(--noir-blood)_50%,transparent)] bg-[color:color-mix(in_srgb,var(--noir-blood)_10%,transparent)] px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        {!loading && (
          <div className="flex items-center justify-between gap-3 border-t border-[var(--noir-line)] px-5 py-4">
            {step === 2 ? (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-[var(--noir-muted)] transition hover:text-[var(--noir-text)]"
              >
                <ArrowLeft className="h-4 w-4" /> Atrás
              </button>
            ) : (
              <span />
            )}
            {step === 1 ? (
              <button
                type="button"
                disabled={!suspectId}
                onClick={() => setStep(2)}
                className="rounded-md bg-[var(--noir-brass)] px-5 py-2.5 text-sm font-semibold text-[var(--noir-ink)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Siguiente
              </button>
            ) : (
              <button
                type="button"
                disabled={!traitorId}
                onClick={submit}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--noir-blood)] px-5 py-2.5 text-sm font-semibold uppercase tracking-wider text-white shadow-[0_0_24px_rgba(179,38,30,0.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Gavel className="h-4 w-4" /> Cerrar el caso
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

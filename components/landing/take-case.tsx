"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { startGame } from "@/lib/game/api";

export function TakeCase() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const player_name = name.trim() || undefined;
      const res = await startGame({ player_name });
      const id = res?.game?.id;
      if (!id) throw new Error("Respuesta sin expediente");
      router.push(`/caso/${id}`);
      // Keep the loading state until navigation swaps the page.
    } catch (err) {
      console.error("startGame failed", err);
      setError("No pudimos abrir el expediente. El director está ocupado — intenta de nuevo.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="w-full max-w-md">
      <label htmlFor="um-detective-name" className="um-type mb-1.5 block text-xs uppercase tracking-widest text-[var(--noir-muted)]">
        Tu nombre de detective <span className="normal-case tracking-normal opacity-70">(opcional)</span>
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="um-detective-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          disabled={loading}
          placeholder="Det. Marlowe"
          autoComplete="nickname"
          className="um-type h-12 min-w-0 flex-1 rounded-sm border border-[var(--noir-line)] bg-[var(--noir-paper)] px-3 text-base text-[var(--noir-ink)] placeholder:text-[color:color-mix(in_srgb,var(--noir-ink)_40%,transparent)] focus:outline-none focus:ring-2 focus:ring-[var(--noir-brass)] disabled:opacity-70"
        />
        <button
          type="submit"
          disabled={loading}
          aria-busy={loading}
          className="um-cta relative h-12 overflow-hidden rounded-sm px-6 um-display text-lg font-black uppercase tracking-wide transition disabled:cursor-wait"
        >
          {loading && <span className="um-shimmer absolute inset-0" aria-hidden />}
          <span className="relative flex items-center justify-center gap-2">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                <span className="um-type text-sm normal-case tracking-normal">Abriendo expediente…</span>
              </>
            ) : (
              "Tomar el caso"
            )}
          </span>
        </button>
      </div>
      <p className="mt-2 min-h-[1.25rem] text-sm" role="alert" aria-live="polite">
        {error ? (
          <span className="um-type text-[var(--noir-blood)]">✕ {error}</span>
        ) : loading ? (
          <span className="um-type text-[var(--noir-muted)]">El director está escribiendo tu caso…</span>
        ) : (
          <span className="text-[var(--noir-muted)]">Sin registro. Un caso nuevo, inventado para ti.</span>
        )}
      </p>
    </form>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Home, Loader2, RotateCcw, X } from "lucide-react";
import { startGame } from "@/lib/game/api";
import type { AccuseResponse, PublicCase } from "@/lib/game/types";
import { cn } from "@/lib/utils";

// Timeline (ms from mount)
const T_STAMP = 300;
const T_CULPRIT = 1500;
const T_TRAITOR = 2700;
const T_FLIP = 3400;
const T_SOLUTION = 4600;
const TYPE_MS = 18; // per tick
const TYPE_MAX_MS = 7000; // long solutions type faster, never longer than this
const SOLVED_COLOR = "#a9b65e"; // green-brass
const SCORE_MS = 1400;

const KEYFRAMES = `
@keyframes um-fade { from { opacity: 0 } to { opacity: 1 } }
@keyframes um-rise { from { opacity: 0; transform: translateY(18px) } to { opacity: 1; transform: none } }
@keyframes um-stamp {
  0% { opacity: 0; transform: rotate(-12deg) scale(3.2); filter: blur(4px) }
  60% { opacity: 1; transform: rotate(-8deg) scale(.92); filter: blur(0) }
  75% { transform: rotate(-8deg) scale(1.05) }
  100% { opacity: 1; transform: rotate(-8deg) scale(1) }
}
@keyframes um-shake {
  0%,100% { transform: translate(0,0) }
  20% { transform: translate(-6px,3px) } 40% { transform: translate(5px,-4px) }
  60% { transform: translate(-3px,2px) } 80% { transform: translate(2px,-1px) }
}
@keyframes um-spot { from { opacity: 0; transform: scale(.6) } to { opacity: 1; transform: scale(1) } }
@keyframes um-flicker { 0%,100% { opacity: .9 } 50% { opacity: .75 } 52% { opacity: .95 } }
@keyframes um-caret { 50% { opacity: 0 } }
@keyframes um-fall { 0% { transform: translate3d(0,-12vh,0) rotateY(0deg) } 100% { transform: translate3d(var(--um-drift),112vh,0) rotateY(1080deg) } }
@keyframes um-pop { 0% { opacity: 0; transform: scale(.6) } 70% { transform: scale(1.08) } 100% { opacity: 1; transform: scale(1) } }
`;

function anim(name: string, ms: number, delay: number, easing = "ease-out") {
  return { animation: `${name} ${ms}ms ${easing} ${delay}ms both` } as const;
}

export function RevealScene({ gameCase, result }: { gameCase: PublicCase; result: AccuseResponse }) {
  const { game } = result;
  const solvedCulprit = !!game.solved_culprit;
  const caughtTraitor = !!game.caught_traitor;
  const finalScore = game.score ?? 0;

  const culprit = gameCase.suspects.find((s) => s.id === result.culprit_suspect_id);
  const accused = gameCase.suspects.find((s) => s.id === game.accused_suspect_id);
  const traitor = gameCase.teammates.find((t) => t.id === result.traitor_teammate_id);
  const accusedTraitor = gameCase.teammates.find((t) => t.id === game.accused_traitor_id);

  const [flipped, setFlipped] = useState(false);
  const [typed, setTyped] = useState(0);
  const [typingStarted, setTypingStarted] = useState(false);
  const [score, setScore] = useState(0);
  const [showScore, setShowScore] = useState(false);
  const [copied, setCopied] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [restartError, setRestartError] = useState<string | null>(null);

  const solution = result.solution ?? "";
  const typingDone = typed >= solution.length;

  // Lock page scroll behind the overlay
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Card flip + typewriter start
  useEffect(() => {
    const a = window.setTimeout(() => setFlipped(true), T_FLIP);
    const b = window.setTimeout(() => setTypingStarted(true), T_SOLUTION);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, []);

  // Typewriter
  useEffect(() => {
    if (!typingStarted || typingDone) return;
    const step = Math.max(1, Math.ceil((solution.length * TYPE_MS) / TYPE_MAX_MS));
    const id = window.setInterval(() => {
      setTyped((n) => {
        const next = n + step;
        if (next >= solution.length) window.clearInterval(id);
        return Math.min(next, solution.length);
      });
    }, TYPE_MS);
    return () => window.clearInterval(id);
  }, [typingStarted, typingDone, solution.length]);

  // Score count-up once the solution has been told
  useEffect(() => {
    if (!typingStarted || !typingDone) return;
    let raf = 0;
    const startDelay = window.setTimeout(() => {
      setShowScore(true);
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / SCORE_MS);
        const eased = 1 - Math.pow(1 - p, 3);
        setScore(Math.round(finalScore * eased));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, 400);
    return () => {
      window.clearTimeout(startDelay);
      cancelAnimationFrame(raf);
    };
  }, [typingStarted, typingDone, finalScore]);

  const skip = () => {
    setFlipped(true);
    setTypingStarted(true);
    setTyped(solution.length);
  };

  const share = async () => {
    const text = `Resolví el robo '${gameCase.title}' en Uno Miente — ¿puedes descubrir quién miente? ${window.location.origin}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const playAgain = async () => {
    if (restarting) return;
    setRestarting(true);
    setRestartError(null);
    try {
      const { game: next } = await startGame({});
      window.location.href = "/caso/" + next.id;
    } catch {
      setRestarting(false);
      setRestartError("No se pudo abrir un nuevo caso. Intenta de nuevo.");
    }
  };

  const stampColor = solvedCulprit ? SOLVED_COLOR : "var(--noir-blood)";

  return (
    <div
      className="fixed inset-0 z-[60] overflow-y-auto bg-[var(--noir-bg)] text-[var(--noir-text)]"
      style={anim("um-fade", 400, 0)}
      role="dialog"
      aria-modal="true"
      aria-label="Resolución del caso"
    >
      <style>{KEYFRAMES}</style>

      {/* Spotlight + vignette + grain */}
      <div aria-hidden className="pointer-events-none fixed inset-0">
        <div
          className="absolute left-1/2 top-[-20%] h-[120vh] w-[120vw] -translate-x-1/2"
          style={{
            background:
              "radial-gradient(ellipse 45% 55% at 50% 30%, rgba(236,230,218,0.13), rgba(236,230,218,0.04) 45%, transparent 70%)",
            ...anim("um-spot", 1200, 0),
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background: "radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.85) 100%)",
            animation: "um-flicker 6s ease-in-out infinite",
          }}
        />
      </div>

      {solvedCulprit && <TokenRain />}

      <button
        type="button"
        onClick={skip}
        className={cn(
          "fixed right-4 top-4 z-10 rounded-md px-3 py-1.5 text-xs uppercase tracking-widest text-[var(--noir-muted)] transition hover:text-[var(--noir-text)]",
          typingDone && typingStarted && "hidden",
        )}
      >
        Saltar
      </button>

      <div className="relative mx-auto flex min-h-full w-full max-w-3xl flex-col items-center px-5 pb-16 pt-14 sm:pt-20">
        <p
          className="text-center text-[11px] uppercase tracking-[0.35em] text-[var(--noir-muted)]"
          style={anim("um-fade", 600, 0)}
        >
          Expediente · {gameCase.title}
        </p>

        {/* STAMP */}
        <div style={anim("um-shake", 380, T_STAMP + 280)} className="mt-6">
          <div
            className="select-none rounded-md border-[5px] px-5 py-2 text-center font-serif text-4xl font-black uppercase tracking-[0.12em] sm:text-6xl"
            style={{
              color: stampColor,
              borderColor: stampColor,
              textShadow: `0 0 24px ${solvedCulprit ? "rgba(169,182,94,.35)" : "rgba(179,38,30,.45)"}`,
              boxShadow: `inset 0 0 0 2px ${solvedCulprit ? "rgba(169,182,94,.25)" : "rgba(179,38,30,.3)"}`,
              ...anim("um-stamp", 520, T_STAMP, "cubic-bezier(.2,.9,.3,1.2)"),
            }}
          >
            {solvedCulprit ? "Caso resuelto" : "Caso fallido"}
          </div>
        </div>

        {!solvedCulprit && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/anim/tokens-vanish.webp"
            alt="Los tokens se desvanecen en humo dentro de la caja fuerte"
            width={512}
            height={512}
            className="mt-6 h-40 w-40 rounded-lg object-cover opacity-90 shadow-[0_0_40px_rgba(179,38,30,0.35)] ring-1 ring-[var(--noir-blood)] sm:h-52 sm:w-52"
            style={anim("um-fade", 900, T_STAMP + 500)}
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
        )}

        {/* CULPRIT */}
        <section className="mt-12 w-full text-center" style={anim("um-rise", 700, T_CULPRIT)}>
          <p className="text-xs uppercase tracking-[0.3em] text-[var(--noir-blood)]">El ladrón</p>
          <h2 className="mt-2 font-serif text-3xl sm:text-5xl">{culprit?.name ?? "Desconocido"}</h2>
          {culprit?.role && (
            <p className="mt-1 text-sm uppercase tracking-widest text-[var(--noir-brass)]">{culprit.role}</p>
          )}
          {!solvedCulprit && accused && (
            <p className="mt-3 text-sm text-[var(--noir-muted)]">
              Tú acusaste a <span className="text-[var(--noir-text)] line-through decoration-[var(--noir-blood)]">{accused.name}</span>.
            </p>
          )}
        </section>

        {/* TRAITOR CARD */}
        {traitor && (
          <section className="mt-12 flex w-full flex-col items-center" style={anim("um-rise", 700, T_TRAITOR)}>
            <p className="text-xs uppercase tracking-[0.3em] text-[var(--noir-muted)]">
              Y en tu propio equipo…
            </p>
            <div className="mt-4 w-full max-w-md" style={{ perspective: "1200px" }}>
              <div
                className="relative min-h-[15rem] w-full transition-transform duration-[900ms] ease-[cubic-bezier(.2,.8,.2,1)]"
                style={{
                  transformStyle: "preserve-3d",
                  transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
                }}
              >
                {/* Front */}
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl border border-[var(--noir-line)] bg-[var(--noir-panel)] p-6"
                  style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
                >
                  <span
                    className="flex h-20 w-20 items-center justify-center rounded-full text-4xl"
                    style={{ background: `${traitor.color}26`, boxShadow: `0 0 0 3px ${traitor.color}` }}
                  >
                    {traitor.emoji}
                  </span>
                  <p className="font-serif text-2xl" style={{ color: traitor.color }}>
                    {traitor.name}
                  </p>
                  <p className="text-center text-sm text-[var(--noir-muted)]">{traitor.persona}</p>
                </div>
                {/* Back */}
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-hidden overflow-y-auto rounded-xl border-2 border-[var(--noir-blood)] bg-[#1a0c0a] p-6 text-center shadow-[0_0_60px_rgba(179,38,30,0.35)]"
                  style={{
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                    transform: "rotateY(180deg)",
                  }}
                >
                  {/* Animated backdrop (darkened); hides itself if the file is missing */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/anim/traitor-reveal.webp"
                    alt=""
                    aria-hidden
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
                    onError={(e) => (e.currentTarget.style.display = "none")}
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0"
                    style={{ background: "radial-gradient(ellipse at center, rgba(26,12,10,0.55), rgba(26,12,10,0.92) 75%)" }}
                  />
                  <div className="relative flex items-center gap-3">
                    <Portrait image={traitor.image_url} emoji={traitor.emoji} color={traitor.color} />
                    <span className="-rotate-6 rounded border-[3px] border-[var(--noir-blood)] px-3 py-0.5 font-serif text-3xl font-black uppercase tracking-[0.2em] text-[var(--noir-blood)]">
                      Traidor
                    </span>
                  </div>
                  <p className="relative font-serif text-lg" style={{ color: traitor.color }}>
                    {traitor.name}
                  </p>
                  <blockquote className="relative font-serif text-base italic leading-relaxed text-[var(--noir-text)] sm:text-lg">
                    “{result.traitor_confession}”
                  </blockquote>
                </div>
              </div>
            </div>
            {!caughtTraitor && accusedTraitor && accusedTraitor.id !== traitor.id && (
              <p className="mt-3 text-sm text-[var(--noir-muted)]">
                Sospechaste de <span style={{ color: accusedTraitor.color }}>{accusedTraitor.name}</span>. Era inocente.
              </p>
            )}
          </section>
        )}

        {/* SOLUTION — typewriter on case-file paper */}
        {typingStarted && (
          <section className="mt-12 w-full" style={anim("um-rise", 500, 0)}>
            <div
              className="relative rounded-sm bg-[var(--noir-paper)] p-5 text-[var(--noir-ink)] shadow-[0_20px_60px_rgba(0,0,0,0.6)] sm:p-7"
              onClick={() => setTyped(solution.length)}
            >
              <p className="mb-3 border-b border-[color:color-mix(in_srgb,var(--noir-ink)_20%,transparent)] pb-2 font-mono text-[11px] uppercase tracking-[0.3em] text-[color:color-mix(in_srgb,var(--noir-ink)_60%,transparent)]">
                Informe final del director
              </p>
              <p className="whitespace-pre-line font-mono text-sm leading-relaxed sm:text-[15px]">
                {solution.slice(0, typed)}
                {!typingDone && (
                  <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 bg-[var(--noir-ink)]" style={{ animation: "um-caret 0.8s step-end infinite" }} />
                )}
              </p>
            </div>
          </section>
        )}

        {/* SCORE + BADGES + ACTIONS */}
        {showScore && (
          <section className="mt-12 flex w-full flex-col items-center" style={anim("um-rise", 600, 0)}>
            <p className="text-xs uppercase tracking-[0.3em] text-[var(--noir-muted)]">Puntuación</p>
            <p className="mt-1 font-serif text-6xl font-black tabular-nums text-[var(--noir-brass)] sm:text-7xl">
              {score}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Badge ok={solvedCulprit} label="Ladrón" delay={SCORE_MS * 0.4} />
              <Badge ok={caughtTraitor} label="Traidor" delay={SCORE_MS * 0.7} />
            </div>

            <div
              className="mt-10 flex w-full flex-col gap-3 sm:w-auto sm:flex-row"
              style={anim("um-rise", 500, SCORE_MS)}
            >
              <button
                type="button"
                onClick={playAgain}
                disabled={restarting}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[var(--noir-blood)] px-6 py-3 text-sm font-semibold uppercase tracking-wider text-white shadow-[0_0_24px_rgba(179,38,30,0.35)] transition hover:brightness-110 disabled:opacity-60"
              >
                {restarting ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                Jugar otro caso
              </button>
              <button
                type="button"
                onClick={share}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[var(--noir-brass)] px-6 py-3 text-sm font-semibold uppercase tracking-wider text-[var(--noir-brass)] transition hover:bg-[color:color-mix(in_srgb,var(--noir-brass)_10%,transparent)]"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "¡Copiado!" : "Compartir"}
              </button>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 rounded-md px-6 py-3 text-sm uppercase tracking-wider text-[var(--noir-muted)] transition hover:text-[var(--noir-text)]"
              >
                <Home className="h-4 w-4" /> Inicio
              </Link>
            </div>
            {restartError && <p className="mt-3 text-sm text-red-300">{restartError}</p>}
          </section>
        )}
      </div>
    </div>
  );
}

function Badge({ ok, label, delay }: { ok: boolean; label: string; delay: number }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-semibold",
        ok
          ? "border-[var(--noir-brass)] bg-[color:color-mix(in_srgb,var(--noir-brass)_10%,transparent)] text-[var(--noir-brass)]"
          : "border-[var(--noir-blood)] bg-[color:color-mix(in_srgb,var(--noir-blood)_10%,transparent)] text-red-300",
      )}
      style={anim("um-pop", 450, delay)}
    >
      {label} {ok ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
    </span>
  );
}

// Festive gold-token rain on success. Deterministic layout (no Math.random in render).
function TokenRain() {
  const tokens = Array.from({ length: 28 }, (_, i) => {
    const r = (n: number) => ((i * 9301 + n * 49297) % 233280) / 233280;
    return {
      left: r(1) * 100,
      size: 14 + r(2) * 16,
      duration: 3800 + r(3) * 3200,
      delay: T_STAMP + 400 + r(4) * 4000,
      drift: (r(5) - 0.5) * 120,
      glyph: i % 5 === 0 ? "✦" : "🪙",
    };
  });
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[1] overflow-hidden">
      {tokens.map((t, i) => (
        <span
          key={i}
          className="absolute top-0 text-[var(--noir-brass)] drop-shadow-[0_0_6px_rgba(200,163,90,0.6)]"
          style={
            {
              left: `${t.left}%`,
              fontSize: t.size,
              "--um-drift": `${t.drift}px`,
              animation: `um-fall ${t.duration}ms linear ${t.delay}ms 2 both`,
            } as React.CSSProperties
          }
        >
          {t.glyph}
        </span>
      ))}
    </div>
  );
}

// Teammate portrait with emoji fallback (no image_url, or image fails to load).
function Portrait({ image, emoji, color }: { image?: string; emoji: string; color: string }) {
  const [broken, setBroken] = useState(false);
  if (!image || broken) return <span className="text-3xl">{emoji}</span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image}
      alt=""
      className="h-14 w-14 rounded-full object-cover"
      style={{ boxShadow: `0 0 0 2px ${color}` }}
      onError={() => setBroken(true)}
    />
  );
}

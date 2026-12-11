"use client";

import { useEffect, useRef, useState } from "react";
import {
  DEMO_CARDS,
  DEMO_CASE,
  DEMO_DETECTIVES,
  DEMO_LINKS,
  DEMO_SCRIPT,
  type DemoCard,
  type DemoDetective,
} from "./demo-case";

type DemoState = {
  shown: number; // how many script lines are visible
  typing: DemoDetective["id"] | null;
  fading: boolean;
};

// SSR starts mid-scene so the very first frame is already alive.
const INITIAL: DemoState = { shown: 2, typing: "t3", fading: false };
const LOOP_START: DemoState = { shown: 1, typing: "t2", fading: false };

const TYPING_MS = 1000;
const GAP_MS = 600;
const NARRATION_GAP_MS = 1000;
const HOLD_MS = 4200;
const FADE_MS = 700;

// Portraits that 404'd — don't re-request them on every loop.
const FAILED_AVATARS = new Set<string>();

const cardById = new Map(DEMO_CARDS.map((c) => [c.id, c]));

export function HeroDemo() {
  const [state, setState] = useState<DemoState>(INITIAL);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setSpeed(mq.matches ? 1.7 : 1);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const { shown, typing, fading } = state;

    if (fading) {
      t = setTimeout(() => setState(LOOP_START), FADE_MS);
    } else if (typing) {
      t = setTimeout(() => setState({ shown: shown + 1, typing: null, fading: false }), TYPING_MS * speed);
    } else if (shown < DEMO_SCRIPT.length) {
      const next = DEMO_SCRIPT[shown];
      if (next.kind === "detective") {
        t = setTimeout(() => setState({ shown, typing: next.who, fading: false }), GAP_MS * speed);
      } else {
        t = setTimeout(
          () => setState({ shown: shown + 1, typing: null, fading: false }),
          NARRATION_GAP_MS * speed,
        );
      }
    } else {
      t = setTimeout(() => setState({ shown, typing: null, fading: true }), HOLD_MS * speed);
    }
    return () => clearTimeout(t);
  }, [state, speed]);

  const visible = DEMO_SCRIPT.slice(0, state.shown);
  const drawn = new Set(
    visible.flatMap((l) => (l.kind === "detective" && l.link ? [l.link] : [])),
  );
  const twist = visible.some((l) => l.kind === "twist");
  const debunked = drawn.has("l4");

  return (
    <div
      className={`grid gap-3 sm:grid-cols-[1.15fr_1fr] transition-opacity duration-700 ${
        state.fading ? "opacity-0" : "opacity-100"
      }`}
      aria-label="Demostración: el equipo de detectives investiga un caso"
    >
      {/* Evidence board */}
      <div className="relative overflow-hidden rounded-md border border-[var(--noir-line)] um-board aspect-[4/3] w-full">
        <div className="absolute left-2 top-2 z-10 um-type text-[10px] uppercase tracking-widest text-[color:color-mix(in_srgb,var(--noir-paper)_70%,transparent)]">
          Exp. Nº {DEMO_CASE.number}
        </div>
        <svg viewBox="0 0 400 300" className="absolute inset-0 h-full w-full" aria-hidden>
          {DEMO_LINKS.filter((l) => drawn.has(l.id)).map((l) => {
            const a = cardById.get(l.from)!;
            const b = cardById.get(l.to)!;
            const ay = a.y - 30;
            const by = b.y - 30;
            const mx = (a.x + b.x) / 2;
            const my = Math.max(ay, by) + 22; // string sags
            const isFalse = l.id === "l3" && debunked;
            return (
              <path
                key={l.id}
                d={`M${a.x} ${ay} Q${mx} ${my} ${b.x} ${by}`}
                pathLength={1}
                fill="none"
                stroke={l.dashed ? "var(--noir-brass)" : "var(--noir-blood)"}
                strokeWidth={l.dashed ? 2 : 2.5}
                strokeLinecap="round"
                className="um-string"
                style={{
                  opacity: isFalse ? 0.35 : 1,
                  transition: "opacity .5s",
                  filter: "drop-shadow(0 2px 2px rgba(0,0,0,.6))",
                }}
              />
            );
          })}
        </svg>
        {DEMO_CARDS.map((c, i) => (
          <BoardCard key={c.id} card={c} index={i} />
        ))}
        {debunked && (
          <div
            className="absolute z-20 um-type text-[10px] font-bold uppercase text-[var(--noir-brass)] um-bubble"
            style={{ left: "6%", top: "52%" }}
          >
            coartada ✓
          </div>
        )}
        {twist && (
          <div
            className="absolute left-1/2 top-1/2 z-30 rounded-sm border-4 border-[var(--noir-blood)] px-3 py-1 um-display text-2xl sm:text-3xl font-black uppercase tracking-wider text-[var(--noir-blood)] um-traitor-stamp"
            style={{ background: "rgba(233,223,200,0.88)" }}
          >
            ¿Traidor?
          </div>
        )}
      </div>

      {/* Team chat */}
      <div className="flex h-[300px] sm:h-auto sm:min-h-[260px] flex-col overflow-hidden rounded-md border border-[var(--noir-line)] bg-[color:color-mix(in_srgb,var(--noir-panel)_90%,transparent)] backdrop-blur-sm">
        <div className="flex items-center justify-between border-b border-[var(--noir-line)] px-3 py-2">
          <span className="um-type text-[11px] uppercase tracking-widest text-[var(--noir-muted)]">
            Canal del equipo
          </span>
          <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--noir-blood)]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--noir-blood)]" />
            1 traidor
          </span>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="absolute inset-0 flex flex-col justify-end gap-2 p-3">
          {visible.map((line, i) => {
            if (line.kind === "narrator") {
              return (
                <p
                  key={i}
                  className="um-bubble um-type shrink-0 rounded-sm bg-[var(--noir-paper)] px-2.5 py-1.5 text-[12px] leading-snug text-[var(--noir-ink)]"
                >
                  {line.text}
                </p>
              );
            }
            if (line.kind === "twist") {
              return (
                <p
                  key={i}
                  className="um-twist um-display shrink-0 pt-1 text-center text-xl font-black italic text-[var(--noir-blood)] sm:text-2xl"
                  style={{ textShadow: "0 0 18px rgba(179,38,30,.5)" }}
                >
                  {line.text}
                </p>
              );
            }
            const d = DEMO_DETECTIVES[line.who];
            const accused = twist && line.who === "t1";
            return (
              <div key={i} className="um-bubble flex shrink-0 items-start gap-2">
                <Avatar d={d} accused={accused} />
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: d.color }}>
                    {d.name}
                  </div>
                  <div
                    className="rounded-md rounded-tl-none border px-2.5 py-1.5 text-[13px] leading-snug text-[var(--noir-text)]"
                    style={{ borderColor: `${d.color}55`, background: `${d.color}14` }}
                  >
                    {line.text}
                  </div>
                </div>
              </div>
            );
          })}
          {state.typing && (
            <div key={`typing-${state.shown}`} className="um-bubble flex shrink-0 items-center gap-2">
              <Avatar d={DEMO_DETECTIVES[state.typing]} />
              <div
                className="flex items-center gap-1 rounded-md rounded-tl-none border px-3 py-2.5"
                style={{
                  color: DEMO_DETECTIVES[state.typing].color,
                  borderColor: `${DEMO_DETECTIVES[state.typing].color}55`,
                }}
              >
                <span className="um-dot" />
                <span className="um-dot" />
                <span className="um-dot" />
              </div>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}

function Avatar({ d, accused = false }: { d: DemoDetective; accused?: boolean }) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(() => FAILED_AVATARS.has(d.id));
  const markFailed = () => {
    FAILED_AVATARS.add(d.id);
    setFailed(true);
  };

  // The image may 404 before hydration (onError would be missed) — check once mounted.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      FAILED_AVATARS.add(d.id);
      setFailed(true);
    }
  }, [d.id]);

  return (
    <span
      className={`relative grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-full border text-sm transition-shadow ${
        accused ? "um-glow-blood" : ""
      }`}
      style={{ borderColor: d.color, background: "var(--noir-bg)" }}
      aria-hidden
    >
      {d.emoji}
      {!failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          src={`/demo/${d.id}.webp`}
          alt=""
          width={28}
          height={28}
          decoding="async"
          onError={markFailed}
          className="absolute inset-0 h-full w-full object-cover grayscale-[0.3]"
        />
      )}
    </span>
  );
}

function BoardCard({ card, index }: { card: DemoCard; index: number }) {
  const isVictim = card.kind === "victim";
  const isSuspect = card.kind === "suspect";
  return (
    <div
      className="um-card absolute z-10"
      style={
        {
          left: `${(card.x / 400) * 100}%`,
          top: `${(card.y / 300) * 100}%`,
          width: isVictim ? "26%" : "23%",
          animationDelay: `${index * 0.08}s`,
          "--um-tilt": `${card.tilt}deg`,
        } as React.CSSProperties
      }
    >
      <div
        className="relative rounded-[2px] px-1.5 pb-1.5 pt-2 text-center shadow-[0_6px_14px_rgba(0,0,0,.55)]"
        style={{ background: isSuspect ? "#d8ccb2" : "var(--noir-paper)", color: "var(--noir-ink)" }}
      >
        <span
          className="absolute left-1/2 top-[-5px] h-2.5 w-2.5 -translate-x-1/2 rounded-full shadow"
          style={{ background: isVictim ? "var(--noir-blood)" : "#8a1f19" }}
        />
        <div
          className={`mx-auto grid place-items-center rounded-[2px] ${isVictim ? "h-9 sm:h-12" : "h-7 sm:h-9"} text-lg sm:text-2xl`}
          style={{ background: isVictim || isSuspect ? "#2b2520" : "#cfc2a4", filter: isSuspect || isVictim ? "grayscale(0.6)" : undefined }}
        >
          {card.emoji}
        </div>
        <div className="mt-1 truncate um-display text-[10px] font-bold leading-tight sm:text-[12px]">
          {card.label}
        </div>
        <div className="truncate um-type text-[8px] leading-tight opacity-70 sm:text-[9px]">{card.sub}</div>
      </div>
    </div>
  );
}

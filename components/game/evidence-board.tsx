"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapPin, MessageCircleQuestion } from "lucide-react";
import type { Evidence } from "@/lib/game/types";
import { cn } from "@/lib/utils";

const ROTATIONS = [-2.5, 1.8, -1.2, 2.6, -1.9, 1.1];
const CARD_TONES = ["#f3ecd9", "#efe4c7", "#f6f1e3", "#ece0c0", "#f2e9d2", "#eadfc4"];

type Point = { x: number; y: number };
type Edge = { a: number; b: number };

/** Chain + a few cross-links (i -> i+3) so the board looks like a web of clues. */
function buildEdges(n: number): Edge[] {
  const edges: Edge[] = [];
  for (let i = 0; i < n - 1; i++) edges.push({ a: i, b: i + 1 });
  for (let i = 0; i + 3 < n; i += 1) if (i % 2 === 0 || n <= 4) edges.push({ a: i, b: i + 3 });
  return edges;
}

function stringPath(p1: Point, p2: Point) {
  const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const sag = Math.min(46, dist * 0.18);
  const cx = (p1.x + p2.x) / 2;
  const cy = (p1.y + p2.y) / 2 + sag;
  return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
}

export function EvidenceBoard({
  evidence,
  onAskAbout,
}: {
  evidence: Evidence[];
  onAskAbout?: (text: string) => void;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const pinRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [pins, setPins] = useState<Point[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const active = hovered ?? selected;

  const edges = useMemo(() => buildEdges(evidence.length), [evidence.length]);

  const measure = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    setSize({ w: rect.width, h: rect.height });
    setPins(
      evidence.map((_, i) => {
        const el = pinRefs.current[i];
        if (!el) return { x: 0, y: 0 };
        const r = el.getBoundingClientRect();
        return { x: r.left - rect.left + r.width / 2, y: r.top - rect.top + r.height / 2 };
      }),
    );
  }, [evidence]);

  useEffect(() => {
    measure();
    const board = boardRef.current;
    if (!board || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(board);
    return () => ro.disconnect();
  }, [measure]);

  const ready = pins.length === evidence.length && size.w > 0;

  return (
    <div
      ref={boardRef}
      className="um-cork relative rounded-sm border-[10px] border-[#5a3b22] p-4 pt-6 shadow-[inset_0_0_30px_rgba(0,0,0,0.55),0_8px_20px_rgba(0,0,0,0.5)] sm:p-5 sm:pt-7"
    >
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-7">
        {evidence.map((item, i) => {
          const isActive = active === i;
          const isLinked =
            active !== null && edges.some((e) => (e.a === active && e.b === i) || (e.b === active && e.a === i));
          return (
            <li
              key={item.id}
              className={cn(
                "relative transition-opacity duration-300",
                active !== null && !isActive && !isLinked && "opacity-70",
                isActive && "z-[5]",
              )}
              style={{ transform: `rotate(${ROTATIONS[i % ROTATIONS.length]}deg)` }}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
            >
              {/* push pin */}
              <span
                ref={(el) => {
                  pinRefs.current[i] = el;
                }}
                aria-hidden
                className="absolute -top-2 left-1/2 z-[3] h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#ff8a80,var(--noir-blood)_55%,#5c0f0b)] shadow-[0_2px_3px_rgba(0,0,0,0.6)]"
              />
              <div
                role="button"
                tabIndex={0}
                aria-pressed={selected === i}
                onClick={() => setSelected((s) => (s === i ? null : i))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected((s) => (s === i ? null : i));
                  }
                }}
                className={cn(
                  "relative h-full cursor-pointer p-3 pt-4 text-[var(--noir-ink)] shadow-[0_5px_12px_rgba(0,0,0,0.5)] outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-[var(--noir-brass)]",
                  isActive && "shadow-[0_10px_22px_rgba(0,0,0,0.6)] ring-2 ring-[var(--noir-blood)]/70",
                )}
                style={{ backgroundColor: CARD_TONES[i % CARD_TONES.length] }}
              >
                <p className="text-[10px] uppercase tracking-[0.2em] text-[var(--noir-blood)]">
                  Evidencia {item.id.replace(/\D/g, "") || i + 1}
                </p>
                <h4 className="mt-0.5 text-[15px] font-bold leading-tight">{item.title}</h4>
                <p className="mt-1.5 text-[12.5px] leading-snug text-[var(--noir-ink)]/85">
                  {item.description}
                </p>
                <p className="mt-2 flex items-start gap-1 text-[11px] italic text-[var(--noir-ink)]/65">
                  <MapPin className="mt-px h-3 w-3 shrink-0" aria-hidden />
                  {item.found_at}
                </p>
                {onAskAbout && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAskAbout(`¿Qué opinan de ${item.title}?`);
                    }}
                    className="mt-2 inline-flex items-center gap-1 text-[10.5px] uppercase tracking-[0.14em] text-[var(--noir-blood)] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--noir-blood)]"
                  >
                    <MessageCircleQuestion className="h-3.5 w-3.5" aria-hidden />
                    Preguntar al equipo
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {ready && (
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[4] overflow-visible"
          width={size.w}
          height={size.h}
          viewBox={`0 0 ${size.w} ${size.h}`}
        >
          {edges.map((e, k) => {
            const p1 = pins[e.a];
            const p2 = pins[e.b];
            if (!p1 || !p2) return null;
            const lit = active !== null && (e.a === active || e.b === active);
            const dim = active !== null && !lit;
            return (
              <path
                key={`${evidence[e.a]?.id}-${evidence[e.b]?.id}`}
                d={stringPath(p1, p2)}
                pathLength={1}
                fill="none"
                stroke="var(--noir-blood)"
                strokeLinecap="round"
                className={cn("um-string", lit && "um-string-lit")}
                style={{
                  animationDelay: `${0.25 + k * 0.18}s`,
                  strokeWidth: lit ? 2.6 : 1.6,
                  opacity: dim ? 0.25 : lit ? 1 : 0.8,
                }}
              />
            );
          })}
        </svg>
      )}

      <style>{`
        .um-cork {
          background-color: #a87b4f;
          background-image:
            radial-gradient(rgba(60,35,15,0.35) 1px, transparent 1.4px),
            radial-gradient(rgba(255,230,190,0.18) 1px, transparent 1.6px),
            radial-gradient(ellipse at 30% 20%, rgba(255,220,170,0.18), transparent 60%),
            radial-gradient(ellipse at 80% 90%, rgba(40,20,5,0.35), transparent 60%);
          background-size: 7px 7px, 11px 11px, 100% 100%, 100% 100%;
          background-position: 0 0, 3px 5px, 0 0, 0 0;
        }
        .um-string {
          stroke-dasharray: 1;
          stroke-dashoffset: 1;
          animation: um-draw 1.1s cubic-bezier(.6,.05,.3,1) forwards;
          transition: opacity .25s ease, stroke-width .25s ease;
          filter: drop-shadow(0 1.5px 1px rgba(0,0,0,0.45));
        }
        .um-string-lit { filter: drop-shadow(0 0 3px rgba(255,80,60,0.75)) drop-shadow(0 1.5px 1px rgba(0,0,0,0.45)); }
        @keyframes um-draw { to { stroke-dashoffset: 0; } }
        @media (prefers-reduced-motion: reduce) {
          .um-string { animation: none; stroke-dashoffset: 0; }
        }
      `}</style>
    </div>
  );
}

"use client";

import { FileSearch, MapPin, Users, Vault } from "lucide-react";
import type { ReactNode } from "react";
import type { PublicCase } from "@/lib/game/types";
import { EvidenceBoard } from "./evidence-board";
import { SuspectCard } from "./suspect-card";

const TYPEWRITER_STACK =
  'var(--font-typewriter, "Special Elite"), "Courier Prime", "American Typewriter", "Courier New", Courier, ui-monospace, monospace';

function SectionHeading({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <h3 className="mb-4 flex items-center gap-2 border-b-2 border-double border-[var(--noir-ink)]/40 pb-1.5 text-sm font-bold uppercase tracking-[0.28em] text-[var(--noir-ink)]">
      <span className="text-[var(--noir-blood)]">{icon}</span>
      {children}
    </h3>
  );
}

const PICADO_COLORS = ["var(--noir-blood)", "#2f6b3a", "var(--noir-brass)"];

/** Papel picado strip — subtle Christmas-season garland across the top of the file. */
function PapelPicado() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-6 overflow-hidden">
      <div className="absolute inset-x-0 top-[3px] h-px bg-[var(--noir-ink)]/40" />
      <div className="flex justify-around gap-1 px-2">
        {Array.from({ length: 16 }, (_, i) => (
          <svg
            key={i}
            viewBox="0 0 24 20"
            className="h-5 w-6 shrink-0 opacity-80"
            style={{ transform: `rotate(${i % 2 ? 2 : -2}deg)` }}
          >
            <path
              d="M0 3H24V16L21 19L18 16L15 19L12 16L9 19L6 16L3 19L0 16Z"
              fill={PICADO_COLORS[i % PICADO_COLORS.length]}
            />
            <circle cx="12" cy="9" r="2.4" fill="var(--noir-paper)" />
            <path d="M5 8l1.6 2.2L5 12.4 3.4 10.2Z M19 8l1.6 2.2L19 12.4l-1.6-2.2Z" fill="var(--noir-paper)" />
          </svg>
        ))}
      </div>
    </div>
  );
}

/** Small nochebuena (poinsettia) sprig. */
function Nochebuena({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 40 40" className={className}>
      <path d="M20 22 L6 34 Q10 26 18 22Z" fill="#2f6b3a" />
      <path d="M20 22 L34 33 Q29 25 22 21Z" fill="#2f6b3a" />
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse key={deg} cx="20" cy="11" rx="4" ry="9" fill="#b3261e" transform={`rotate(${deg} 20 20)`} />
      ))}
      {[36, 108, 180, 252, 324].map((deg) => (
        <ellipse key={deg} cx="20" cy="13" rx="2.6" ry="6.5" fill="#8f1d17" transform={`rotate(${deg} 20 20)`} />
      ))}
      <circle cx="20" cy="20" r="2.2" fill="#e8c34a" />
      <circle cx="18" cy="18.5" r="0.9" fill="#e8c34a" />
      <circle cx="22" cy="21.5" r="0.9" fill="#e8c34a" />
    </svg>
  );
}

export function CaseFile({
  gameCase,
  onAskAbout,
}: {
  gameCase: PublicCase;
  onAskAbout?: (text: string) => void;
}) {
  const { victim } = gameCase;
  const caseNo = gameCase.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase();

  return (
    <div
      className="h-full min-h-0 overflow-y-auto overscroll-contain bg-[var(--noir-bg)] px-3 py-6 sm:px-5"
      style={{ fontFamily: TYPEWRITER_STACK }}
    >
      <div className="relative mx-auto max-w-3xl">
        {/* folder tab */}
        <div className="relative ml-6 inline-block rounded-t-md bg-[#c9a86e] px-4 pb-1 pt-1.5 text-[11px] uppercase tracking-[0.25em] text-[var(--noir-ink)] shadow-[0_-2px_6px_rgba(0,0,0,0.35)]">
          Expediente No. {caseNo || "000"}
          <Nochebuena className="pointer-events-none absolute -right-5 -top-3 z-[2] h-9 w-9 rotate-[18deg] drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]" />
        </div>


        {/* folder back sheet */}
        <div
          aria-hidden
          className="absolute inset-x-1 bottom-[-6px] top-8 rotate-[0.8deg] rounded-sm bg-[#bf9b5f] shadow-[0_10px_30px_rgba(0,0,0,0.6)]"
        />

        {/* paper */}
        <div className="um-paper relative -rotate-[0.35deg] rounded-sm px-4 pb-10 pt-10 text-[var(--noir-ink)] sm:px-8 sm:pt-12">
          <PapelPicado />
          {/* stamp */}
          <div
            aria-hidden
            className="um-stamp pointer-events-none absolute right-3 top-9 rotate-[-14deg] select-none border-[3px] border-[var(--noir-blood)] px-2 py-0.5 text-sm font-bold uppercase tracking-[0.3em] text-[var(--noir-blood)] opacity-75 sm:right-6 sm:top-11 sm:text-lg"
          >
            Confidencial
          </div>

          {/* header */}
          <header className="pr-28 sm:pr-40">
            <p className="text-[11px] uppercase tracking-[0.3em] text-[var(--noir-ink)]/60">
              Unidad de Robos · CDMX
            </p>
            <h2 className="mt-1 text-2xl font-bold leading-tight sm:text-3xl">{gameCase.title}</h2>
            <p className="mt-2 flex items-start gap-1.5 text-sm text-[var(--noir-ink)]/75">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--noir-blood)]" aria-hidden />
              {gameCase.setting}
            </p>
          </header>
          <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed">{gameCase.intro}</p>

          {/* the heist (data still uses the `victim` shape) */}
          <section className="mt-8" aria-label="El golpe">
            <SectionHeading icon={<Vault className="h-4 w-4" aria-hidden />}>El golpe</SectionHeading>
            <div className="relative grid gap-4 border border-[var(--noir-ink)]/25 bg-[rgba(255,252,242,0.45)] p-4 sm:grid-cols-[auto_1fr]">
              <div
                aria-hidden
                className="mx-auto flex h-28 w-28 items-center justify-center bg-[var(--noir-ink)] sm:mx-0"
              >
                {/* empty, forced-open safe with the outline of the missing token */}
                <svg viewBox="0 0 80 80" className="h-24 w-24" fill="none" stroke="#e9dfc8" strokeWidth="1.6" strokeLinejoin="round">
                  <rect x="26" y="12" width="46" height="52" rx="3" />
                  <rect x="30" y="16" width="38" height="44" rx="1.5" strokeOpacity="0.5" />
                  <path d="M26 13 L9 19 L9 59 L26 63" />
                  <circle cx="16" cy="39" r="4.5" />
                  <path d="M16 34.5v2M16 41.5v2M11.5 39h2M18.5 39h2" strokeWidth="1" />
                  <path d="M20 47 l3 2 M21.5 45 l2.5 3" stroke="#b3261e" strokeWidth="1.2" />
                  <circle cx="49" cy="38" r="10" strokeDasharray="3 2.4" stroke="#c8a35a" />
                  <text x="49" y="42.5" textAnchor="middle" fontSize="12" fill="#c8a35a" stroke="none" fontFamily="inherit">?</text>
                  <path d="M30 52h38" strokeOpacity="0.5" />
                  <path d="M31 64v5M67 64v5" />
                </svg>
              </div>
              <div className="min-w-0 space-y-2">
                <p className="text-[10px] uppercase tracking-[0.25em] text-[var(--noir-ink)]/55">Afectado</p>
                <h4 className="-mt-1 text-xl font-bold leading-tight">{victim.name}</h4>
                <p className="text-[14px] leading-snug text-[var(--noir-ink)]/85">{victim.description}</p>
                <dl className="grid gap-1.5 pt-1 text-[13px]">
                  <div className="grid grid-cols-[auto_1fr] gap-2">
                    <dt className="uppercase tracking-[0.15em] text-[var(--noir-blood)]">Qué se robaron:</dt>
                    <dd>{victim.cause_of_death}</dd>
                  </div>
                  <div className="grid grid-cols-[auto_1fr] gap-2">
                    <dt className="uppercase tracking-[0.15em] text-[var(--noir-blood)]">Dónde se descubrió:</dt>
                    <dd>{victim.found_at}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </section>

          {/* suspects */}
          <section className="mt-10" aria-label="Sospechosos del robo">
            <SectionHeading icon={<Users className="h-4 w-4" aria-hidden />}>Sospechosos del robo</SectionHeading>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-x-5 gap-y-7 px-1 pt-2">
              {gameCase.suspects.map((s, i) => (
                <SuspectCard key={s.id} suspect={s} index={i} onAskAbout={onAskAbout} />
              ))}
            </div>
          </section>

          {/* evidence */}
          <section className="mt-10" aria-label="Evidencia">
            <SectionHeading icon={<FileSearch className="h-4 w-4" aria-hidden />}>Evidencia</SectionHeading>
            <EvidenceBoard evidence={gameCase.evidence} onAskAbout={onAskAbout} />
            <p className="mt-2 text-center text-[11px] italic text-[var(--noir-ink)]/55">
              Pasa el cursor o toca una pista para seguir sus hilos.
            </p>
          </section>
        </div>
      </div>

      <style>{`
        .um-paper {
          background-color: var(--noir-paper);
          background-image:
            url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.35  0 0 0 0 0.25  0 0 0 0 0.12  0 0 0 0.16 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>"),
            radial-gradient(ellipse at 15% 10%, rgba(255,250,235,0.55), transparent 55%),
            radial-gradient(ellipse at 90% 100%, rgba(120,80,30,0.28), transparent 55%),
            radial-gradient(circle at 85% 25%, rgba(140,95,40,0.12) 0 38px, transparent 40px),
            linear-gradient(180deg, rgba(0,0,0,0) 70%, rgba(110,75,30,0.12));
          box-shadow: inset 0 0 60px rgba(110,75,30,0.35), 0 6px 24px rgba(0,0,0,0.55);
        }
        .um-stamp {
          mix-blend-mode: multiply;
          mask-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='60'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='1.4' numOctaves='2'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.6'/></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>");
          -webkit-mask-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='60'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='1.4' numOctaves='2'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.6'/></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>");
        }
      `}</style>
    </div>
  );
}

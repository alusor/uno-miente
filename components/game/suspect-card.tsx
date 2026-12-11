"use client";

import { useId, useState, type CSSProperties } from "react";
import { ChevronDown, MessageCircleQuestion } from "lucide-react";
import type { Suspect } from "@/lib/game/types";
import { cn } from "@/lib/utils";

const ROTATIONS = [-2.2, 1.6, -1.1, 2.4, -1.8, 1.2];

function initials(name: string) {
  const words = name
    .split(/\s+/)
    .filter((w) => /^[A-ZÁÉÍÓÚÑÜ]/.test(w));
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  const result = picked.map((w) => w[0]).join("");
  return (result || name.slice(0, 2)).toUpperCase();
}

export function SuspectCard({
  suspect,
  index = 0,
  onAskAbout,
}: {
  suspect: Suspect;
  index?: number;
  onAskAbout?: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const alibiId = useId();
  const rotation = ROTATIONS[index % ROTATIONS.length];
  // Track by URL so a changed image_url resets the state.
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imageUrl = suspect.image_url && suspect.image_url !== failedUrl ? suspect.image_url : null;
  const imageLoaded = imageUrl !== null && loadedUrl === imageUrl;

  return (
    <article
      className="um-polaroid group relative bg-[#f6f1e6] p-2.5 pb-3 text-[var(--noir-ink)] shadow-[0_6px_14px_rgba(0,0,0,0.45),0_1px_2px_rgba(0,0,0,0.3)] [transform:rotate(var(--um-rot))] transition-transform duration-300 hover:z-10 hover:[transform:rotate(0deg)_scale(1.02)]"
      style={{ "--um-rot": `${rotation}deg` } as CSSProperties}
    >
      {/* tape */}
      <span
        aria-hidden
        className="absolute -top-2.5 left-1/2 h-5 w-16 -translate-x-1/2 rotate-[-3deg] bg-[rgba(233,223,200,0.75)] shadow-sm"
      />

      {/* mugshot */}
      <div className="um-mugshot relative flex aspect-square items-center justify-center overflow-hidden bg-[#2a2622]">
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt={`Retrato de ${suspect.name}`}
            loading="lazy"
            decoding="async"
            ref={(el) => {
              // Cached images can finish loading before hydration attaches onLoad.
              if (el?.complete && el.naturalWidth > 0 && loadedUrl !== imageUrl) setLoadedUrl(imageUrl);
            }}
            onLoad={() => setLoadedUrl(imageUrl)}
            onError={() => setFailedUrl(imageUrl)}
            className={cn(
              "absolute inset-0 z-[2] h-full w-full object-cover grayscale sepia-[0.25] contrast-[1.1] transition-opacity duration-700",
              imageLoaded ? "opacity-100" : "opacity-0",
            )}
          />
        )}
        <span
          aria-hidden={imageLoaded || undefined}
          className={cn(
            "relative z-[1] font-[inherit] text-4xl font-bold tracking-widest text-[var(--noir-paper)] opacity-90 [text-shadow:0_2px_0_rgba(0,0,0,0.6)]",
            imageLoaded && "invisible",
          )}
        >
          {initials(suspect.name)}
        </span>
        <span className="absolute bottom-1.5 left-1/2 z-[3] -translate-x-1/2 whitespace-nowrap bg-[var(--noir-ink)] px-1.5 py-0.5 text-[9px] uppercase tracking-[0.2em] text-[var(--noir-paper)] ring-1 ring-[var(--noir-paper)]/40">
          Sospechoso {suspect.id.replace(/\D/g, "") || index + 1}
        </span>
      </div>

      {/* caption */}
      <div className="mt-2.5 space-y-1">
        <h4 className="text-base font-bold leading-tight">{suspect.name}</h4>
        <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--noir-blood)]">
          {suspect.role}
        </p>
        <p className="text-[13px] leading-snug text-[var(--noir-ink)]/85">
          {suspect.description}
        </p>
      </div>

      {/* alibi */}
      <div className="mt-2 border-t border-dashed border-[var(--noir-ink)]/30 pt-1.5">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={alibiId}
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center justify-between text-[11px] uppercase tracking-[0.18em] text-[var(--noir-ink)]/70 hover:text-[var(--noir-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--noir-blood)]"
        >
          Coartada
          <ChevronDown
            className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
        <div
          id={alibiId}
          className={cn(
            "grid transition-[grid-template-rows] duration-300",
            open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <p className="overflow-hidden text-[13px] italic leading-snug text-[var(--noir-ink)]/85">
            <span className="block pt-1">“{suspect.alibi}”</span>
          </p>
        </div>
      </div>

      <style>{`
        .um-mugshot {
          background-image:
            repeating-linear-gradient(180deg, rgba(233,223,200,0.16) 0 1px, transparent 1px 14px),
            radial-gradient(ellipse at 50% 35%, rgba(233,223,200,0.12), transparent 65%);
        }
      `}</style>

      {onAskAbout && (
        <button
          type="button"
          onClick={() => onAskAbout(`¿Qué opinan de ${suspect.name}?`)}
          className="mt-2 inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.14em] text-[var(--noir-blood)] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--noir-blood)]"
        >
          <MessageCircleQuestion className="h-3.5 w-3.5" aria-hidden />
          Preguntar al equipo
        </button>
      )}
    </article>
  );
}

import { Atmosphere } from "@/components/landing/atmosphere";
import { PapelPicado, StringLights } from "@/components/landing/festive";
import { HeroDemo } from "@/components/landing/hero-demo";
import { HowToPlay } from "@/components/landing/how-to-play";
import { Leaderboard } from "@/components/landing/leaderboard";
import { TakeCase } from "@/components/landing/take-case";
import "@/components/landing/landing.css";

const TITLE_A = "UNO".split("");
const TITLE_B = "MIENTE".split("");

export default function Home() {
  return (
    <main className="um-root min-h-screen overflow-x-hidden">
      {/* HERO */}
      <section className="relative isolate overflow-hidden">
        <Atmosphere />
        <PapelPicado />
        <StringLights />

        <div className="relative z-[2] mx-auto grid w-full max-w-6xl items-center gap-8 px-5 pb-14 pt-24 sm:pt-28 lg:min-h-[100svh] lg:grid-cols-12 lg:gap-10 lg:pb-16">
          <div className="lg:col-span-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="um-type text-[11px] uppercase tracking-[0.25em] text-[var(--noir-muted)]">
                Expediente Nº 2412 · Navidad en CDMX
              </span>
              <span className="um-stamp um-type inline-block border-2 border-[var(--noir-blood)] px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest text-[var(--noir-blood)]">
                Confidencial
              </span>
            </div>

            <h1
              className="um-title um-display mt-4 font-black leading-[0.85] tracking-tight"
              aria-label="Uno Miente"
            >
              <span className="block text-[var(--noir-paper)]" aria-hidden>
                {TITLE_A.map((ch, i) => (
                  <span key={i} className="um-title-letter" style={{ animationDelay: `${i * 0.06}s` }}>
                    {ch}
                  </span>
                ))}
              </span>
              <span className="um-neon block" aria-hidden>
                {TITLE_B.map((ch, i) => (
                  <span key={i} className="um-title-letter" style={{ animationDelay: `${0.18 + i * 0.06}s` }}>
                    {ch}
                  </span>
                ))}
              </span>
            </h1>

            <p className="um-display mt-5 text-2xl font-bold italic leading-tight text-[var(--noir-brass)] sm:text-3xl">
              ¿Quién se robó los tokens de Navidad?
            </p>
            <p className="mt-3 max-w-md text-base leading-relaxed text-[color:color-mix(in_srgb,var(--noir-text)_85%,transparent)] sm:text-lg">
              Noir navideño en la CDMX. Resuelve el robo con{" "}
              <strong className="text-[var(--noir-text)]">tres detectives de IA</strong>…{" "}
              <span className="text-[var(--noir-blood)]">pero uno de ellos encubre al ladrón.</span>
            </p>

            <ul className="um-type mt-4 flex flex-wrap gap-2 text-[11px] uppercase tracking-widest">
              <li className="border border-[var(--noir-line)] bg-[color:color-mix(in_srgb,var(--noir-panel)_70%,transparent)] px-2 py-1 text-[var(--noir-muted)]">3 detectives IA</li>
              <li className="border border-[color:color-mix(in_srgb,var(--noir-blood)_60%,transparent)] bg-[color:color-mix(in_srgb,var(--noir-panel)_70%,transparent)] px-2 py-1 text-[var(--noir-blood)]">1 traidor</li>
              <li className="border border-[color:color-mix(in_srgb,var(--noir-brass)_50%,transparent)] bg-[color:color-mix(in_srgb,var(--noir-panel)_70%,transparent)] px-2 py-1 text-[var(--noir-brass)]">1 ladrón</li>
            </ul>

            <div className="mt-7">
              <TakeCase />
            </div>
          </div>

          <div className="lg:col-span-7">
            <HeroDemo />
            <p className="um-type mt-2 text-right text-[10px] uppercase tracking-widest text-[var(--noir-muted)]">
              Caso de ejemplo · cada partida es un caso nuevo
            </p>
          </div>
        </div>
      </section>

      <HowToPlay />
      <Leaderboard />

      <footer className="border-t border-[var(--noir-line)] bg-[var(--noir-panel)]">
        <div className="um-type mx-auto flex max-w-6xl flex-col gap-1 px-5 py-6 text-center text-xs text-[var(--noir-muted)] sm:flex-row sm:justify-between sm:text-left">
          <span>
            Hecho con <span className="text-[var(--noir-brass)]">Supabase</span> · Database · Auth · Edge Functions · Realtime
          </span>
          <span>Director: Claude Sonnet · Detectives: Claude Haiku</span>
        </div>
      </footer>
    </main>
  );
}

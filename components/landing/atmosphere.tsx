// Pure CSS noir atmosphere: optional photo, lamp, Christmas bokeh, rain, grain, lightning, vignette.
// Deterministic (no Math.random) so SSR and client markup match.

const DROPS = Array.from({ length: 55 }, (_, i) => {
  const r = (n: number) => ((i * 9301 + n * 49297) % 233280) / 233280;
  return {
    left: `${(r(1) * 130 - 5).toFixed(2)}%`,
    height: `${Math.round(50 + r(2) * 70)}px`,
    duration: `${(0.55 + r(3) * 0.6).toFixed(2)}s`,
    delay: `-${(r(4) * 2).toFixed(2)}s`,
    opacity: (0.25 + r(5) * 0.6).toFixed(2),
  };
});

export function Atmosphere() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {/* Optional photo layer: if the file is missing, the gradients below still carry the scene. */}
      {/* Static poster underneath, animated loop on top. CSS backgrounds never block first paint. */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-45"
        style={{ backgroundImage: "url(/hero-noir.webp)", filter: "brightness(0.7) saturate(0.85)" }}
      />
      <div
        className="absolute inset-0 bg-cover bg-center opacity-55"
        style={{ backgroundImage: "url(/anim/hero-loop.webp)", filter: "brightness(0.75) saturate(0.9)" }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[var(--noir-bg)] via-[color:color-mix(in_srgb,var(--noir-bg)_70%,transparent)] to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[var(--noir-bg)] to-transparent" />
      <div className="um-lamp" />
      {/* Esferas: blurred Christmas-light bokeh in nochebuena red and brass */}
      <span className="um-esfera" style={{ left: "62%", top: "12%", width: 90, height: 90, background: "#b3261e" }} />
      <span className="um-esfera" style={{ left: "84%", top: "38%", width: 60, height: 60, background: "#c8a35a", animationDelay: "-3s" }} />
      <span className="um-esfera" style={{ left: "8%", top: "70%", width: 70, height: 70, background: "#b3261e", animationDelay: "-5s" }} />
      <span className="um-esfera" style={{ left: "44%", top: "84%", width: 50, height: 50, background: "#2f5d46", animationDelay: "-2s" }} />
      {DROPS.map((d, i) => (
        <span
          key={i}
          className="um-rain-drop"
          style={{
            left: d.left,
            height: d.height,
            animationDuration: d.duration,
            animationDelay: d.delay,
            opacity: Number(d.opacity),
          }}
        />
      ))}
      <div className="um-flash" />
      <div className="um-grain" />
      <div className="um-vignette" />
    </div>
  );
}

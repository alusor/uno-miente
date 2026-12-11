// Christmas-in-CDMX touches, kept noir: muted papel picado + a strand of warm lights.
// Pure CSS/SVG, deterministic markup.

const FLAG_COLORS = ["#b3261e", "#c8a35a", "#2f5d46", "#8e3a6b", "#e9dfc8", "#b3261e", "#c8a35a", "#2f5d46"];
const FLAGS = Array.from({ length: 16 }, (_, i) => ({
  color: FLAG_COLORS[i % FLAG_COLORS.length],
  delay: `-${((i * 0.37) % 3).toFixed(2)}s`,
}));

const BULBS = Array.from({ length: 18 }, (_, i) => {
  const t = (i + 0.5) / 18;
  return {
    x: t * 1000,
    y: 14 + Math.sin(t * Math.PI * 3) * 8 + 10,
    color: ["#ffcf7a", "#ff6b5a", "#ffe3a3", "#7fd1a8"][i % 4],
    delay: `${((i * 0.61) % 2.4).toFixed(2)}s`,
  };
});

export function PapelPicado() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-14 sm:h-16" aria-hidden>
      <div className="absolute inset-x-0 top-1 h-px bg-[color:color-mix(in_srgb,var(--noir-muted)_50%,transparent)]" />
      <div className="flex h-full w-full">
        {FLAGS.map((f, i) => (
          <div
            key={i}
            className="um-flag mx-[1px] h-full flex-1"
            style={{ background: f.color, animationDelay: f.delay }}
          />
        ))}
      </div>
    </div>
  );
}

export function StringLights() {
  return (
    <svg
      viewBox="0 0 1000 40"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 top-14 z-[1] h-8 w-full sm:top-16"
      aria-hidden
    >
      <path
        d={`M0 18 ${BULBS.map((b) => `L${b.x.toFixed(1)} ${(b.y - 4).toFixed(1)}`).join(" ")} L1000 18`}
        fill="none"
        stroke="#3a332b"
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      />
      {BULBS.map((b, i) => (
        <ellipse
          key={i}
          cx={b.x}
          cy={b.y}
          rx="3.2"
          ry="5"
          fill={b.color}
          className="um-bulb"
          style={{ animationDelay: b.delay, color: b.color }}
        />
      ))}
    </svg>
  );
}

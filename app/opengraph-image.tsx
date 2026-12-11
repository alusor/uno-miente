import { ImageResponse } from "next/og";

export const alt = "Uno Miente — ¿Quién se robó los tokens de Navidad?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const FLAGS = ["#b3261e", "#c8a35a", "#2f5d46", "#8e3a6b", "#e9dfc8", "#b3261e", "#c8a35a", "#2f5d46", "#8e3a6b", "#e9dfc8", "#b3261e", "#c8a35a"];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          position: "relative",
          background: "radial-gradient(circle at 18% 10%, rgba(200,163,90,0.35) 0%, rgba(11,10,9,1) 55%)",
          backgroundColor: "#0b0a09",
          color: "#ece6da",
          padding: "0 80px",
        }}
      >
        <div style={{ display: "flex", position: "absolute", top: 0, left: 0, right: 0, height: 56 }}>
          {FLAGS.map((c, i) => (
            <div key={i} style={{ display: "flex", flex: 1, margin: "0 2px", height: 56, backgroundColor: c, opacity: 0.55 }} />
          ))}
        </div>
        <svg
          width="1200"
          height="630"
          viewBox="0 0 1200 630"
          style={{ position: "absolute", top: 0, left: 0 }}
        >
          <path d="M760 170 Q880 300 1060 220" stroke="#b3261e" strokeWidth="5" fill="none" />
          <path d="M760 170 Q820 420 930 470" stroke="#b3261e" strokeWidth="5" fill="none" />
          <path d="M1060 220 Q1010 420 930 470" stroke="#c8a35a" strokeWidth="4" fill="none" strokeDasharray="12 10" />
          <circle cx="760" cy="170" r="12" fill="#b3261e" />
          <circle cx="1060" cy="220" r="12" fill="#b3261e" />
          <circle cx="930" cy="470" r="12" fill="#b3261e" />
        </svg>
        <div style={{ display: "flex", marginTop: 130, fontSize: 26, letterSpacing: 6, color: "#8f877a" }}>
          EXPEDIENTE Nº 2412 · NAVIDAD EN CDMX
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 16, fontSize: 150, fontWeight: 800, lineHeight: 0.9, letterSpacing: -4 }}>
          <div style={{ display: "flex", color: "#e9dfc8" }}>UNO</div>
          <div style={{ display: "flex", color: "#b3261e" }}>MIENTE</div>
        </div>
        <div style={{ display: "flex", marginTop: 30, fontSize: 40, color: "#c8a35a" }}>
          ¿Quién se robó los tokens de Navidad?
        </div>
        <div style={{ display: "flex", marginTop: 14, fontSize: 28, color: "#ece6da", opacity: 0.85 }}>
          3 detectives IA · 1 traidor · 1 ladrón
        </div>
      </div>
    ),
    { ...size },
  );
}

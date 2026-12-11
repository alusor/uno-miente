// Static demo case (Navidad en CDMX token heist) for the landing hero. No network — scripted and looped client-side.

export type DemoDetective = {
  id: "t1" | "t2" | "t3";
  name: string;
  short: string;
  color: string;
  emoji: string;
};

export type DemoCard = {
  id: string;
  kind: "victim" | "evidence" | "suspect";
  label: string;
  sub: string;
  emoji: string;
  // center position inside a 400x300 board
  x: number;
  y: number;
  tilt: number;
};

export type DemoLink = {
  id: string;
  from: string;
  to: string;
  dashed?: boolean;
};

export type DemoLine =
  | { kind: "narrator"; text: string }
  | { kind: "detective"; who: DemoDetective["id"]; text: string; link?: string }
  | { kind: "twist"; text: string };

export const DEMO_CASE = {
  number: "2412",
  title: "El robo de los tokens de Tamal Labs",
  setting: "Posada de oficina, colonia Roma, CDMX · 23 de diciembre",
};

export const DEMO_DETECTIVES: Record<DemoDetective["id"], DemoDetective> = {
  t1: { id: "t1", name: "Det. Ruiz", short: "Ruiz", color: "#c8a35a", emoji: "🕵️" },
  t2: { id: "t2", name: "Det. Salgado", short: "Salgado", color: "#6f9bb8", emoji: "🧣" },
  t3: { id: "t3", name: "Det. Cordero", short: "Cordero", color: "#9a7fb6", emoji: "🎩" },
};

export const DEMO_CARDS: DemoCard[] = [
  { id: "victim", kind: "victim", label: "Tokens de IA", sub: "Saldo: $0", emoji: "🪙", x: 200, y: 112, tilt: -2 },
  { id: "reloj", kind: "evidence", label: "Log", sub: "11:47 p.m.", emoji: "📟", x: 64, y: 64, tilt: -6 },
  { id: "copa", kind: "evidence", label: "Ponche", sub: "Junto a la laptop", emoji: "☕", x: 336, y: 62, tilt: 5 },
  { id: "telegrama", kind: "evidence", label: "Post-it", sub: "“la API key es…”", emoji: "📝", x: 66, y: 232, tilt: 4 },
  { id: "rosaura", kind: "suspect", label: "Rosaura", sub: "La DJ", emoji: "🎧", x: 334, y: 230, tilt: -4 },
  { id: "barragan", kind: "suspect", label: "Barragán", sub: "El inversionista", emoji: "💼", x: 200, y: 240, tilt: 2 },
];

export const DEMO_LINKS: DemoLink[] = [
  { id: "l1", from: "reloj", to: "victim" },
  { id: "l2", from: "copa", to: "rosaura" },
  { id: "l3", from: "telegrama", to: "barragan" },
  { id: "l4", from: "reloj", to: "barragan", dashed: true },
];

// The script. `link` draws a red string on the board when the line appears.
export const DEMO_SCRIPT: DemoLine[] = [
  { kind: "narrator", text: "Posada de Tamal Labs, en la Roma. Alguien vació sus créditos de IA la noche antes del demo day." },
  { kind: "detective", who: "t2", text: "El log marca el retiro de tokens a las 11:47 p.m.", link: "l1" },
  { kind: "detective", who: "t3", text: "Había ponche junto a la laptop… la DJ estuvo ahí.", link: "l2" },
  { kind: "detective", who: "t1", text: "Olvídense de ella. El post-it tiene la API key: fue Barragán.", link: "l3" },
  { kind: "detective", who: "t2", text: "Raro. A las 11:47 Barragán le pegaba a la piñata. 30 testigos.", link: "l4" },
  { kind: "detective", who: "t3", text: "Ruiz… ¿por qué tanta prisa por culpar al inversionista?" },
  { kind: "twist", text: "…¿y si Ruiz está mintiendo?" },
];

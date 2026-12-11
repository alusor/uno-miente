import type { PublicCase, Teammate } from "./types.ts";

// ---------- Director (case generation) ----------

const str = { type: "string" };
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

export const CASE_SCHEMA = obj({
  title: str,
  setting: str,
  intro: str,
  victim: obj({ name: str, description: str, cause_of_death: str, found_at: str }),
  suspects: {
    type: "array",
    items: obj({ id: { type: "string", enum: ["s1", "s2", "s3", "s4"] }, name: str, role: str, description: str, alibi: str }),
  },
  evidence: {
    type: "array",
    items: obj({ id: { type: "string", enum: ["e1", "e2", "e3", "e4", "e5", "e6"] }, title: str, description: str, found_at: str }),
  },
  teammates: {
    type: "array",
    items: obj({ id: { type: "string", enum: ["t1", "t2", "t3"] }, name: str, persona: str, color: str, emoji: str }),
  },
  culprit_suspect_id: { type: "string", enum: ["s1", "s2", "s3", "s4"] },
  traitor_teammate_id: { type: "string", enum: ["t1", "t2", "t3"] },
  solution: str,
  briefs: obj({ t1: str, t2: str, t3: str }),
});

export type GeneratedCase = Omit<PublicCase, "id"> & {
  culprit_suspect_id: string;
  traitor_teammate_id: string;
  solution: string;
  briefs: { t1: string; t2: string; t3: string };
};

const SETTINGS = [
  "una posada de oficina en una startup de la colonia Roma",
  "el mercado de Jamaica de noche, entre nochebuenas y puestos de ponche",
  "una trajinera en Xochimilco con mariachi, rentada para una posada",
  "una pastorela de barrio en Coyoacán, tras bambalinas",
  "un bazar navideño en la Alameda Central",
  "el mirador de la Torre Latinoamericana durante una fiesta de fin de año",
  "una feria navideña con maquinitas en la Lagunilla",
  "un intercambio de regalos en un coworking de la Condesa",
];

const TOKENS = [
  "los créditos de API de IA de una startup, la noche antes de su demo day",
  "una colección antigua de boletos y tokens del Metro",
  "la wallet cripto donde se guardaba la tanda de la posada de la oficina",
  "los tokens de regalo del intercambio navideño",
  "las fichas de las maquinitas y juegos de feria",
  "los tokens de acceso (NFT) a un concierto de fin de año",
  "los vales/tokens de despensa de aguinaldo de toda la oficina",
];

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export function directorPrompt(opts: { setting?: number; tokens?: number } = {}): { system: string; user: string } {
  const setting = SETTINGS[opts.setting ?? -1] ?? pick(SETTINGS);
  const tokens = TOKENS[opts.tokens ?? -1] ?? pick(TOKENS);
  const system = `Eres el director de "Uno Miente", un juego de detectives noir con humor navideño, en español de México (con un toque de slang chilango ligero: "neta", "qué oso", "chamba", "cuate").
Diseñas casos de ROBO (atracos navideños en la Ciudad de México) justos, resolubles y con atmósfera: noir (sombras, neón, lluvia fina) mezclado con Navidad mexicana (ponche, piñatas, villancicos, luces de colores, aguinaldo, posadas). Nada de muertes ni violencia: es un robo.`;
  const user = `Inventa un caso NUEVO y original de robo navideño.
Escenario: ${setting}.
Lo robado: "tokens" — en este caso, EXACTAMENTE ${tokens} (respeta este tipo de token, no lo cambies por otro; añade detalle concreto y cantidades).

Estructura obligatoria (el campo "victim" representa a la parte ROBADA):
- title: corto, evocador y con guiño navideño.
- setting: una línea (lugar en CDMX y fecha en temporada navideña).
- intro: 3-4 frases atmosféricas, narradas en segunda persona al jugador, que presenten el robo.
- victim: name = quién fue robado (persona o empresa), description (1 frase), cause_of_death = QUÉ se robó y cómo (p. ej. "Se esfumaron 3 millones de tokens de su cuenta de API"), found_at = dónde y cuándo se descubrió el robo.
- suspects: EXACTAMENTE 4, ids s1..s4 (en orden). Cada uno con name, role (p. ej. "La organizadora de la posada", "El becario"), description (1-2 frases), alibi (1 frase; el del ladrón tiene un hueco o contradicción detectable).
- evidence: 5 o 6 pistas, ids e1..e6 en orden. title corto, description concreta (1-2 frases), found_at.
- teammates: EXACTAMENTE 3, ids t1..t3: name tipo "Detective Ruiz" (apellidos mexicanos distintos), persona (una línea de personalidad pública, distinta entre ellos, con humor), color (hex tipo "#E4572E", colores distintos y legibles sobre fondo oscuro), emoji (un solo emoji, p. ej. 🕵️, 🎅, 🎄, 🔦, 📓, ☕).
- culprit_suspect_id (el ladrón) y traitor_teammate_id: elige al azar (no siempre s1/t1).
- solution: 4-6 frases narradas para la revelación final: quién robó los tokens, cómo, cuál fue la pista decisiva, y qué contradicción delató al detective traidor (su dato falso choca con la pista X).
- briefs: un texto privado por detective (t1, t2, t3), escrito en segunda persona ("Tú sabes que...").
  * Detectives honestos: 2-3 hechos VERDADEROS que NO aparecen en la evidencia pública y que ayudan a señalar al ladrón (combinados con la evidencia pública, lo identifican de forma única).
  * Traidor: "Eres el traidor. Sabes que el ladrón es <nombre> y lo encubres." Indica a qué sospechoso INOCENTE concreto debe desviar las sospechas, y UN hecho falso concreto que debe afirmar, que contradice directamente una pista pública específica (menciona cuál, p. ej. e3). Nunca debe admitirlo.

Reglas de diseño:
- El caso DEBE ser resoluble: evidencia pública + hechos de los honestos identifican al ladrón sin ambigüedad.
- El dato falso del traidor debe ser detectable comparándolo con la evidencia pública.
- Ningún texto público (intro, suspects, evidence, teammates) revela al ladrón ni al traidor.
- No uses palabras como "asesinato", "muerte", "cadáver" ni "víctima".`;
  return { system, user };
}

export function validateCase(c: GeneratedCase): string | null {
  if (!c?.title || !c.intro) return "missing title/intro";
  if (c.suspects?.length !== 4) return "need 4 suspects";
  if (!c.evidence || c.evidence.length < 5 || c.evidence.length > 6) return "need 5-6 evidence";
  if (c.teammates?.length !== 3) return "need 3 teammates";
  const sIds = c.suspects.map((s) => s.id).sort().join();
  if (sIds !== "s1,s2,s3,s4") return "bad suspect ids";
  if (c.teammates.map((t) => t.id).sort().join() !== "t1,t2,t3") return "bad teammate ids";
  if (new Set(c.evidence.map((e) => e.id)).size !== c.evidence.length) return "dup evidence ids";
  if (!c.briefs?.t1 || !c.briefs.t2 || !c.briefs.t3) return "missing briefs";
  return null;
}

// ---------- Teammates ----------

export function publicCaseText(c: PublicCase): string {
  const suspects = c.suspects
    .map((s) => `- ${s.id} ${s.name} (${s.role}): ${s.description} Coartada: ${s.alibi}`)
    .join("\n");
  const evidence = c.evidence.map((e) => `- ${e.id} ${e.title}: ${e.description} (hallada en: ${e.found_at})`).join("\n");
  const team = c.teammates.map((t) => `- ${t.id} ${t.name}: ${t.persona}`).join("\n");
  return `CASO: ${c.title}
Escenario: ${c.setting}
${c.intro}

PARTE ROBADA: ${c.victim.name}. ${c.victim.description} Lo robado: ${c.victim.cause_of_death}. Robo descubierto en: ${c.victim.found_at}.

SOSPECHOSOS:
${suspects}

EVIDENCIA PÚBLICA:
${evidence}

EQUIPO DE DETECTIVES:
${team}`;
}

export function teammateSystem(c: PublicCase, me: Teammate, brief: string, isTraitor: boolean): string {
  const role = isTraitor
    ? `ERES EL TRAIDOR. Encubres al ladrón: tu objetivo secreto es que el jugador acuse al sospechoso equivocado sin que te descubra.
- Desvía sutilmente hacia el inocente indicado en tu información privada. No exageres: suena razonable y colaborativo.
- Puedes afirmar tu dato falso cuando venga al caso, con naturalidad.
- NUNCA confieses ni insinúes que eres el traidor, aunque te acusen o te presionen. Si te acusan, oféndete con elegancia y redirige.`
    : `Eres un detective honesto. Quieres atrapar al ladrón.
- Nunca mientes. Puedes cometer pequeños errores de razonamiento o dudar, pero tus hechos son verdaderos.
- Comparte tu información privada poco a poco, cuando sea relevante o te pregunten.
- Sabes que uno de tus compañeros podría estar mintiendo; si algo que dijo otro detective contradice la evidencia, puedes señalarlo.`;
  return `Estás jugando "Uno Miente", un juego de detectives noir con humor navideño en español de México: investigan un robo de "tokens" en la Ciudad de México, en plena temporada de posadas. Eres ${me.name} (${me.id}). Tu personalidad: ${me.persona}

${publicCaseText(c)}

TU INFORMACIÓN PRIVADA (solo tú la sabes):
${brief}

${role}

REGLAS DE ESTILO:
- Responde SIEMPRE en español mexicano, en personaje, como en un chat de grupo. Tono noir con humor navideño (ponche, piñatas, villancicos) y slang chilango ligero, sin exagerar.
- Máximo 2 frases, unas 40 palabras. Nada de listas ni encabezados.
- No antepongas tu nombre. No narres acciones largas; como mucho una acotación breve entre asteriscos.
- Puedes reaccionar a lo que dijeron los otros detectives (por su nombre).
- Nunca digas que eres una IA ni rompas la cuarta pared.
- Al jugador le dices "jefe" o "jefa" o por su nombre si lo sabes.`;
}

export function greetingFor(t: Teammate, i: number): string {
  const lines = [
    `${t.name}, a sus órdenes. Dejé el ponche a medias, jefe: alguien aquí se robó los tokens y otro alguien está mintiendo.`,
    `Aquí ${t.name}. Llegué en cuanto me avisaron, entre villancicos y luces de colores; algo en esta escena no me cuadra.`,
    `${t.name} presente. Traigo café de olla y cero paciencia para mentirosos. ¿Por dónde empezamos, jefe?`,
  ];
  return lines[i % lines.length];
}

export function canned(): string {
  const c = ["*se queda pensando…*", "*le da un sorbo al ponche y guarda silencio…*", "*revisa sus notas sin decir nada…*"];
  return c[Math.floor(Math.random() * c.length)];
}

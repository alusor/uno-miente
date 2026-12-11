import { corsHeaders, errorResponse, json } from "../_shared/cors.ts";
import { adminClient, getUserId } from "../_shared/clients.ts";
import { anthropic, cleanLine, TEAMMATE_MODEL, textOf } from "../_shared/anthropic.ts";
import { canned, teammateSystem } from "../_shared/prompts.ts";
import { loadGame } from "../_shared/game.ts";
import type { ChatMessage, ChatRequest, ChatResponse, Teammate } from "../_shared/types.ts";
import type Anthropic from "npm:@anthropic-ai/sdk";

const MAX_PLAYER_MESSAGES = 40;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const uid = await getUserId(req);
  if (!uid) return errorResponse(401, "unauthorized", "Sesión inválida");

  let body: ChatRequest;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "bad_request", "JSON inválido");
  }
  const content = typeof body?.content === "string" ? body.content.trim().slice(0, 500) : "";
  if (!body?.game_id || !content) return errorResponse(400, "bad_request", "Faltan game_id o content");

  const db = adminClient();
  const loaded = await loadGame(db, body.game_id);
  if (!loaded || loaded.game.player_id !== uid) return errorResponse(404, "not_found", "Partida no encontrada");
  if (loaded.game.ended_at) return errorResponse(409, "game_ended", "La partida ya terminó");
  const { case: c, secrets } = loaded;

  const targets: Teammate[] = body.to === "all" || !body.to
    ? c.teammates
    : c.teammates.filter((t) => t.id === body.to);
  if (targets.length === 0) return errorResponse(400, "bad_request", "Destinatario inválido");

  const { count } = await db
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("game_id", loaded.game.id)
    .eq("author", "player");
  if ((count ?? 0) >= MAX_PLAYER_MESSAGES) {
    return errorResponse(429, "message_limit", "Se acabó el tiempo de interrogatorio: es hora de acusar");
  }

  const { error: pErr } = await db.from("messages").insert({ game_id: loaded.game.id, author: "player", content });
  if (pErr) return errorResponse(500, "db_error", pErr.message);

  const { data: recent } = await db
    .from("messages")
    .select("author,content")
    .eq("game_id", loaded.game.id)
    .order("id", { ascending: false })
    .limit(30);
  const playerLabel = loaded.game.player_name ? `${loaded.game.player_name} (jefe)` : "Jefe";
  const nameOf = (a: string) =>
    a === "player" ? playerLabel : a === "narrator" ? "Narrador" : c.teammates.find((t) => t.id === a)?.name ?? a;
  const transcript = (recent ?? []).reverse().map((m) => `${nameOf(m.author)}: ${m.content}`).join("\n");

  const addressed = targets.length === 1
    ? "El jefe te está hablando a ti directamente."
    : "El jefe le habla a todo el equipo; cada detective responde por su cuenta.";

  const inserted: ChatMessage[] = [];
  await Promise.all(targets.map(async (t) => {
    let reply = canned();
    try {
      const res = await anthropic.messages.create({
        model: TEAMMATE_MODEL,
        max_tokens: 1024,
        system: teammateSystem(c, t, secrets.briefs[t.id] ?? "", t.id === secrets.traitor_teammate_id),
        messages: [{
          role: "user",
          content: `Conversación reciente del grupo:\n${transcript}\n\n${addressed}\nResponde ahora como ${t.name}: solo tu mensaje, máximo 2 frases.`,
        }],
        output_config: { effort: "low" },
      } as unknown as Anthropic.MessageCreateParamsNonStreaming);
      if (res.stop_reason !== "refusal") {
        const text = cleanLine(textOf(res));
        if (text) reply = text;
      }
    } catch (e) {
      console.error("teammate failed", t.id, e);
    }
    // Insert as each one finishes, so replies stream in over Realtime in natural order.
    const { data } = await db.from("messages").insert({ game_id: loaded.game.id, author: t.id, content: reply }).select("*").single();
    if (data) inserted.push(data as ChatMessage);
  }));

  inserted.sort((a, b) => a.id - b.id);
  const res: ChatResponse = { messages: inserted };
  return json(res);
});

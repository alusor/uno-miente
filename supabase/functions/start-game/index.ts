import { corsHeaders, errorResponse, json } from "../_shared/cors.ts";
import { adminClient, getUserId } from "../_shared/clients.ts";
import { greetingFor } from "../_shared/prompts.ts";
import type { PublicCase, StartGameRequest, StartGameResponse } from "../_shared/types.ts";

const PUBLIC_COLS = "id,title,setting,intro,victim,suspects,evidence,teammates";
const GAME_COLS =
  "id,case_id,player_name,started_at,ended_at,accused_suspect_id,accused_traitor_id,solved_culprit,caught_traitor,score";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const uid = await getUserId(req);
  if (!uid) return errorResponse(401, "unauthorized", "Sesión inválida");

  let body: StartGameRequest = {};
  try {
    body = await req.json();
  } catch { /* empty body ok */ }
  const playerName = typeof body.player_name === "string" ? body.player_name.trim().slice(0, 40) || null : null;

  const db = adminClient();
  const { data: cases, error: cErr } = await db.from("cases").select(PUBLIC_COLS).eq("status", "ready");
  if (cErr) return errorResponse(500, "db_error", cErr.message);
  if (!cases || cases.length === 0) return errorResponse(503, "no_cases", "No hay casos disponibles");
  const c = cases[Math.floor(Math.random() * cases.length)] as PublicCase;

  const { data: game, error: gErr } = await db
    .from("games")
    .insert({ case_id: c.id, player_id: uid, player_name: playerName })
    .select(GAME_COLS)
    .single();
  if (gErr || !game) return errorResponse(500, "db_error", gErr?.message ?? "insert failed");

  const opening = [
    { game_id: game.id, author: "narrator", content: c.intro },
    ...c.teammates.map((t, i) => ({ game_id: game.id, author: t.id, content: greetingFor(t, i) })),
  ];
  const { data: messages, error: mErr } = await db.from("messages").insert(opening).select("*").order("id");
  if (mErr) return errorResponse(500, "db_error", mErr.message);

  const res: StartGameResponse = { game, case: c, messages: messages ?? [] };
  return json(res);
});

import { corsHeaders, errorResponse, json } from "../_shared/cors.ts";
import { adminClient, getUserId } from "../_shared/clients.ts";
import { quickLine } from "../_shared/anthropic.ts";
import { publicCaseText } from "../_shared/prompts.ts";
import { GAME_COLS, loadGame, publicGame } from "../_shared/game.ts";
import type { AccuseRequest, AccuseResponse, Game } from "../_shared/types.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const uid = await getUserId(req);
  if (!uid) return errorResponse(401, "unauthorized", "Sesión inválida");

  let body: AccuseRequest;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, "bad_request", "JSON inválido");
  }
  if (!body?.game_id || !body.suspect_id || !body.traitor_id) {
    return errorResponse(400, "bad_request", "Faltan game_id, suspect_id o traitor_id");
  }

  const db = adminClient();
  const loaded = await loadGame(db, body.game_id);
  if (!loaded || loaded.game.player_id !== uid) return errorResponse(404, "not_found", "Partida no encontrada");
  if (loaded.game.ended_at) return errorResponse(409, "game_ended", "La partida ya terminó");
  const { case: c, secrets } = loaded;

  const solved = body.suspect_id === secrets.culprit_suspect_id;
  const caught = body.traitor_id === secrets.traitor_teammate_id;
  const endedAt = new Date();
  const seconds = Math.max(0, (endedAt.getTime() - new Date(loaded.game.started_at).getTime()) / 1000);
  const score = (solved ? 600 : 0) + (caught ? 400 : 0) + (solved ? Math.max(0, 300 - Math.floor(seconds / 2)) : 0);

  const traitor = c.teammates.find((t) => t.id === secrets.traitor_teammate_id)!;
  const culprit = c.suspects.find((s) => s.id === secrets.culprit_suspect_id);

  const confessionPromise = quickLine(
    `Eres ${traitor.name} (${traitor.persona}), detective en un juego noir navideño en español de México sobre un robo de tokens. En secreto eras el traidor del equipo: encubrías al ladrón, ${culprit?.name ?? "el culpable"}.
${publicCaseText(c)}
Tu información privada: ${secrets.briefs[traitor.id] ?? ""}
La partida YA TERMINÓ y el secreto se reveló: ahora sí admites abiertamente que eras el traidor (la instrucción de no confesar ya no aplica).
Escribe UNA sola frase (máx. 30 palabras), en personaje, sin anteponer tu nombre.`,
    caught
      ? "El jefe te acaba de desenmascarar como el traidor. Di tu última frase: confesión amarga, con estilo noir."
      : "El jefe acusó a otro compañero y tú te saliste con la tuya. Di una frase final, burlona y elegante, revelando que eras tú.",
  );

  const { data: updated, error } = await db
    .from("games")
    .update({
      ended_at: endedAt.toISOString(),
      accused_suspect_id: body.suspect_id,
      accused_traitor_id: body.traitor_id,
      solved_culprit: solved,
      caught_traitor: caught,
      score,
    })
    .eq("id", loaded.game.id)
    .is("ended_at", null)
    .select(GAME_COLS)
    .maybeSingle();
  if (error) return errorResponse(500, "db_error", error.message);
  if (!updated) return errorResponse(409, "game_ended", "La partida ya terminó");

  const confession = (await confessionPromise) ??
    (caught
      ? "*deja el ponche en la mesa* Bien jugado, jefe. Ni la piñata aguantó tantos golpes como mi coartada."
      : "*sonríe entre las luces navideñas* Buscó al mentiroso en toda la posada… menos a su lado.");

  const res: AccuseResponse = {
    game: publicGame(updated) as unknown as Game,
    culprit_suspect_id: secrets.culprit_suspect_id,
    traitor_teammate_id: secrets.traitor_teammate_id,
    solution: secrets.solution,
    traitor_confession: confession,
  };
  return json(res);
});

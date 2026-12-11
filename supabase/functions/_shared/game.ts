import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { PublicCase } from "./types.ts";

export const GAME_COLS =
  "id,case_id,player_id,player_name,started_at,ended_at,accused_suspect_id,accused_traitor_id,solved_culprit,caught_traitor,score";
export const PUBLIC_CASE_COLS = "id,title,setting,intro,victim,suspects,evidence,teammates";

export type Secrets = {
  culprit_suspect_id: string;
  traitor_teammate_id: string;
  solution: string;
  briefs: Record<string, string>;
};

export async function loadGame(db: SupabaseClient, gameId: string) {
  const { data: game } = await db.from("games").select(GAME_COLS).eq("id", gameId).maybeSingle();
  if (!game) return null;
  const [{ data: c }, { data: s }] = await Promise.all([
    db.from("cases").select(PUBLIC_CASE_COLS).eq("id", game.case_id).single(),
    db.from("case_secrets").select("culprit_suspect_id,traitor_teammate_id,solution,briefs").eq("case_id", game.case_id).single(),
  ]);
  if (!c || !s) return null;
  return { game, case: c as PublicCase, secrets: s as Secrets };
}

export function publicGame(g: Record<string, unknown>) {
  const { player_id: _omit, ...rest } = g;
  return rest;
}

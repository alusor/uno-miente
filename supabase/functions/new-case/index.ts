import Anthropic from "npm:@anthropic-ai/sdk";
import { corsHeaders, errorResponse, json } from "../_shared/cors.ts";
import { adminClient, isServiceRole } from "../_shared/clients.ts";
import { anthropic, DIRECTOR_MODEL, textOf } from "../_shared/anthropic.ts";
import { CASE_SCHEMA, directorPrompt, type GeneratedCase, validateCase } from "../_shared/prompts.ts";

async function generate(opts: { setting?: number; tokens?: number }): Promise<GeneratedCase> {
  const { system, user } = directorPrompt(opts);
  const stream = anthropic.messages.stream({
    model: DIRECTOR_MODEL,
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content: user }],
    output_config: { effort: "medium", format: { type: "json_schema", schema: CASE_SCHEMA } },
  } as unknown as Anthropic.MessageStreamParams);
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") throw new Error("director refused");
  if (msg.stop_reason === "max_tokens") throw new Error("director hit max_tokens");
  const parsed = JSON.parse(textOf(msg)) as GeneratedCase;
  const err = validateCase(parsed);
  if (err) throw new Error(`invalid case: ${err}`);
  return parsed;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (!isServiceRole(req)) return errorResponse(401, "unauthorized", "Admin only");

  // Optional body: { setting?: number, tokens?: number } — indexes into SETTINGS / TOKENS to force variety.
  let opts: { setting?: number; tokens?: number } = {};
  try {
    opts = await req.json();
  } catch { /* empty body */ }
  let c: GeneratedCase | null = null;
  let lastErr = "";
  for (let attempt = 0; attempt < 2 && !c; attempt++) {
    try {
      c = await generate(opts);
    } catch (e) {
      lastErr = String(e);
      console.error("generate failed", e);
    }
  }
  if (!c) return errorResponse(502, "generation_failed", lastErr);

  const db = adminClient();
  const { data: row, error } = await db
    .from("cases")
    .insert({
      title: c.title,
      setting: c.setting,
      intro: c.intro,
      victim: c.victim,
      suspects: c.suspects,
      evidence: c.evidence,
      teammates: c.teammates,
      status: "ready",
    })
    .select("id")
    .single();
  if (error || !row) return errorResponse(500, "db_error", error?.message ?? "insert failed");

  const { error: secErr } = await db.from("case_secrets").insert({
    case_id: row.id,
    culprit_suspect_id: c.culprit_suspect_id,
    traitor_teammate_id: c.traitor_teammate_id,
    solution: c.solution,
    briefs: c.briefs,
  });
  if (secErr) {
    await db.from("cases").delete().eq("id", row.id);
    return errorResponse(500, "db_error", secErr.message);
  }
  return json({ id: row.id, title: c.title });
});

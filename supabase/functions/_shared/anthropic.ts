import Anthropic from "npm:@anthropic-ai/sdk";

export const DIRECTOR_MODEL = "claude-sonnet-5-5";
export const TEAMMATE_MODEL = "claude-haiku-5-5";

export const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

export function textOf(msg: Anthropic.Message): string {
  return msg.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

/** Short in-character line from a teammate. Returns null on refusal/failure. */
export async function quickLine(system: string, user: string, maxTokens = 1024): Promise<string | null> {
  try {
    const res = await anthropic.messages.create({
      model: TEAMMATE_MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: user }],
      output_config: { effort: "low" },
    } as Anthropic.MessageCreateParamsNonStreaming);
    if (res.stop_reason === "refusal") return null;
    const text = cleanLine(textOf(res));
    return text || null;
  } catch (e) {
    console.error("quickLine failed", e);
    return null;
  }
}

/** Strips speaker prefixes / quotes the model sometimes adds. */
export function cleanLine(text: string): string {
  let t = text.trim();
  t = t.replace(/^\s*\*\*?[^*\n]{1,40}\*\*?\s*:\s*/, ""); // **Detective X:**
  t = t.replace(/^\s*(Detective|Det\.)\s+[^:\n]{1,30}:\s*/i, "");
  t = t.replace(/^["“](.*)["”]$/s, "$1");
  return t.slice(0, 600).trim();
}

// CONTRACT — shared by frontend and Edge Functions. Do not change shapes without telling everyone.
// Edge Functions keep a copy at supabase/functions/_shared/types.ts (must stay identical).

export type Victim = {
  name: string;
  description: string;
  cause_of_death: string;
  found_at: string;
};

export type Suspect = {
  id: string; // "s1".."s4"
  name: string;
  role: string; // e.g. "La viuda", "El mayordomo"
  description: string;
  alibi: string;
  image_url?: string; // noir portrait in Supabase Storage (optional)
};

export type Evidence = {
  id: string; // "e1".."e6"
  title: string;
  description: string;
  found_at: string;
};

export type Teammate = {
  id: string; // "t1" | "t2" | "t3"
  name: string; // detective nickname, e.g. "Detective Ruiz"
  persona: string; // one line, public personality
  color: string; // hex, used for chat bubble accent
  emoji: string; // avatar glyph
  image_url?: string; // noir portrait in Supabase Storage (optional)
};

// Public case (row of public.cases). Never contains the solution.
export type PublicCase = {
  id: string;
  title: string;
  setting: string;
  intro: string;
  victim: Victim;
  suspects: Suspect[]; // exactly 4
  evidence: Evidence[]; // 5-6
  teammates: Teammate[]; // exactly 3
};

export type Game = {
  id: string;
  case_id: string;
  player_name: string | null;
  started_at: string;
  ended_at: string | null;
  accused_suspect_id: string | null;
  accused_traitor_id: string | null;
  solved_culprit: boolean | null;
  caught_traitor: boolean | null;
  score: number | null;
};

// author: "player" | "narrator" | teammate id ("t1" | "t2" | "t3")
export type ChatMessage = {
  id: number;
  game_id: string;
  author: string;
  content: string;
  created_at: string;
};

// ---- Edge Function API ----

// POST functions/v1/start-game  (requires anon session JWT)
export type StartGameRequest = { player_name?: string };
export type StartGameResponse = { game: Game; case: PublicCase; messages: ChatMessage[] };

// POST functions/v1/chat
// to: teammate id to address one detective, or "all" for the whole team.
// Teammate replies are INSERTED into public.messages (arrive via Realtime); response returns them too.
export type ChatRequest = { game_id: string; content: string; to: "all" | string };
export type ChatResponse = { messages: ChatMessage[] };

// POST functions/v1/accuse
export type AccuseRequest = { game_id: string; suspect_id: string; traitor_id: string };
export type AccuseResponse = {
  game: Game;
  culprit_suspect_id: string;
  traitor_teammate_id: string;
  solution: string; // narrated explanation for the reveal scene
  traitor_confession: string; // short in-character line from the traitor
};

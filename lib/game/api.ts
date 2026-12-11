"use client";

import { createClient } from "@/lib/supabase/client";
import type {
  AccuseRequest,
  AccuseResponse,
  ChatMessage,
  ChatRequest,
  ChatResponse,
  StartGameRequest,
  StartGameResponse,
} from "./types";

// Ensures the visitor has an anonymous Supabase session (no sign-up needed).
export async function ensureSession() {
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;
  const { data: anon, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  return anon.session!;
}

async function invoke<TReq extends object, TRes>(name: string, body: TReq): Promise<TRes> {
  await ensureSession();
  const supabase = createClient();
  const { data, error } = await supabase.functions.invoke(name, { body: body as Record<string, unknown> });
  if (error) throw error;
  return data as TRes;
}

export const startGame = (req: StartGameRequest) =>
  invoke<StartGameRequest, StartGameResponse>("start-game", req);

export const sendChat = (req: ChatRequest) => invoke<ChatRequest, ChatResponse>("chat", req);

export const accuse = (req: AccuseRequest) =>
  invoke<AccuseRequest, AccuseResponse>("accuse", req);

// Live chat: calls onMessage for every new row in public.messages for this game.
export function subscribeToMessages(gameId: string, onMessage: (m: ChatMessage) => void) {
  const supabase = createClient();
  const channel = supabase
    .channel(`game:${gameId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "messages", filter: `game_id=eq.${gameId}` },
      (payload) => onMessage(payload.new as ChatMessage),
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

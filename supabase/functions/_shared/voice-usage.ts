import type { SupabaseClient } from "npm:@supabase/supabase-js@2.57.2";
import type { AccessResolution } from "./access-control.ts";
import { allowanceOf, dayStart, monthStart, nextMonth, voicePlanOf, type VoiceAllowance } from "./voice-plan.ts";

/** Quanto a pessoa já usou e quanto ainda cabe. Só o servidor decide. */
export async function readAllowance(admin: SupabaseClient, userId: string, access: AccessResolution, now = new Date()): Promise<VoiceAllowance> {
  const { data: subs } = await admin.from("stripe_subscriptions").select("monthly_amount_cents").eq("user_id", userId).in("status", ["active", "past_due", "trialing"]);
  const cents = (subs ?? []).map((s: { monthly_amount_cents: number | null }) => s.monthly_amount_cents);
  const plan = voicePlanOf({ ...access, monthlyCents: cents.length && cents.every((c) => typeof c === "number") ? Math.max(...cents as number[]) : null });
  const since = plan === "teste" && access.trialStartedAt ? access.trialStartedAt : monthStart(now);
  const today = new Date(dayStart(now)).getTime();
  const { data, error } = await admin.from("voice_usage").select("kind,seconds,created_at").eq("user_id", userId).gte("created_at", new Date(since).toISOString()).limit(5000);
  if (error) throw error;
  const used = { voice: 0, round: 0, roundToday: 0 };
  for (const r of (data ?? []) as { kind: string; seconds: number; created_at: string }[]) {
    used.voice += r.seconds;
    if (r.kind !== "round") continue;
    used.round += r.seconds;
    if (new Date(r.created_at).getTime() >= today) used.roundToday += r.seconds;
  }
  return allowanceOf(plan, used, plan === "teste" ? null : nextMonth(now));
}

/** Registra o áudio transcrito. Repetir o mesmo áudio não conta de novo. Nunca derruba a transcrição. */
export async function recordVoice(admin: SupabaseClient, userId: string, kind: "escuta" | "round", ref: string, seconds: number): Promise<void> {
  try {
    const { error } = await admin.from("voice_usage").upsert({ user_id: userId, kind, ref, seconds: Math.max(0, Math.round(seconds)) }, { onConflict: "user_id,kind,ref", ignoreDuplicates: true });
    if (error) console.error("[voice-usage]", error.message);
  } catch (e) { console.error("[voice-usage]", (e as Error).message); }
}

/** Duração real do áudio segundo a própria transcrição; sem ela, a estimativa. */
export function heardSeconds(result: { audio_duration_secs?: unknown; words?: { end?: number | null }[] } | null, fallback: number): number {
  if (typeof result?.audio_duration_secs === "number" && result.audio_duration_secs > 0) return result.audio_duration_secs;
  if (!Array.isArray(result?.words)) return fallback;
  const last = result.words[result.words.length - 1]?.end; // silêncio volta sem palavras e não gasta o saldo
  return typeof last === "number" ? Math.max(0, last) : 0;
}

export async function audioRef(bytes: Uint8Array): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(h)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const LIMIT_BODY = { error: "Seu tempo de voz deste mês terminou. Veja o uso em Assinatura.", code: "VOICE_LIMIT" };

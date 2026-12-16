import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.57.2";
import { logAIUsage } from "../_shared/ai-logger.ts";
import { accessDeniedResponse, requirePlatformAccess } from "../_shared/access-control.ts";
import { BACKUP_MODEL, CLINICAL_MODEL, FAST_MODEL, fallbackMetadata, openRouterChat } from "../_shared/openrouter.ts";
import { textToSegments, type RoundSegment } from "../_shared/round-segments.ts";
import { extractJsonObject } from "./topics.ts";
import {
  ROUND_CARD_PROMPT, ROUND_TEAM, buildCardPrompt, formatCard, refAt, splitPatients, validateCards, validateVoices,
  type CardPatient, type RoundCard, type TranscriptLine,
} from "./card.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Na comparação de dez/2026 o modelo rápido foi o mais completo no round (a forte perdeu PEEP e dias de cateter).
const MODEL = FAST_MODEL;

function dayOfStay(admittedOn: string, ref: string) {
  const a = new Date(`${admittedOn}T00:00:00Z`).getTime();
  const b = new Date(`${ref}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
}

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;
class RoundError extends Error { constructor(message: string, readonly status = 400) { super(message); } }

/** Linhas da transcrição com o tempo do round inteiro, a voz e o leito marcado na tela. */
function linesOf(session: Row, refs: Map<string, string>): TranscriptLine[] {
  const parts = (Array.isArray(session.part_transcripts) ? session.part_transcripts as Row[] : [])
    .filter((p) => p && typeof p.text === "string").sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const marks = (Array.isArray(session.marks) ? session.marks as Row[] : [])
    .filter((m) => typeof m?.t === "number" && typeof m?.admissionId === "string") as { t: number; admissionId: string }[];
  const total = Number(session.duration_seconds) || 0;
  if (!parts.length && session.transcript) parts.push({ index: 0, start: 0, text: session.transcript });
  return parts.flatMap((p, i) => {
    const start = Number(p.start ?? i * 600) || 0;
    const next = parts[i + 1] ? Number(parts[i + 1].start ?? (i + 1) * 600) : Math.max(total, start + 1);
    const segs: RoundSegment[] = Array.isArray(p.segments) && p.segments.length ? p.segments : textToSegments(p.text, Math.max(1, next - start));
    return segs.filter((s) => s?.t).map((s) => ({
      t: start + (Number(s.s) || 0), voice: s.v ? `${(Number(p.index) || 0) + 1}${s.v}` : "",
      ref: refAt(marks, start + (Number(s.s) || 0), refs), text: String(s.t),
    }));
  });
}

/** Pacientes do round, na ordem da visita, sempre conferidos contra os do próprio médico. */
async function patientsOf(admin: SupabaseClient, session: Row, userId: string): Promise<CardPatient[]> {
  const plan = (Array.isArray(session.plan) ? session.plan as Row[] : []).filter((p) => UUID.test(String(p?.admissionId)));
  let rows: { admissionId: string; bed: string; unit: string }[] = plan.map((p) => ({ admissionId: p.admissionId, bed: String(p.bed ?? ""), unit: String(p.unit ?? "") }));
  if (!rows.length && session.unit_id) {
    const [{ data: beds }, { data: adms }] = await Promise.all([
      admin.from("ward_beds").select("id,label,sort_order").eq("user_id", userId).eq("unit_id", session.unit_id).order("sort_order"),
      admin.from("ward_admissions").select("id,bed_id").eq("user_id", userId).eq("unit_id", session.unit_id).eq("status", "active"),
    ]);
    rows = (beds ?? []).flatMap((b: Row) => (adms ?? []).filter((a: Row) => a.bed_id === b.id).map((a: Row) => ({ admissionId: a.id, bed: b.label, unit: session.unit_name ?? "" })));
  }
  if (!rows.length) return [];
  const ids = rows.map((r) => r.admissionId);
  const [{ data: adms }, { data: past }] = await Promise.all([
    admin.from("ward_admissions").select("id,patient_name,main_diagnosis,admitted_on").eq("user_id", userId).in("id", ids),
    admin.from("ward_round_items").select("id,admission_id,tasks,created_at").eq("user_id", userId).in("admission_id", ids)
      .neq("session_id", session.id).lt("created_at", session.started_at).order("created_at", { ascending: false }).limit(400),
  ]);
  const byId = new Map((adms ?? []).map((a: Row) => [a.id, a]));
  const last = new Map<string, Row>();
  for (const it of (past ?? []) as Row[]) if (!last.has(it.admission_id)) last.set(it.admission_id, it);
  let k = 0;
  return rows.filter((r) => byId.has(r.admissionId)).map((r, i) => {
    const a = byId.get(r.admissionId) as Row;
    const prev = last.get(r.admissionId);
    const prior = (Array.isArray(prev?.tasks) ? prev!.tasks as Row[] : []).filter((t) => t && !t.done && t.text)
      .map((t) => ({ key: `K${++k}`, itemId: prev!.id as string, taskId: String(t.id), text: String(t.text), who: String(t.who ?? "") }));
    return { ref: `P${i + 1}`, admissionId: r.admissionId, bed: r.bed, unit: r.unit, name: a.patient_name, diagnosis: a.main_diagnosis, dayOfStay: dayOfStay(a.admitted_on, session.round_date), prior };
  });
}

/** Organiza o round e grava um cartão por leito. Repetir substitui os cartões anteriores daquele round. */
async function organize(admin: SupabaseClient, session: Row, userId: string): Promise<Row[]> {
  const patients = await patientsOf(admin, session, userId);
  const lines = linesOf(session, new Map(patients.map((p) => [p.admissionId, p.ref])));
  if (lines.reduce((n, l) => n + l.text.length, 0) < 20) throw new RoundError("Não reconheci fala suficiente no áudio.");
  const duration = Math.max(Number(session.duration_seconds) || 0, ...lines.map((l) => l.t));
  const team = (Array.isArray(session.team) ? session.team : []).map((k: string) => ROUND_TEAM.find((t) => t.key === k)?.title).filter(Boolean) as string[];
  const groups = splitPatients(patients);

  const answers = await Promise.all(groups.map(async (focus, g) => {
    const t0 = Date.now();
    const log = (status: "ok" | "error", extra: Row = {}) => void logAIUsage({
      userId, assistant: "carpe-diem", functionName: "round-structure", model: MODEL, latencyMs: Date.now() - t0, status, ...extra,
    } as Parameters<typeof logAIUsage>[0]);
    try {
      const { response: res, model: used } = await openRouterChat({
        model: MODEL, stream: false, max_tokens: 9000,
        messages: [
          { role: "system", content: ROUND_CARD_PROMPT },
          { role: "user", content: buildCardPrompt({ roundDate: session.round_date, team, all: patients, focus, first: g === 0, lines }) },
        ],
      }, { label: "round-structure", fallbackModels: [CLINICAL_MODEL, BACKUP_MODEL] });
      if (!res.ok) { const body = await res.text(); console.error("[ROUND-STRUCTURE] AI error:", res.status, body.slice(0, 200)); log("error", { metadata: { http_status: res.status } }); return { error: res.status }; }
      const data = await res.json();
      log("ok", { model: used, inputTokens: data?.usage?.prompt_tokens, outputTokens: data?.usage?.completion_tokens, totalTokens: data?.usage?.total_tokens, costUsdOverride: data?.usage?.cost, metadata: { patients: focus.length, group: g, ...fallbackMetadata(res) } });
      const raw = extractJsonObject(String(data?.choices?.[0]?.message?.content ?? ""));
      return raw ? { raw } : { error: 422 };
    } catch (e) { console.error("[ROUND-STRUCTURE] falha no grupo", g, (e as Error).message); log("error"); return { error: 500 }; }
  }));

  const failed = groups.filter((_, g) => answers[g].error);
  if (failed.length === groups.length) {
    const code = answers[0].error;
    throw new RoundError(code === 402 ? "Os créditos de IA acabaram. A transcrição ficou guardada." : "Não consegui organizar agora. A transcrição ficou guardada.", code === 402 ? 402 : 502);
  }
  const voices = new Set(lines.map((l) => l.voice).filter(Boolean));
  const cards: RoundCard[] = groups.flatMap((focus, g) => answers[g].raw ? validateCards(answers[g].raw, focus, { duration, newId: () => crypto.randomUUID(), allowUnknown: g === 0 }) : []);
  const speakers = Object.assign({}, ...answers.map((a) => a.raw ? validateVoices(a.raw, voices) : {}), session.speakers ?? {});

  let saved: Row[] = [];
  if (cards.length) {
    const { data: before } = await admin.from("ward_round_items").select("id").eq("session_id", session.id).eq("user_id", userId);
    const at = Date.now();
    const { data: rows, error } = await admin.from("ward_round_items").insert(cards.map((c, i) => ({
      user_id: userId, session_id: session.id, admission_id: c.admissionId, bed_label: c.bedLabel, unit_label: c.unitLabel, patient_label: c.patientLabel,
      round_date: session.round_date, topics: c.topics, goal: c.goal, alerts: c.alerts, tasks: c.tasks, safety: c.safety, evidence: c.evidence, resolved: c.resolved,
      content: formatCard(c), created_at: new Date(at + i).toISOString(),
    }))).select("*");
    if (error) throw error;
    // Só tira os cartões antigos depois que os novos foram gravados.
    if (before?.length) await admin.from("ward_round_items").delete().in("id", before.map((b: Row) => b.id)).eq("user_id", userId);
    saved = rows ?? [];
  }
  const missing = failed.flat().map((p) => p.bed).join(", ");
  await admin.from("ward_round_sessions").update({
    status: "ready", speakers, transcript: lines.map((l) => l.text).join("\n"),
    error_message: missing ? `Não consegui organizar os leitos ${missing}. Toque em organizar de novo.` : null,
  }).eq("id", session.id);
  return saved;
}

// Organiza o round por leito. Com "background", responde na hora e segue trabalhando: um round longo
// passa do tempo que a conexão do celular aguenta. O app acompanha pelo status do round.
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { user } = await requirePlatformAccess(req);
    const body = await req.json().catch(() => ({}));
    const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
    if (!UUID.test(sessionId)) return json({ error: "Round inválido" }, 400);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: found } = await admin.from("ward_round_sessions").select("*").eq("id", sessionId).eq("user_id", user.id).maybeSingle();
    if (!found) return json({ error: "Round não encontrado" }, 404);

    const duration = Number.isFinite(body?.durationSeconds) ? Math.max(0, Math.min(6 * 3600, Math.round(body.durationSeconds))) : found.duration_seconds;
    const patch = { status: "structuring", error_message: null, duration_seconds: duration, ended_at: found.ended_at ?? new Date().toISOString() };
    await admin.from("ward_round_sessions").update(patch).eq("id", sessionId);

    const job = organize(admin, { ...found, ...patch }, user.id).catch(async (e: unknown) => {
      const known = e instanceof RoundError;
      if (!known) console.error("[ROUND-STRUCTURE] Error:", (e as Error)?.message);
      const message = known ? (e as RoundError).message : "Não consegui organizar agora. A transcrição ficou guardada.";
      await admin.from("ward_round_sessions").update({ status: "error", error_message: message }).eq("id", sessionId);
      return new RoundError(message, known ? (e as RoundError).status : 500);
    });
    // deno-lint-ignore no-explicit-any
    const runtime = (globalThis as any).EdgeRuntime;
    if (body?.background === true && runtime?.waitUntil) { runtime.waitUntil(job); return json({ started: true }, 202); }
    const result = await job;
    return result instanceof RoundError ? json({ error: result.message }, result.status) : json({ items: result });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "ACCESS_REQUIRED") {
      // deno-lint-ignore no-explicit-any
      return accessDeniedResponse((error as any).access);
    }
    if (error instanceof Error && error.message === "UNAUTHENTICATED") return json({ error: "Não autorizado" }, 401);
    console.error("[ROUND-STRUCTURE] Error:", (error as Error)?.message);
    return json({ error: "Erro ao organizar o round" }, 500);
  }
});

import { supabase } from "@/integrations/supabase/client";
import { ageFromDob, daysOfStay, todayISO, type WardAdmission, type WardBed, type WardUnit } from "@/hooks/useWard";
import { formatCard, type Evidence, type ResolvedRef, type RoundTask, type SafetyKey, type TeamKey } from "../../../supabase/functions/round-structure/card";
import type { RoundTopics } from "@/lib/wardRound";
import type { RoundBed, RoundMark, RoundPart } from "./plan";

export { ROUND_SAFETY, ROUND_TEAM, formatCard } from "../../../supabase/functions/round-structure/card";
export type { Evidence, ResolvedRef, RoundTask, SafetyKey, TeamKey } from "../../../supabase/functions/round-structure/card";

export interface RoundItem {
  id: string; session_id: string; admission_id: string | null; bed_label: string | null; unit_label: string | null; patient_label: string | null;
  round_date: string; goal: string; alerts: string[]; topics: RoundTopics; tasks: RoundTask[]; safety: Partial<Record<SafetyKey, string>>;
  evidence: Record<string, Evidence>; resolved: ResolvedRef[]; content: string; approved_at: string | null; applied_to_round_at: string | null; created_at: string;
}
export interface RoundSession {
  id: string; unit_name: string | null; round_date: string; started_at: string; duration_seconds: number; status: string; source: string; error_message: string | null;
  plan: RoundBed[]; team: TeamKey[]; marks: RoundMark[]; speakers: Record<string, TeamKey>; part_transcripts: RoundPart[]; transcript: string;
  audio_paths: string[]; audio_expires_at: string | null; audio_purged_at: string | null;
}

/** Leitos ocupados de um setor, na ordem do mapa. */
export function occupiedBeds(units: WardUnit[], beds: WardBed[], admissions: WardAdmission[]): RoundBed[] {
  const byBed = new Map(admissions.filter((a) => a.bed_id).map((a) => [a.bed_id!, a]));
  return units.flatMap((u) => beds.filter((b) => b.unit_id === u.id).flatMap((b) => {
    const a = byBed.get(b.id);
    return a ? [{ admissionId: a.id, bed: b.label, unit: u.name, unitId: u.id, name: a.patient_name, diagnosis: a.main_diagnosis ?? "", day: daysOfStay(a.admitted_on), icu: /uti|cti/i.test(`${u.kind} ${u.name}`) }] : [];
  }));
}

export interface Briefing { itemId: string; date: string; goal: string; tasks: RoundTask[]; open: RoundTask[] }
/** O que ficou do último round de cada paciente. */
export async function briefings(ids: string[], exceptSession?: string | null): Promise<Record<string, Briefing>> {
  if (!ids.length) return {};
  let q = supabase.from("ward_round_items").select("id,admission_id,round_date,goal,tasks,created_at").in("admission_id", ids);
  if (exceptSession) q = q.neq("session_id", exceptSession);
  const { data } = await q.order("created_at", { ascending: false }).limit(400);
  const out: Record<string, Briefing> = {};
  for (const r of data ?? []) {
    if (!r.admission_id || out[r.admission_id]) continue;
    const tasks = (r.tasks as unknown as RoundTask[]) ?? [];
    out[r.admission_id] = { itemId: r.id, date: r.round_date, goal: r.goal, tasks, open: tasks.filter((t) => !t.done) };
  }
  return out;
}

/** Marca uma pendência como feita (ou desfaz). Relê a lista para não apagar a mudança feita em outra tela. */
export async function setTaskDone(itemId: string, taskId: string, done: boolean): Promise<RoundTask[] | null> {
  const { data } = await supabase.from("ward_round_items").select("*").eq("id", itemId).maybeSingle();
  if (!data) return null;
  const item = data as unknown as RoundItem;
  const tasks = item.tasks.map((t) => t.id === taskId ? { ...t, done, doneAt: done ? new Date().toISOString() : undefined } : t);
  const { error } = await supabase.from("ward_round_items").update({ tasks: tasks as never, content: formatCard({ ...item, tasks }) }).eq("id", itemId);
  return error ? null : tasks;
}

export async function saveCard(item: RoundItem, patch: Partial<RoundItem>): Promise<RoundItem | null> {
  const next = { ...item, ...patch };
  next.content = formatCard(next);
  const { error } = await supabase.from("ward_round_items").update({ ...patch, content: next.content } as never).eq("id", item.id);
  return error ? null : next;
}

/** Junta um cartão sem paciente ao leito escolhido; se o leito já tem cartão, soma os dois. */
export async function assignCard(item: RoundItem, bed: RoundBed, existing?: RoundItem): Promise<{ kept: RoundItem; removed: string | null } | null> {
  if (!existing) {
    const kept = await saveCard(item, { admission_id: bed.admissionId, bed_label: bed.bed, unit_label: bed.unit, patient_label: bed.name });
    return kept && { kept, removed: null };
  }
  const topics: RoundTopics = { ...existing.topics };
  for (const [k, v] of Object.entries(item.topics) as [keyof RoundTopics, string[]][]) topics[k] = [...new Set([...(topics[k] ?? []), ...v])];
  const kept = await saveCard(existing, {
    goal: existing.goal || item.goal, alerts: [...new Set([...existing.alerts, ...item.alerts])], topics, tasks: [...existing.tasks, ...item.tasks],
    safety: { ...item.safety, ...existing.safety }, evidence: { ...item.evidence, ...existing.evidence }, approved_at: null,
  });
  if (!kept) return null;
  await supabase.from("ward_round_items").delete().eq("id", item.id);
  return { kept, removed: item.id };
}

export type ApproveResult = { item: RoundItem; evolution: "draft" | "final" | "none" | "failed" };
/**
 * Aprova o cartão e leva para a evolução de hoje, como rascunho, pelo Carpe Diem.
 * Evolução já concluída não é alterada: quem decide é o médico, no leito.
 */
export async function approveCard(item: RoundItem): Promise<ApproveResult | null> {
  const approved = await saveCard(item, { approved_at: new Date().toISOString() });
  if (!approved) return null;
  if (!item.admission_id) return { item: approved, evolution: "none" };
  const [{ data: adm }, { data: rounds }, { data: { session } }] = await Promise.all([
    supabase.from("ward_admissions").select("*").eq("id", item.admission_id).maybeSingle(),
    supabase.from("ward_rounds").select("id,round_date,content,status").eq("admission_id", item.admission_id).order("round_date", { ascending: false }).limit(1),
    supabase.auth.getSession(),
  ]);
  if (!adm || !session) return { item: approved, evolution: "failed" };
  const last = rounds?.[0], date = todayISO(), today = last?.round_date === date ? last : null;
  if (today?.status === "final") return { item: approved, evolution: "final" };
  const age = ageFromDob(adm.date_of_birth);
  const { data, error } = await supabase.functions.invoke("carpe-diem-round", { body: {
    patient: { name: adm.patient_name, age: age ? `${age} anos` : "", bed: item.bed_label ?? "", unit: item.unit_label ?? "", admittedOn: adm.admitted_on, dayOfStay: daysOfStay(adm.admitted_on), diagnosis: adm.main_diagnosis ?? "", comorbidities: adm.comorbidities ?? "" },
    previousRound: last?.content ?? "", changes: `[Round multidisciplinar de ${item.round_date.split("-").reverse().join("/")}]\n${approved.content}`.slice(0, 9900), roundDate: date,
  } });
  const text = typeof data?.content === "string" ? data.content.trim() : "";
  if (error || !text) return { item: approved, evolution: "failed" };
  const write = today
    ? await supabase.from("ward_rounds").update({ content: text, status: "draft", origin: "ai" }).eq("id", today.id)
    : await supabase.from("ward_rounds").insert({ user_id: session.user.id, admission_id: item.admission_id, round_date: date, content: text, status: "draft", origin: "ai" });
  if (write.error) return { item: approved, evolution: "failed" };
  const at = new Date().toISOString();
  await supabase.from("ward_round_items").update({ applied_to_round_at: at }).eq("id", item.id);
  return { item: { ...approved, applied_to_round_at: at }, evolution: "draft" };
}

export async function deleteRound(s: RoundSession): Promise<void> {
  if (s.audio_paths.length) {
    const { error } = await supabase.storage.from("round-audio").remove(s.audio_paths);
    if (error) throw new Error("Não consegui apagar o áudio agora. Nada foi excluído; tente de novo.");
  }
  const { error } = await supabase.from("ward_round_sessions").delete().eq("id", s.id);
  if (error) throw new Error("Não consegui excluir agora. Tente de novo.");
}

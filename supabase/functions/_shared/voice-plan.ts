// Limites de voz por plano (Artur, 17/12/2026). Regras puras, sem dependências, testadas no vitest.
// "voz" soma Modo Escuta e Round; o Round tem também teto próprio por mês, por dia e por gravação.
// Os meses viram no dia 1º, no horário de Brasília, e os minutos não acumulam.
const H = 3600, M = 60;

export interface VoiceLimits { voiceMonth: number; roundMonth: number; roundDay: number; roundMax: number }
export type VoicePlanKey = "livre" | "boarding" | "express" | "first" | "anterior" | "cortesia" | "teste";

export const VOICE_PLANS: Record<Exclude<VoicePlanKey, "livre">, VoiceLimits & { name: string }> = {
  boarding: { name: "Boarding", voiceMonth: 10 * H, roundMonth: 5 * H, roundDay: 60 * M, roundMax: 60 * M },
  express: { name: "Express", voiceMonth: 30 * H, roundMonth: 20 * H, roundDay: 120 * M, roundMax: 90 * M },
  first: { name: "First", voiceMonth: 60 * H, roundMonth: 40 * H, roundDay: 180 * M, roundMax: 90 * M },
  // Preços antigos (R$ 29,90 e R$ 49,90 por mês): mantêm o valor e recebem 1 hora de Round como amostra.
  anterior: { name: "seu plano", voiceMonth: 10 * H, roundMonth: 1 * H, roundDay: 60 * M, roundMax: 60 * M },
  cortesia: { name: "acesso cortesia", voiceMonth: 10 * H, roundMonth: 1 * H, roundDay: 60 * M, roundMax: 60 * M },
  teste: { name: "teste grátis", voiceMonth: 10 * H, roundMonth: 1 * H, roundDay: 60 * M, roundMax: 60 * M },
};
/** Mensalidade a partir da qual a conta já é Boarding. */
export const BOARDING_MIN_CENTS = 9000;

export interface PlanFacts { status: string; isLifetime: boolean; isTrial: boolean; isAnnual: boolean; billingKind: "recurring" | "one_time" | null; monthlyCents: number | null }

/** Na dúvida sobre o valor pago, vale o plano melhor: ninguém perde por falta de informação nossa. */
export function voicePlanOf(f: PlanFacts): VoicePlanKey {
  if (f.status === "admin" || f.isLifetime) return "livre";
  if (f.isTrial) return "teste";
  if (f.status === "courtesy_active") return "cortesia";
  if (f.isAnnual || f.billingKind === "one_time" || f.monthlyCents === null) return "boarding";
  return f.monthlyCents >= BOARDING_MIN_CENTS ? "boarding" : "anterior";
}

const SP = "America/Sao_Paulo";
const ymd = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: SP });
/** Brasília não tem horário de verão: -03:00 o ano todo. */
export const dayStart = (now: Date) => `${ymd(now)}T00:00:00-03:00`;
export const monthStart = (now: Date) => `${ymd(now).slice(0, 7)}-01T00:00:00-03:00`;
export function nextMonth(now: Date): string {
  const [y, m] = ymd(now).split("-").map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
}

export interface VoiceUse { voice: number; round: number; roundToday: number }
export interface VoiceAllowance {
  plan: VoicePlanKey; name: string; unlimited: boolean;
  /** AAAA-MM-DD em que renova; null no teste, que não renova. */
  renews: string | null;
  limits: VoiceLimits | null; used: VoiceUse;
  /** Segundos que ainda cabem. roundNow é o que dá para gravar agora, já com todos os tetos. */
  left: { voice: number; round: number; roundToday: number; roundNow: number } | null;
}

export function allowanceOf(plan: VoicePlanKey, used: VoiceUse, renews: string | null): VoiceAllowance {
  if (plan === "livre") return { plan, name: "acesso sem limite", unlimited: true, renews: null, limits: null, used, left: null };
  const { name, ...limits } = VOICE_PLANS[plan];
  const pos = (n: number) => Math.max(0, n);
  const left = { voice: pos(limits.voiceMonth - used.voice), round: pos(limits.roundMonth - used.round), roundToday: pos(limits.roundDay - used.roundToday), roundNow: 0 };
  left.roundNow = Math.min(left.voice, left.round, left.roundToday, limits.roundMax);
  return { plan, name, unlimited: false, renews, limits, used, left };
}

/** Folga para terminar o que já estava gravando quando o limite chegou: o áudio do médico nunca se perde. */
export const GRACE = { escuta: 60 * M, round: 15 * M } as const;
export function overLimit(a: VoiceAllowance, kind: "escuta" | "round"): boolean {
  if (a.unlimited || !a.limits) return false;
  if (a.used.voice >= a.limits.voiceMonth + GRACE[kind]) return true;
  return kind === "round" && (a.used.round >= a.limits.roundMonth + GRACE.round || a.used.roundToday >= a.limits.roundDay + GRACE.round);
}

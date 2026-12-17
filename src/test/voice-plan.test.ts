import { describe, expect, it } from "vitest";
import { allowanceOf, monthStart, nextMonth, overLimit, voicePlanOf, VOICE_PLANS, type PlanFacts } from "../../supabase/functions/_shared/voice-plan";
import { roundBalance, roundBlocked, escutaBlocked, voiceTime } from "@/lib/voiceAllowance";

const F: PlanFacts = { status: "paid_active", isLifetime: false, isTrial: false, isAnnual: false, billingKind: "recurring", monthlyCents: 9990 };
const use = (voice = 0, round = 0, roundToday = 0) => ({ voice, round, roundToday });

describe("limites de voz", () => {
  it("cada conta cai no plano certo", () => {
    expect(voicePlanOf(F)).toBe("boarding");
    expect(voicePlanOf({ ...F, monthlyCents: 4990 })).toBe("anterior");
    expect(voicePlanOf({ ...F, monthlyCents: 2990, status: "past_due" })).toBe("anterior");
    expect(voicePlanOf({ ...F, monthlyCents: 3333, isAnnual: true, billingKind: "one_time" })).toBe("boarding");
    expect(voicePlanOf({ ...F, monthlyCents: null })).toBe("boarding");
    expect(voicePlanOf({ ...F, isLifetime: true })).toBe("livre");
    expect(voicePlanOf({ ...F, status: "admin" })).toBe("livre");
    expect(voicePlanOf({ ...F, status: "trial_active", isTrial: true, billingKind: null })).toBe("teste");
    expect(voicePlanOf({ ...F, status: "courtesy_active", billingKind: null })).toBe("cortesia");
  });
  it("números aprovados em 17/12/2026, em horas", () => {
    expect((["boarding", "express", "first"] as const).map((k) => [VOICE_PLANS[k].voiceMonth / 3600, VOICE_PLANS[k].roundMonth / 3600])).toEqual([[10, 5], [30, 20], [60, 40]]);
    expect(VOICE_PLANS.anterior.roundMonth).toBe(3600);
  });
  it("o menor teto manda no round", () => {
    expect(allowanceOf("boarding", use(), "2027-01-01").left!.roundNow).toBe(3600);
    expect(allowanceOf("boarding", use(1800, 1800, 1800), "2027-01-01").left!.roundNow).toBe(1800);
    expect(allowanceOf("boarding", use(35400, 0, 0), "2027-01-01").left!.roundNow).toBe(600);
    expect(allowanceOf("livre", use(1e6), null).left).toBeNull();
  });
  it("mês vira no horário de Brasília", () => {
    expect(monthStart(new Date("2027-01-01T02:00:00Z"))).toBe("2026-12-01T00:00:00-03:00");
    expect(nextMonth(new Date("2026-12-17T12:00:00Z"))).toBe("2027-01-01");
    expect(nextMonth(new Date("2026-09-17T12:00:00Z"))).toBe("2026-10-01");
  });
  it("quem já está gravando termina", () => {
    expect(overLimit(allowanceOf("boarding", use(36000 + 1800), "x"), "escuta")).toBe(false);
    expect(overLimit(allowanceOf("boarding", use(36000 + 3600), "x"), "escuta")).toBe(true);
    expect(overLimit(allowanceOf("boarding", use(4000, 4000, 4000), "x"), "round")).toBe(false);
    expect(overLimit(allowanceOf("boarding", use(5000, 5000, 5000), "x"), "round")).toBe(true);
  });
  it("frases para o médico", () => {
    expect([voiceTime(15600), voiceTime(3600), voiceTime(2759)]).toEqual(["4 h 20 min", "1 h", "45 min"]);
    expect(roundBalance(allowanceOf("boarding", use(1800, 1800, 1800), "2027-01-01"))).toBe("30 min de Round hoje, 4 h 30 min neste mês");
    expect(roundBlocked(allowanceOf("boarding", use(3600, 3600, 3600), "2027-01-01"))).toContain("Amanhã");
    expect(roundBlocked(allowanceOf("anterior", use(3600, 3600, 0), "2027-01-01"))).toBe("Seu tempo de Round do mês terminou. Renova em 01/01.");
    expect(escutaBlocked(allowanceOf("boarding", use(36000), "2027-01-01"))).toContain("01/01");
    expect(roundBlocked(null)).toBeNull();
  });
});

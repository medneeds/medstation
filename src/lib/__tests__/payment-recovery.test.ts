import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  firstName,
  insideSendWindow,
  isInStandby,
  paymentRecoveryStepDue,
  promisedStandbyAt,
  safePayUrl,
  type SentStep,
} from "../../../supabase/functions/_shared/payment-recovery";
import { isStandbyReadablePath } from "../standbyAccess";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SINCE = "2026-12-01T13:00:00.000Z"; // 10h em Fortaleza
const at = (days: number, hours = 0) => Date.parse(SINCE) + days * DAY + hours * HOUR;
const sent = (step: string, when: number, outcome = "sent"): SentStep => ({
  step, outcome, sentAt: new Date(when).toISOString(),
});
const due = (now: number, history: SentStep[] = []) =>
  paymentRecoveryStepDue({ pastDueSince: SINCE, sent: history, now });

describe("sequência de e-mails", () => {
  it("segue dia 2, 6, 7 e 14", () => {
    expect(due(at(1))).toBeNull();
    expect(due(at(2))).toBe("check_in");
    const h = [sent("check_in", at(2))];
    expect(due(at(3), h)).toBeNull();
    expect(due(at(6), h)).toBe("warning");
    h.push(sent("warning", at(6)));
    expect(due(at(6, 5), h)).toBeNull();
    expect(due(at(7), h)).toBe("standby");
    h.push(sent("standby", at(7)));
    expect(due(at(13), h)).toBeNull();
    expect(due(at(14), h)).toBe("last_call");
    h.push(sent("last_call", at(14)));
    expect(due(at(18), h)).toBeNull();
  });

  it("não envia de madrugada", () => {
    expect(insideSendWindow(Date.parse("2026-12-05T10:59:00Z"))).toBe(false); // 7h59
    expect(insideSendWindow(Date.parse("2026-12-05T11:00:00Z"))).toBe(true); // 8h
    expect(insideSendWindow(Date.parse("2026-12-05T23:00:00Z"))).toBe(false); // 20h
    expect(due(at(6, 14))).toBeNull();
  });

  it("não envia sem data de atraso", () => {
    expect(paymentRecoveryStepDue({ pastDueSince: null, sent: [], now: at(9) })).toBeNull();
  });

  it("recomeça num novo atraso, ignorando o histórico do anterior", () => {
    expect(due(at(2), [sent("check_in", at(-28)), sent("warning", at(-24))])).toBe("check_in");
  });
});

describe("stand-by", () => {
  it("nunca acontece sem aviso enviado", () => {
    expect(isInStandby(SINCE, [], at(30))).toBe(false);
    expect(isInStandby(SINCE, [sent("warning", at(6), "suppressed")], at(30))).toBe(false);
    expect(isInStandby(SINCE, [sent("warning", at(6), "sending")], at(30))).toBe(false);
    expect(isInStandby(SINCE, [sent("warning", at(-20))], at(30))).toBe(false);
  });

  it("começa no dia 7 para quem foi avisado no dia 6", () => {
    const h = [sent("warning", at(6))];
    expect(isInStandby(SINCE, h, at(7) - 1)).toBe(false);
    expect(isInStandby(SINCE, h, at(7))).toBe(true);
  });

  it("quem já estava atrasado ao ligar recebe o aviso e mais 24 h", () => {
    expect(due(at(9))).toBe("warning");
    expect(promisedStandbyAt(SINCE, at(9))).toBe(at(10));
    expect(isInStandby(SINCE, [sent("warning", at(9))], at(9, 23))).toBe(false);
  });

  it("mantém registros abertos e ferramentas fechadas", () => {
    for (const p of ["/patients", "/patients/abc", "/prescricoes", "/documentos/1"]) expect(isStandbyReadablePath(p)).toBe(true);
    for (const p of ["/", "/dashboard", "/prescricoes/nova", "/prescriptus", "/operador"]) expect(isStandbyReadablePath(p)).toBe(false);
  });

  it("só bloqueia com a flag ligada, e a cortesia vem antes", () => {
    const src = readFileSync(path.resolve(__dirname, "../../../supabase/functions/_shared/access-control.ts"), "utf8");
    expect(src).toContain("if (!flag?.enabled_global) return false;");
    expect(src.indexOf("if (standby) return standby;")).toBeGreaterThan(src.indexOf('base("courtesy_active")'));
  });
});

describe("dados do e-mail", () => {
  it("só aceita link de fatura do Stripe", () => {
    expect(safePayUrl("https://invoice.stripe.com/i/x", "/s")).toBe("https://invoice.stripe.com/i/x");
    expect(safePayUrl("https://invoice.stripe.com.evil.co/i/x", "/s")).toBe("/s");
    expect(safePayUrl(null, "/s")).toBe("/s");
  });

  it("usa só o primeiro nome", () => {
    expect(firstName("Dra. MARIA Clara")).toBe("Maria");
    expect(firstName("joão lima")).toBe("João");
    expect(firstName("a@b.com")).toBeUndefined();
    expect(firstName(null)).toBeUndefined();
  });
});

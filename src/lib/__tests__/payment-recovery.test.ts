import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  firstName,
  isFirstPaymentAttempt,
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
  it("segue dia 2, 5, 7 e 14", () => {
    expect(due(at(1))).toBeNull();
    expect(due(at(2))).toBe("check_in");
    const h = [sent("check_in", at(2))];
    expect(due(at(3), h)).toBeNull();
    expect(due(at(4, 23), h)).toBeNull();
    expect(due(at(5), h)).toBe("warning");
    h.push(sent("warning", at(5)));
    expect(due(at(6), h)).toBeNull();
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
    expect(due(at(5, 14))).toBeNull();
  });

  it("não envia sem data de atraso", () => {
    expect(paymentRecoveryStepDue({ pastDueSince: null, sent: [], now: at(9) })).toBeNull();
  });

  it("recomeça num novo atraso, ignorando o histórico do anterior", () => {
    expect(due(at(2), [sent("check_in", at(-28)), sent("warning", at(-24))])).toBe("check_in");
  });
});

describe("aviso do dia 0", () => {
  const webhook = readFileSync(path.resolve(__dirname, "../../../supabase/functions/stripe-webhook/index.ts"), "utf8");

  it("só sai na primeira tentativa de cobrança", () => {
    expect(isFirstPaymentAttempt(1)).toBe(true);
    expect(isFirstPaymentAttempt(undefined)).toBe(true);
    for (const n of [2, 3, 5]) expect(isFirstPaymentAttempt(n)).toBe(false);
  });

  it("reserva a fatura antes de enviar e libera se o envio falhar", () => {
    const block = webhook.slice(webhook.indexOf('case "invoice.payment_failed"'), webhook.indexOf('case "invoice.paid"'));
    const order = ["isFirstPaymentAttempt(invoice.attempt_count)", "claimFirstNotice(supabase", "if (!claimed) break;", 'sendTemplateEmailWithLog("payment-failed"', ".delete()"]
      .map((s) => block.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("não conta como etapa da sequência nem como aviso de stand-by", () => {
    const h = [sent("first_notice", at(0))];
    expect(due(at(2), h)).toBe("check_in");
    expect(isInStandby(SINCE, h, at(30))).toBe(false);
  });
});

describe("stand-by", () => {
  it("nunca acontece sem aviso enviado", () => {
    expect(isInStandby(SINCE, [], at(30))).toBe(false);
    expect(isInStandby(SINCE, [sent("warning", at(6), "suppressed")], at(30))).toBe(false);
    expect(isInStandby(SINCE, [sent("warning", at(6), "sending")], at(30))).toBe(false);
    expect(isInStandby(SINCE, [sent("warning", at(-20))], at(30))).toBe(false);
  });

  it("começa no dia 7 para quem foi avisado no dia 5, mesmo que o aviso tenha esperado a manhã", () => {
    expect(promisedStandbyAt(SINCE, at(5, 13))).toBe(at(7));
    const h = [sent("warning", at(5))];
    expect(isInStandby(SINCE, h, at(7) - 1)).toBe(false);
    expect(isInStandby(SINCE, h, at(7))).toBe(true);
  });

  it("quem já estava atrasado ao ligar recebe o aviso e mais 48 h", () => {
    expect(due(at(9))).toBe("warning");
    expect(promisedStandbyAt(SINCE, at(9))).toBe(at(11));
    expect(isInStandby(SINCE, [sent("warning", at(9))], at(10, 23))).toBe(false);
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

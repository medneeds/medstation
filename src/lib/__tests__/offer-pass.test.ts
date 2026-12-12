import { describe, expect, it } from "vitest";
import {
  checkoutExpiresAtForPass,
  clampOfferHours,
  generateOfferPassToken,
  isOfferPassTokenShape,
  maskOfferEmail,
  normalizeOfferEmail,
  offerPassExpiry,
  offerPassStatus,
} from "../../../supabase/functions/_shared/offer-pass";
import {
  BLACK_REOPEN_PLAN_SLUG,
  checkoutSubmitMessage,
  isOfferedOneTimePlan,
  planExcludesArsenalBonus,
  planFromSession,
  resolveOneTimePlan,
} from "../../../supabase/functions/_shared/one-time-purchase";
import * as site from "../offerPass";

const NOW = Date.parse("2026-12-12T13:00:00.000Z");

describe("Black reaberta por link individual (12/12/2026)", () => {
  it("site e servidor usam o mesmo slug", () => {
    expect(site.BLACK_REOPEN_PLAN_SLUG).toBe(BLACK_REOPEN_PLAN_SLUG);
  });

  it("só é vendida com um link válido, a R$ 399,90, 12 meses, só cartão e sem Arsenal Med", () => {
    expect(isOfferedOneTimePlan(BLACK_REOPEN_PLAN_SLUG, NOW)).toBe(false);
    const plan = resolveOneTimePlan(BLACK_REOPEN_PLAN_SLUG, NOW, { offerPassValid: true });
    expect(plan?.offered).toBe(true);
    expect(plan?.amountCents).toBe(39990);
    expect(plan?.accessPeriod).toBe("annual_12m");
    expect(plan?.paymentMethodTypes).toEqual(["card"]);
    expect(planExcludesArsenalBonus(BLACK_REOPEN_PLAN_SLUG)).toBe(true);
    expect(checkoutSubmitMessage(plan)).not.toMatch(/Arsenal/);
  });

  it("o webhook reconhece a compra pelo purpose próprio", () => {
    const plan = resolveOneTimePlan(BLACK_REOPEN_PLAN_SLUG, NOW, { offerPassValid: true })!;
    expect(planFromSession({ id: "cs_1", metadata: { purpose: plan.purpose } })?.slug).toBe(BLACK_REOPEN_PLAN_SLUG);
  });

  it("gera tokens de 32 caracteres, únicos e no formato aceito", () => {
    const a = generateOfferPassToken();
    const b = generateOfferPassToken();
    expect(isOfferPassTokenShape(a)).toBe(true);
    expect(a).not.toBe(b);
    expect(isOfferPassTokenShape("curto")).toBe(false);
    expect(isOfferPassTokenShape("../" + "a".repeat(29))).toBe(false);
  });

  it("vale 24 h por padrão e o painel não passa de 72 h", () => {
    expect(offerPassExpiry(NOW)).toBe("2026-12-13T13:00:00.000Z");
    expect(clampOfferHours(500)).toBe(72);
    expect(clampOfferHours(0)).toBe(1);
    expect(clampOfferHours("abc")).toBe(24);
  });

  it("vence no segundo exato do prazo; revogado ou usado não vale", () => {
    const row = { token: "x", email: "a@b.com", expires_at: "2026-12-13T13:00:00.000Z" };
    expect(offerPassStatus(row, Date.parse("2026-12-13T12:59:59.000Z"))).toBe("valid");
    expect(offerPassStatus(row, Date.parse("2026-12-13T13:00:00.000Z"))).toBe("expired");
    expect(offerPassStatus({ ...row, revoked_at: "2026-12-12T14:00:00Z" }, NOW)).toBe("revoked");
    expect(offerPassStatus({ ...row, used_at: "2026-12-12T14:00:00Z" }, NOW)).toBe("used");
  });

  it("a sessão do Stripe acompanha o prazo do link (mínimo 31 min, máximo 3 h)", () => {
    expect(checkoutExpiresAtForPass("2026-12-13T13:00:00.000Z", NOW)).toBe(Math.floor((NOW + 3 * 3_600_000) / 1000));
    expect(checkoutExpiresAtForPass("2026-12-12T14:00:00.000Z", NOW)).toBe(Math.floor(Date.parse("2026-12-12T14:00:00.000Z") / 1000));
    expect(checkoutExpiresAtForPass("2026-12-12T13:05:00.000Z", NOW)).toBe(Math.floor((NOW + 31 * 60_000) / 1000));
  });

  it("e-mail normalizado e mascarado na página", () => {
    expect(normalizeOfferEmail("  Artur@Gmail.com ")).toBe("artur@gmail.com");
    expect(normalizeOfferEmail("sem-arroba")).toBeNull();
    expect(maskOfferEmail("artur@gmail.com")).toBe("ar***@gmail.com");
    expect(maskOfferEmail("a@x.com")).toBe("a***@x.com");
  });

  it("cronômetro em hh:mm:ss, nunca negativo", () => {
    expect(site.splitCountdown(23 * 3_600_000 + 59 * 60_000 + 7_000)).toMatchObject({ hours: "23", minutes: "59", seconds: "07" });
    expect(site.splitCountdown(-5)).toMatchObject({ done: true, hours: "00", minutes: "00", seconds: "00" });
  });

  it("a mensagem cita o mesmo prazo e o preço regular de hoje", () => {
    const msg = site.offerPassMessage(site.offerPassUrl("t".repeat(32)));
    expect(msg).toContain("24 horas");
    expect(msg).toContain("R$ 999,90");
    expect(msg).toContain("https://medstation-ai.com.br/oferta/");
  });
});

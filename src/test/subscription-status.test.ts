import { describe, expect, it } from "vitest";
import { describeSubscription, hasPlan, type SubscriptionFacts } from "@/lib/subscriptionStatus";

const f = (o: Partial<SubscriptionFacts>): SubscriptionFacts => ({ accessStatus: "none", isLifetime: false, isAnnual: false, isTrial: false, subscriptionEnd: null, trialEndsAt: null, billingKind: null, cancelsAtEnd: false, ...o });
const end = "2027-03-10T15:00:00Z";

describe("situação da assinatura", () => {
  it("vitalícia vence qualquer outro estado e não oferece cobrança", () => {
    const v = describeSubscription(f({ accessStatus: "admin", isLifetime: true }));
    expect(v).toMatchObject({ kind: "vitalicia", action: null });
  });
  it("só promete renovação quando a cobrança renova mesmo", () => {
    expect(describeSubscription(f({ accessStatus: "paid_active", billingKind: "recurring", subscriptionEnd: end })).text).toContain("Renova em 10 de março de 2027");
    expect(describeSubscription(f({ accessStatus: "paid_active", billingKind: "recurring", cancelsAtEnd: true, subscriptionEnd: end })).text).not.toContain("Renova");
    expect(describeSubscription(f({ accessStatus: "paid_active", billingKind: "one_time", isAnnual: true, subscriptionEnd: end }))).toMatchObject({ title: "MedStation Anual", action: null });
  });
  it("em stand-by oferece regularizar o pagamento, não a venda", () => {
    expect(describeSubscription(f({ accessStatus: "standby" }))).toMatchObject({ kind: "pendente", label: "Em stand-by", action: "portal" });
  });
  it("quem já tem plano não vai para a página de venda; teste e sem plano vão", () => {
    for (const accessStatus of ["paid_active", "past_due", "standby", "courtesy_active", "admin"] as const) expect(hasPlan(f({ accessStatus }))).toBe(true);
    for (const accessStatus of ["trial_active", "trial_expired", "none", "verification_error"] as const) expect(hasPlan(f({ accessStatus }))).toBe(false);
    expect(hasPlan(f({ accessStatus: "courtesy_active", isTrial: true }))).toBe(false);
  });
});

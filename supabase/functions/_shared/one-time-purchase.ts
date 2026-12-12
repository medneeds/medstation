// Catálogo único de compras avulsas (one-time) da MedStation.
// Mensal no cartão continua sendo ASSINATURA RECORRENTE e não passa por aqui.
// Aqui vivem: Anual à vista (12 meses, cartão ou boleto) e o Pix mensal
// (30 dias) — este último fora da vitrine: o Pix foi retirado das opções —
// e a oferta Black MedStation (anual a R$ 399,90 só em novembro/2026, sem o
// bônus Arsenal Med). Valores que mudam com a data saem de pricing-schedule.ts.

import { BLACK_OFFER, isBlackActive, pricePhase, PRICE_TABLE } from "./pricing-schedule.ts";

export type PaymentCategory =
  | "recurring_card_monthly"
  | "pix_monthly_one_time"
  | "annual_one_time";

export type AccessPeriod = "monthly_30d" | "annual_12m";
export type PaymentMethod = "card" | "pix" | "boleto" | "unknown";

/** Formas de pagamento assíncronas: o Stripe só confirma dias depois. */
export const ASYNC_PAYMENT_METHODS = ["pix", "boleto"] as const;
/** Prazo de vencimento do boleto, em dias corridos. */
export const BOLETO_EXPIRES_AFTER_DAYS = 3;
export type CheckoutStatus = "started" | "completed" | "expired";
export type PurchaseStatus = "pending" | "paid" | "failed" | "expired";
export type RecoveryStatus = "not_needed" | "eligible" | "contacted" | "recovered" | "dismissed";

export const ANNUAL_PLAN_SLUG = "pro_completo_yearly";
export const MONTHLY_PIX_PLAN_SLUG = "pix_monthly_30d";
export const BLACK_ANNUAL_PLAN_SLUG = BLACK_OFFER.slug;
/** Black reaberta por link individual de 24 h (Artur, 12/12/2026): ver offer-pass.ts. */
export const BLACK_REOPEN_PLAN_SLUG = "black_reaberta_2026";

export const ANNUAL_PURPOSE = "annual_one_time_access";
export const MONTHLY_PIX_PURPOSE = "monthly_pix_one_time_access";
export const BLACK_ANNUAL_PURPOSE = "black_annual_one_time_access";
export const BLACK_REOPEN_PURPOSE = "black_reopen_annual_one_time_access";

export const ANNUAL_PRODUCT_ID = "prod_V4jGKeBPH2hGYg";
/** Produto próprio da Black no catálogo do Stripe (separa vendas e relatórios). */
export const BLACK_PRODUCT_ID = "prod_VXxBDmIzduPvt1";
export const ONE_TIME_CURRENCY = "brl";

export type OneTimePlan = {
  slug: string;
  purpose: string;
  amountCents: number;
  currency: string;
  productId: string;
  category: Exclude<PaymentCategory, "recurring_card_monthly">;
  accessPeriod: AccessPeriod;
  accessDays: number;
  /** Pix mensal é experimento Pix-first: não cai para cartão silenciosamente. */
  allowCardFallback: boolean;
  /** false = fora das opções de compra; o checkout recusa o plano. */
  offered: boolean;
  paymentMethodTypes: string[];
  /** Env var opcional com um Price one-time dedicado. */
  priceEnvVar: string;
  label: string;
  /** Compra que dá direito ao bônus Arsenal Med (anual e Black, desde 03/11/2026). */
  includesArsenalBonus: boolean;
  /** Etiqueta de campanha gravada na compra (metadata.offer). */
  offer?: string;
};

export const ONE_TIME_PLANS: Record<string, OneTimePlan> = {
  [ANNUAL_PLAN_SLUG]: {
    slug: ANNUAL_PLAN_SLUG,
    purpose: ANNUAL_PURPOSE,
    amountCents: 49990,
    currency: ONE_TIME_CURRENCY,
    productId: ANNUAL_PRODUCT_ID,
    category: "annual_one_time",
    accessPeriod: "annual_12m",
    accessDays: 365,
    allowCardFallback: true,
    offered: true,
    paymentMethodTypes: ["card", "boleto"],
    priceEnvVar: "STRIPE_ANNUAL_ONETIME_PRICE_ID",
    label: "MedStation Completo — 12 meses à vista",
    includesArsenalBonus: true,
  },
  [BLACK_ANNUAL_PLAN_SLUG]: {
    slug: BLACK_ANNUAL_PLAN_SLUG,
    purpose: BLACK_ANNUAL_PURPOSE,
    amountCents: BLACK_OFFER.amountCents,
    currency: ONE_TIME_CURRENCY,
    productId: BLACK_PRODUCT_ID,
    category: "annual_one_time",
    accessPeriod: "annual_12m",
    accessDays: 365,
    allowCardFallback: true,
    // Vendido só dentro da janela da Black: ver resolveOneTimePlan.
    offered: false,
    // Só cartão: boleto e Pix não estão ativos na conta, e o Stripe não parcela no Brasil.
    paymentMethodTypes: ["card"],
    // Sempre price_data com o valor da oferta: nenhum Price por env.
    priceEnvVar: "",
    label: "MedStation Completo — 12 meses + Arsenal Med (Black MedStation)",
    // Decisão do Artur (03/11/2026): a Black passa a incluir o Arsenal Med sem
    // acréscimo, para comparar com o anual + Arsenal de R$ 499,90 (mesmo produto).
    includesArsenalBonus: true,
    offer: "black_2026",
  },
  [BLACK_REOPEN_PLAN_SLUG]: {
    slug: BLACK_REOPEN_PLAN_SLUG,
    purpose: BLACK_REOPEN_PURPOSE,
    amountCents: BLACK_OFFER.amountCents,
    currency: ONE_TIME_CURRENCY,
    productId: BLACK_PRODUCT_ID,
    category: "annual_one_time",
    accessPeriod: "annual_12m",
    accessDays: 365,
    allowCardFallback: true,
    // Só com um link individual válido (offer_passes): ver resolveOneTimePlan.
    offered: false,
    paymentMethodTypes: ["card"],
    priceEnvVar: "",
    label: "MedStation Completo — 12 meses (Black reaberta)",
    // Decisão do Artur (12/12/2026): a reabertura é sem o bônus Arsenal Med.
    includesArsenalBonus: false,
    offer: BLACK_REOPEN_PLAN_SLUG,
  },
  [MONTHLY_PIX_PLAN_SLUG]: {
    slug: MONTHLY_PIX_PLAN_SLUG,
    purpose: MONTHLY_PIX_PURPOSE,
    amountCents: 5990,
    currency: ONE_TIME_CURRENCY,
    productId: ANNUAL_PRODUCT_ID,
    category: "pix_monthly_one_time",
    accessPeriod: "monthly_30d",
    accessDays: 30,
    allowCardFallback: false,
    // Pix retirado das opções de pagamento: o plano fica só para histórico.
    offered: false,
    paymentMethodTypes: ["pix"],
    // Decisão: Pix mensal usa SEMPRE price_data (5990 BRL). Um Price dedicado
    // legado de 4990 causaria divergência silenciosa de valor, então nenhum
    // price por env é aceito para este plano.
    priceEnvVar: "",
    label: "MedStation Completo — 30 dias via Pix",
    includesArsenalBonus: false,
  },
};

export function getOneTimePlan(plan: string | undefined | null): OneTimePlan | null {
  if (!plan) return null;
  return ONE_TIME_PLANS[plan] ?? null;
}

/**
 * Plano com os valores do momento: o anual passa a R$ 999,90 quando o preço de
 * lançamento acaba (o Price por env de R$ 499,90 deixa de valer) e a Black só
 * fica à venda dentro da janela de novembro.
 */
export function resolveOneTimePlan(
  plan: string | undefined | null,
  now: Date | number = Date.now(),
  options: { offerPassValid?: boolean } = {},
): OneTimePlan | null {
  const base = getOneTimePlan(plan);
  if (!base) return null;
  if (base.slug === ANNUAL_PLAN_SLUG && pricePhase(now) === "full") {
    return { ...base, amountCents: PRICE_TABLE.full.yearlyCents, priceEnvVar: "" };
  }
  if (base.slug === BLACK_ANNUAL_PLAN_SLUG) {
    return { ...base, offered: isBlackActive(now) };
  }
  if (base.slug === BLACK_REOPEN_PLAN_SLUG) {
    // O checkout confere o link (prazo, revogação, e-mail) antes de passar true.
    return { ...base, offered: options.offerPassValid === true };
  }
  return { ...base };
}

/** Compra que não dá direito ao bônus Arsenal Med (ex.: Pix mensal). */
export function planExcludesArsenalBonus(plan: string | undefined | null): boolean {
  const found = getOneTimePlan(plan);
  return found ? !found.includesArsenalBonus : false;
}

export function isOneTimePlan(plan: string | undefined | null): boolean {
  return getOneTimePlan(plan) !== null;
}

export function isAnnualPlan(plan: string | undefined | null): boolean {
  return plan === ANNUAL_PLAN_SLUG;
}

export function isMonthlyPixPlan(plan: string | undefined | null): boolean {
  return plan === MONTHLY_PIX_PLAN_SLUG;
}

export type OneTimeLineItem =
  | { price: string; quantity: number }
  | {
      quantity: number;
      price_data: {
        currency: string;
        unit_amount: number;
        product: string;
      };
    };

/**
 * Lê o Price one-time dedicado do plano. Planos sem env (Pix mensal) retornam
 * null sem consultar o ambiente: Deno.env.get("") lança "Key is an empty string".
 */
export function oneTimePriceIdFromEnv(
  plan: OneTimePlan,
  getEnv: (key: string) => string | undefined,
): string | null {
  if (!plan.priceEnvVar) return null;
  return getEnv(plan.priceEnvVar) ?? null;
}

/**
 * Usa um Price one-time configurado por env quando existir (preferido, mantém
 * relatórios do Stripe limpos). Sem env, cai para price_data one-time sobre o
 * produto existente — nunca cria produtos novos.
 */
export function buildOneTimeLineItem(
  planOrConfig: OneTimePlan,
  oneTimePriceId?: string | null,
): OneTimeLineItem {
  if (oneTimePriceId && oneTimePriceId.startsWith("price_")) {
    return { price: oneTimePriceId, quantity: 1 };
  }
  return {
    quantity: 1,
    price_data: {
      currency: planOrConfig.currency,
      unit_amount: planOrConfig.amountCents,
      product: planOrConfig.productId,
    },
  };
}

/**
 * Formas de pagamento da sessão. Sem as assíncronas (Pix/boleto ainda não
 * ativados na conta Stripe), planos com fallback seguem só no cartão.
 */
export function oneTimePaymentMethodTypes(plan: OneTimePlan, asyncEnabled: boolean): string[] {
  if (asyncEnabled) return [...plan.paymentMethodTypes];
  if (!plan.allowCardFallback) return [];
  return plan.paymentMethodTypes.filter(
    (m) => !(ASYNC_PAYMENT_METHODS as readonly string[]).includes(m),
  );
}

/** Opções do Stripe Checkout para os métodos assíncronos presentes. */
export function oneTimePaymentMethodOptions(methods: string[]): Record<string, unknown> | undefined {
  const options: Record<string, unknown> = {};
  // Parcelamento no cartão (até 12x) para as compras à vista.
  if (methods.includes("card")) options.card = { installments: { enabled: true } };
  if (methods.includes("boleto")) options.boleto = { expires_after_days: BOLETO_EXPIRES_AFTER_DAYS };
  return Object.keys(options).length ? options : undefined;
}

function mentionsUnavailable(lower: string): boolean {
  return (
    lower.includes("invalid") ||
    lower.includes("not activated") ||
    lower.includes("not available") ||
    lower.includes("not enabled") ||
    lower.includes("does not support")
  );
}

export function isPixUnavailableError(message: string): boolean {
  const lower = message.toLowerCase();
  return lower.includes("pix") && mentionsUnavailable(lower);
}

export function isBoletoUnavailableError(message: string): boolean {
  const lower = message.toLowerCase();
  return lower.includes("boleto") && mentionsUnavailable(lower);
}

/** Pix ou boleto recusados pela conta Stripe (forma de pagamento não ativada). */
export function isAsyncMethodUnavailableError(message: string): boolean {
  return isPixUnavailableError(message) || isBoletoUnavailableError(message);
}

/** Plano avulso que ainda pode ser vendido (o Pix mensal saiu da vitrine). */
export function isOfferedOneTimePlan(
  plan: string | undefined | null,
  now: Date | number = Date.now(),
): boolean {
  return resolveOneTimePlan(plan, now)?.offered === true;
}

export type MinimalCheckoutSession = {
  id: string;
  mode?: string | null;
  payment_status?: string | null;
  metadata?: Record<string, string> | null;
};

const ONE_TIME_PURPOSES = new Set(
  Object.values(ONE_TIME_PLANS).map((p) => p.purpose),
);

export function purposeOf(session: MinimalCheckoutSession): string | null {
  return session.metadata?.purpose ?? null;
}

export function planFromSession(session: MinimalCheckoutSession): OneTimePlan | null {
  const purpose = purposeOf(session);
  if (!purpose) return null;
  return Object.values(ONE_TIME_PLANS).find((p) => p.purpose === purpose) ?? null;
}

/**
 * Só concede acesso quando o pagamento foi de fato confirmado.
 * `checkout.session.completed` com Pix chega como `unpaid`/`processing`.
 */
export function shouldGrantOneTimeAccess(
  eventType: string,
  session: MinimalCheckoutSession,
): boolean {
  if (session.mode !== "payment") return false;
  const purpose = purposeOf(session);
  if (!purpose || !ONE_TIME_PURPOSES.has(purpose)) return false;
  if (eventType === "checkout.session.async_payment_succeeded") return true;
  if (eventType === "checkout.session.completed") return session.payment_status === "paid";
  return false;
}

export type AccessWindow = { accessStart: string; accessEnd: string };

/**
 * Nova compra legítima começa em max(agora, fim do acesso atual) e soma o
 * período do plano. A idempotência (mesmo pagamento reentregue) é garantida
 * pela unicidade da checkout session no banco — esta função só é chamada para
 * compras novas.
 */
export function computeAccessWindow(
  paidAt: Date,
  currentAccessEnd: string | Date | null | undefined,
  period: AccessPeriod,
): AccessWindow {
  const current = currentAccessEnd ? new Date(currentAccessEnd) : null;
  const startMs = current && current.getTime() > paidAt.getTime()
    ? current.getTime()
    : paidAt.getTime();
  const start = new Date(startMs);
  const end = new Date(start);
  if (period === "annual_12m") {
    end.setUTCFullYear(end.getUTCFullYear() + 1);
  } else {
    end.setUTCDate(end.getUTCDate() + 30);
  }
  return { accessStart: start.toISOString(), accessEnd: end.toISOString() };
}

/** Método de pagamento real observado na sessão/payment intent. */
export function normalizePaymentMethod(value: unknown): PaymentMethod {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return "unknown";
  const lower = raw.toLowerCase();
  if (lower === "pix") return "pix";
  if (lower === "boleto") return "boleto";
  if (lower === "card") return "card";
  return "unknown";
}

/** Falha/expiração vira oportunidade de recuperação comercial. */
export function recoveryStatusForOutcome(status: PurchaseStatus): RecoveryStatus {
  return status === "failed" || status === "expired" ? "eligible" : "not_needed";
}

export function utmFromMetadata(metadata: Record<string, string> | null | undefined) {
  const m = metadata ?? {};
  return {
    acquisition_source: m.acquisition ?? null,
    campaign: m.campaign ?? null,
    utm_source: m.utm_source ?? null,
    utm_campaign: m.utm_campaign ?? null,
  };
}

/**
 * Texto da página de pagamento do Stripe (custom_text.submit), acima do botão.
 * Mantém benefícios e a garantia incondicional de 7 dias visíveis na hora de
 * pagar; a regra fica aqui para os dois checkouts usarem o mesmo texto.
 */
export function checkoutSubmitMessage(plan: OneTimePlan | null | undefined): string {
  const guarantee = "Garantia incondicional de 7 dias: se não servir para você, devolvemos 100% do valor.";
  const assistants = "acesso completo aos 12 assistentes de IA da MedStation (Clínicus, Examinus, Prescriptus, Modo Escuta e mais)";
  if (!plan) return `Assinatura mensal com ${assistants}. Cancele quando quiser. ${guarantee}`;
  if (plan.slug === BLACK_ANNUAL_PLAN_SLUG) {
    return `Black MedStation: 12 meses de ${assistants} + o e-book Arsenal Med, em pagamento único e sem renovação automática. ${guarantee}`;
  }
  if (plan.slug === BLACK_REOPEN_PLAN_SLUG) {
    return `Black MedStation reaberta: 12 meses de ${assistants}, em pagamento único e sem renovação automática. ${guarantee}`;
  }
  if (plan.category === "annual_one_time") {
    const bonus = plan.includesArsenalBonus ? " Inclui o bônus Arsenal Med." : "";
    return `Plano anual: 12 meses de ${assistants}, em pagamento único e sem renovação automática.${bonus} ${guarantee}`;
  }
  return `30 dias de ${assistants}. ${guarantee}`;
}

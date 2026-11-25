/**
 * Homologação com catálogo próprio: o produto do Sandbox vem de STRIPE_PRODUCT_ID
 * (não é copiado da produção). Executa create-checkout, stripe-webhook,
 * check-subscription, referral-reward e resolveUserAccess de verdade, com Stripe
 * e Supabase simulados em memória. Escrito pelo Claude em 25/11/2026.
 *
 * Nada sai da máquina: `fetch` é substituído e o teste falha se for chamado;
 * o envio de e-mail é trocado por um registro. Isto NÃO é um checkout no
 * Sandbox: valida só o código, não a conta do Stripe.
 */
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
type Handler = (req: Request) => Promise<Response>;

const s = vi.hoisted(() => ({
  env: {} as Record<string, string>,
  handler: null as null | ((req: Request) => Promise<Response>),
  tables: {} as Record<string, Record<string, unknown>[]>,
  checkoutCreates: [] as Record<string, unknown>[],
  stripeSubs: [] as Record<string, unknown>[],
  emails: [] as string[],
  rpcs: [] as string[],
  failNextSubscriptionUpsert: false,
  stripeCalls: [] as string[],
}));

vi.mock("https://deno.land/std@0.190.0/http/server.ts", () => ({
  serve: (h: (req: Request) => Promise<Response>) => { s.handler = h; },
}));

vi.mock("../../../supabase/functions/_shared/transactional-email-templates/send-and-log.ts", () => ({
  sendTemplateEmailWithLog: async (template: string) => { s.emails.push(template); return { ok: true }; },
}));

vi.mock("https://esm.sh/stripe@18.5.0", async () => {
  const { createHmac: hmac, timingSafeEqual } = await import("node:crypto");
  class FakeStripe {
    static createSubtleCryptoProvider() { return {}; }
    customers = {
      list: async () => { s.stripeCalls.push("customers.list"); return { data: [] }; },
      retrieve: async (id: string) => ({ id, email: "homolog-medico@example.com", metadata: {} }),
    };
    subscriptions = {
      list: async () => { s.stripeCalls.push("subscriptions.list"); return { data: s.stripeSubs }; },
      update: async () => { s.stripeCalls.push("subscriptions.update"); return {}; },
      retrieve: async (id: string) => s.stripeSubs.find((x) => x.id === id),
    };
    paymentIntents = { retrieve: async () => ({ payment_method_types: ["card"] }) };
    checkout = {
      sessions: {
        create: async (params: Record<string, unknown>) => {
          s.checkoutCreates.push(params);
          return { id: `cs_test_sim_${s.checkoutCreates.length}`, url: "https://checkout.stripe.test/sim" };
        },
      },
    };
    // Mesmo esquema do Stripe: v1 = HMAC-SHA256(segredo, `${t}.${corpo}`).
    webhooks = {
      constructEventAsync: async (body: string, header: string, secret: string) => {
        const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
        const expected = hmac("sha256", secret).update(`${parts.t}.${body}`).digest("hex");
        const got = Buffer.from(parts.v1 ?? "", "utf8");
        if (got.length !== expected.length || !timingSafeEqual(got, Buffer.from(expected, "utf8"))) {
          throw new Error("No signatures found matching the expected signature for payload");
        }
        return JSON.parse(body);
      },
    };
  }
  return { default: FakeStripe };
});

vi.mock("https://esm.sh/@supabase/supabase-js@2.57.2", () => {
  const UNIQUE: Record<string, string> = {
    stripe_webhook_events: "stripe_event_id",
    stripe_one_time_purchases: "checkout_session_id",
  };
  const table = (name: string) => (s.tables[name] ??= []);
  const builder = (name: string) => {
    const filters: Array<(r: Row) => boolean> = [];
    let op: "select" | "insert" | "update" | "upsert" = "select";
    let payload: Row | Row[] = {};
    let conflict = "";
    let order: { col: string; asc: boolean } | null = null;
    let limit = Infinity;
    const matches = () => table(name).filter((r) => filters.every((f) => f(r)));
    const run = (): { data: unknown; error: unknown } => {
      if (op === "insert") {
        const rows = Array.isArray(payload) ? payload : [payload];
        const key = UNIQUE[name];
        if (key && rows.some((r) => table(name).some((x) => x[key] === r[key]))) {
          return { data: null, error: { code: "23505", message: "duplicate key" } };
        }
        table(name).push(...rows.map((r) => ({ id: `${name}_${table(name).length + 1}`, ...r })));
        return { data: rows, error: null };
      }
      if (op === "upsert") {
        if (name === "stripe_subscriptions" && s.failNextSubscriptionUpsert) {
          s.failNextSubscriptionUpsert = false;
          return { data: null, error: { code: "08006", message: "conexão simulada caiu" } };
        }
        const row = payload as Row;
        const found = table(name).find((x) => x[conflict] === row[conflict]);
        if (found) Object.assign(found, row); else table(name).push({ ...row });
        return { data: [row], error: null };
      }
      if (op === "update") {
        const hit = matches();
        hit.forEach((r) => Object.assign(r, payload));
        return { data: hit, error: null };
      }
      let rows = matches();
      if (order) {
        const { col, asc } = order;
        rows = [...rows].sort((a, b) => String(a[col]).localeCompare(String(b[col])) * (asc ? 1 : -1));
      }
      return { data: rows.slice(0, limit), error: null };
    };
    const chain: Record<string, unknown> = {
      select: () => chain,
      insert: (p: Row | Row[]) => { op = "insert"; payload = p; return chain; },
      update: (p: Row) => { op = "update"; payload = p; return chain; },
      upsert: (p: Row, o: { onConflict: string }) => { op = "upsert"; payload = p; conflict = o.onConflict; return chain; },
      eq: (c: string, v: unknown) => { filters.push((r) => r[c] === v); return chain; },
      neq: (c: string, v: unknown) => { filters.push((r) => r[c] !== v); return chain; },
      in: (c: string, v: unknown[]) => { filters.push((r) => v.includes(r[c])); return chain; },
      gt: (c: string, v: string) => { filters.push((r) => String(r[c] ?? "") > v); return chain; },
      is: (c: string, v: unknown) => { filters.push((r) => (r[c] ?? null) === v); return chain; },
      or: () => chain,
      order: (col: string, o?: { ascending?: boolean }) => { order = { col, asc: o?.ascending !== false }; return chain; },
      limit: (n: number) => { limit = n; return chain; },
      maybeSingle: async () => {
        const r = run();
        return { data: Array.isArray(r.data) ? (r.data[0] ?? null) : r.data, error: r.error };
      },
      then: (ok: (v: unknown) => void, bad?: (e: unknown) => void) => Promise.resolve(run()).then(ok, bad),
    };
    chain.single = chain.maybeSingle;
    return chain;
  };
  const user = { id: "00000000-0000-4000-8000-000000000001", email: "homolog-medico@example.com", created_at: "2024-01-01T00:00:00.000Z" };
  return {
    createClient: () => ({
      from: builder,
      rpc: async (fn: string) => {
        s.rpcs.push(fn);
        return { data: fn === "has_role" || fn === "has_active_courtesy" ? false : null, error: null };
      },
      auth: {
        getUser: async () => ({ data: { user }, error: null }),
        admin: { listUsers: async () => ({ data: { users: [user] }, error: null }) },
      },
    }),
  };
});

const USER_ID = "00000000-0000-4000-8000-000000000001";
/** Produto criado no Sandbox, com ID próprio (o Stripe gera um prod_ novo). */
const PRODUTO_PLANO = "prod_SandboxCompleto01";
const PRODUTO_PRODUCAO = "prod_V4jGKeBPH2hGYg";
const PRODUTO_BLACK_SANDBOX = "prod_SandboxBlack0001";
// 01/12/2026 00:00 em São Luís (UTC-3, sem horário de verão) = 03:00 UTC.
const VIRADA = Date.parse("2026-12-01T03:00:00.000Z");
const ANTES_DA_VIRADA = new Date(VIRADA - 1);
const NA_VIRADA = new Date(VIRADA);
const SEGREDO = "whsec_ficticio_homologacao";
const LANCAMENTO = new Date("2026-11-25T15:00:00.000Z");
const PRECO_CHEIO = new Date("2026-12-02T15:00:00.000Z");

async function load(path: string): Promise<Handler> {
  s.handler = null;
  vi.resetModules();
  await import(path);
  if (!s.handler) throw new Error(`a função ${path} não registrou o handler`);
  return s.handler;
}

const checkoutReq = (body: Row) => new Request("http://localhost/functions/v1/create-checkout", {
  method: "POST",
  headers: { Authorization: "Bearer jwt-ficticio", origin: "http://localhost:8080", "content-type": "application/json" },
  body: JSON.stringify(body),
});

function signed(event: Row): Request {
  const body = JSON.stringify(event);
  const t = Math.floor(Date.now() / 1000);
  const v1 = createHmac("sha256", SEGREDO).update(`${t}.${body}`).digest("hex");
  return new Request("http://localhost/functions/v1/stripe-webhook", {
    method: "POST", headers: { "stripe-signature": `t=${t},v1=${v1}` }, body,
  });
}

const monthlySub = (status = "active") => ({
  id: "sub_sim_mensal", customer: "cus_sim_1", status, currency: "brl",
  metadata: { user_id: USER_ID }, cancel_at_period_end: false, canceled_at: null,
  items: { data: [{
    quantity: 1,
    current_period_start: Math.floor(Date.now() / 1000),
    current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400,
    price: { id: "price_1SandboxMensal01", product: PRODUTO_PLANO, unit_amount: 4990, currency: "brl", recurring: { interval: "month", interval_count: 1 } },
  }] },
});

const fetchSpy = vi.fn(async () => { throw new Error("rede proibida no teste"); });

beforeEach(() => {
  s.env = {
    SUPABASE_URL: "https://qcvvwbbeuvawgccstyro.supabase.co",
    SUPABASE_ANON_KEY: "anon-ficticia",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-ficticia",
    STRIPE_SECRET_KEY: "sk_test_ficticia0000",
    STRIPE_WEBHOOK_SECRET: SEGREDO,
    STRIPE_PRICE_MONTHLY: "price_1SandboxMensal01",
    STRIPE_PRODUCT_ID: PRODUTO_PLANO,
    APP_BASE_URL: "http://localhost:8080",
  };
  Object.assign(s, { tables: {}, checkoutCreates: [], stripeSubs: [], emails: [], rpcs: [], failNextSubscriptionUpsert: false, stripeCalls: [] });
  (globalThis as { Deno?: unknown }).Deno = { env: { get: (k: string) => s.env[k] } };
  fetchSpy.mockClear();
  vi.stubGlobal("fetch", fetchSpy);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  expect(fetchSpy).not.toHaveBeenCalled();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (globalThis as { Deno?: unknown }).Deno;
});

const CHECKOUT = "../../../supabase/functions/create-checkout/index.ts";
const WEBHOOK = "../../../supabase/functions/stripe-webhook/index.ts";
const PRODUCTION_URL = "https://rwiovxyftfbkvzbepfqi.supabase.co";
const usuario = { id: USER_ID, email: "homolog-medico@example.com", created_at: "2024-01-01T00:00:00.000Z" };
const at = (d: Date) => vi.useFakeTimers({ now: d, toFake: ["Date"] });
type Created = {
  mode: string; discounts?: unknown; success_url?: string; cancel_url?: string;
  line_items: Array<{ price?: string; quantity?: number; price_data?: Row }>; metadata: Row;
};
const created = (i = 0) => s.checkoutCreates[i] as Created;

describe("a virada de preço é 01/12/2026 00:00 em São Luís", () => {
  it("os instantes do teste caem em 30/11 23:59:59 e 01/12 00:00:00 no fuso de São Luís", () => {
    const fmt = (d: Date) => new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Fortaleza", dateStyle: "short", timeStyle: "medium",
    }).format(d);
    expect(fmt(ANTES_DA_VIRADA)).toMatch(/^30\/11\/2026,? 23:59:59$/);
    expect(fmt(NA_VIRADA)).toMatch(/^01\/12\/2026,? 00:00:00$/);
  });
});

describe("checkout da homologação com catálogo próprio", () => {
  it("mensal 1 ms antes da virada: Price do Sandbox (STRIPE_PRICE_MONTHLY)", async () => {
    at(ANTES_DA_VIRADA);
    expect((await (await load(CHECKOUT))(checkoutReq({ plan: "pro_completo" }))).status).toBe(200);
    expect(created()).toMatchObject({ mode: "subscription", line_items: [{ price: "price_1SandboxMensal01", quantity: 1 }] });
    expect(created().metadata).toMatchObject({ pricing_cohort: "current_unified" });
  });

  it("mensal na virada: R$ 99,90 por price_data sobre o produto do Sandbox, não o de produção", async () => {
    at(NA_VIRADA);
    expect((await (await load(CHECKOUT))(checkoutReq({ plan: "pro_completo" }))).status).toBe(200);
    expect(created().line_items).toEqual([{ quantity: 1, price_data: {
      currency: "brl", unit_amount: 9990, product: PRODUTO_PLANO, recurring: { interval: "month" },
    } }]);
    expect(created().metadata).toMatchObject({ pricing_cohort: "full_price_2026_12" });
  });

  it("anual antes e depois da virada: produto do Sandbox, R$ 499,90 e R$ 999,90", async () => {
    at(ANTES_DA_VIRADA);
    await (await load(CHECKOUT))(checkoutReq({ plan: "pro_completo_yearly" }));
    at(NA_VIRADA);
    await (await load(CHECKOUT))(checkoutReq({ plan: "pro_completo_yearly" }));
    for (const [i, amount] of [[0, 49990], [1, 99990]] as const) {
      expect(created(i).mode).toBe("payment");
      expect(created(i).line_items[0].price_data).toEqual({ currency: "brl", unit_amount: amount, product: PRODUTO_PLANO });
      expect(created(i).metadata).toMatchObject({ purpose: "annual_one_time_access", access_period: "annual_12m" });
    }
  });

  it("sem STRIPE_PRODUCT_ID o checkout fica fechado, antes de qualquer chamada ao Stripe", async () => {
    delete s.env.STRIPE_PRODUCT_ID;
    const res = await (await load(CHECKOUT))(checkoutReq({ plan: "pro_completo" }));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: "ENVIRONMENT_NOT_CONFIGURED" });
    expect(s.stripeCalls).toEqual([]);
    expect(s.checkoutCreates).toHaveLength(0);
  });

  it("Black sem produto do Sandbox não é vendida; com STRIPE_BLACK_PRODUCT_ID usa esse produto", async () => {
    at(new Date("2026-11-25T15:00:00.000Z"));
    const fechado = await (await load(CHECKOUT))(checkoutReq({ plan: "black_anual_2026" }));
    expect(fechado.status).toBe(503);
    expect(s.stripeCalls).toEqual([]);
    expect(s.checkoutCreates).toHaveLength(0);

    s.env.STRIPE_BLACK_PRODUCT_ID = PRODUTO_BLACK_SANDBOX;
    expect((await (await load(CHECKOUT))(checkoutReq({ plan: "black_anual_2026" }))).status).toBe(200);
    expect(created().line_items[0].price_data).toEqual({ currency: "brl", unit_amount: 39990, product: PRODUTO_BLACK_SANDBOX });
  });

  it("indicação: o cupom de produção gravado no banco é ignorado; só vale STRIPE_REFERRAL_COUPON", async () => {
    s.tables.referral_settings = [{ id: 1, active: true, referred_stripe_coupon: "XzP9db0s" }];
    s.tables.referrals = [{ id: "ref_1", referred_user_id: USER_ID, status: "pending" }];
    await (await load(CHECKOUT))(checkoutReq({ plan: "pro_completo" }));
    expect(created().discounts).toBeUndefined();

    s.env.STRIPE_REFERRAL_COUPON = "CUPOM_SANDBOX";
    await (await load(CHECKOUT))(checkoutReq({ plan: "pro_completo" }));
    expect(created(1).discounts).toEqual([{ coupon: "CUPOM_SANDBOX" }]);
  });

  it("retorno: origem do app da homologação vale; origem do site de produção é recusada sem criar sessão", async () => {
    await (await load(CHECKOUT))(checkoutReq({ plan: "pro_completo" }));
    expect(String(created().success_url)).toMatch(/^http:\/\/localhost:8080\/obrigado\?success=true&plan=pro_completo&session_id=/);
    expect(String(created().cancel_url)).toBe("http://localhost:8080/pricing?canceled=true");

    const req = new Request("http://localhost/functions/v1/create-checkout", {
      method: "POST",
      headers: { Authorization: "Bearer jwt-ficticio", origin: "https://medstation-ai.com.br", "content-type": "application/json" },
      body: JSON.stringify({ plan: "pro_completo" }),
    });
    expect((await (await load(CHECKOUT))(req)).status).toBe(500);
    expect(s.checkoutCreates).toHaveLength(1);
  });
});

describe("produção continua igual (variáveis de homologação ignoradas)", () => {
  beforeEach(() => {
    s.env.SUPABASE_URL = PRODUCTION_URL;
    s.env.STRIPE_PRODUCT_ID = PRODUTO_PLANO;
    s.env.STRIPE_PRICE_MONTHLY = "price_1SandboxMensal01";
    s.env.STRIPE_BLACK_PRODUCT_ID = PRODUTO_BLACK_SANDBOX;
  });

  it("mensal antes da virada: Price de produção; na virada: R$ 99,90 sobre o produto de produção", async () => {
    at(ANTES_DA_VIRADA);
    await (await load(CHECKOUT))(checkoutReq({ plan: "pro_completo" }));
    at(NA_VIRADA);
    await (await load(CHECKOUT))(checkoutReq({ plan: "pro_completo" }));
    expect(created(0).line_items).toEqual([{ price: "price_1U4Zo7ACiwQRloW4cJIn0jYn", quantity: 1 }]);
    expect(created(1).line_items[0].price_data).toMatchObject({ unit_amount: 9990, product: PRODUTO_PRODUCAO });
  });

  it("anual e Black usam os produtos de produção", async () => {
    at(new Date("2026-11-25T15:00:00.000Z"));
    await (await load(CHECKOUT))(checkoutReq({ plan: "pro_completo_yearly" }));
    await (await load(CHECKOUT))(checkoutReq({ plan: "black_anual_2026" }));
    expect(created(0).line_items[0].price_data).toEqual({ currency: "brl", unit_amount: 49990, product: PRODUTO_PRODUCAO });
    expect(created(1).line_items[0].price_data).toEqual({ currency: "brl", unit_amount: 39990, product: "prod_VXxBDmIzduPvt1" });
  });

  it("o acesso continua ligado ao produto de produção", async () => {
    const { unifiedProductId } = await import("../../../supabase/functions/_shared/deploy-environment.ts");
    expect(unifiedProductId((k) => s.env[k])).toBe(PRODUTO_PRODUCAO);
  });
});

describe("webhook repetido e acesso pago no modelo de teste", () => {
  const sub = (product = PRODUTO_PLANO) => {
    const x = monthlySub();
    x.items.data[0].price.product = product;
    return x;
  };
  const completed = { id: "evt_sim_cfg_1", type: "checkout.session.completed", data: { object: {
    id: "cs_test_cfg_1", object: "checkout.session", mode: "subscription", payment_status: "paid",
    subscription: "sub_sim_mensal", customer: "cus_sim_1", amount_total: 4990, currency: "brl",
    customer_details: { email: "homolog-medico@example.com" }, metadata: { user_id: USER_ID, plan: "pro_completo" },
  } } };
  const annual = { id: "evt_sim_cfg_anual", type: "checkout.session.completed", data: { object: {
    id: "cs_test_cfg_anual", object: "checkout.session", mode: "payment", payment_status: "paid",
    payment_intent: "pi_sim_cfg", customer: "cus_sim_1", amount_total: 49990, currency: "brl",
    payment_method_types: ["card"], customer_details: { email: "homolog-medico@example.com" },
    metadata: {
      user_id: USER_ID, plan: "pro_completo_yearly", purpose: "annual_one_time_access",
      payment_category: "annual_one_time", access_period: "annual_12m", access_days: "365",
    },
  } } };

  it("mensal: três entregas do mesmo evento gravam uma assinatura e processam uma vez", async () => {
    s.stripeSubs = [sub()];
    const webhook = await load(WEBHOOK);
    const bodies = [];
    for (let i = 0; i < 3; i++) bodies.push(await (await webhook(signed(completed))).json());
    expect(bodies).toEqual([{ received: true }, { received: true, duplicate: true }, { received: true, duplicate: true }]);
    expect(s.tables.stripe_webhook_events).toHaveLength(1);
    expect(s.tables.stripe_webhook_events[0]).toMatchObject({ status: "processed", attempts: 1 });
    expect(s.tables.stripe_subscriptions).toHaveLength(1);
    expect(s.tables.stripe_subscriptions[0]).toMatchObject({ product_id: PRODUTO_PLANO, monthly_amount_cents: 4990 });
    expect(s.emails).toEqual([]);
  });

  it("mensal: acesso paid_active com Assistentes e Consultório, sem trial, cortesia ou admin", async () => {
    s.stripeSubs = [sub()];
    await (await load(WEBHOOK))(signed(completed));
    const { resolveUserAccess } = await import("../../../supabase/functions/_shared/access-control.ts");
    const a = await resolveUserAccess(usuario);
    expect(a).toMatchObject({
      status: "paid_active", canUsePlatform: true, isPaidSubscriber: true, isTrial: false, trialSource: null,
      hasAgents: true, hasConsultorio: true, isAnnual: false, productIds: [PRODUTO_PLANO], pricingCohort: "current_unified",
    });
    expect(a.status).not.toMatch(/admin|courtesy|trial/);
    expect(s.rpcs).toContain("has_role");
  });

  it("com o catálogo do Sandbox, o produto de produção não libera os módulos", async () => {
    s.stripeSubs = [sub(PRODUTO_PRODUCAO)];
    await (await load(WEBHOOK))(signed(completed));
    const { resolveUserAccess } = await import("../../../supabase/functions/_shared/access-control.ts");
    const a = await resolveUserAccess(usuario);
    expect(a).toMatchObject({ status: "paid_active", hasAgents: false, hasConsultorio: false });
  });

  it("anual: reentrega e evento tardio da mesma sessão não concedem de novo; acesso anual com os dois módulos", async () => {
    const webhook = await load(WEBHOOK);
    await webhook(signed(annual));
    const before = { ...s.tables.stripe_one_time_purchases[0] };
    expect(await (await webhook(signed(annual))).json()).toEqual({ received: true, duplicate: true });
    await webhook(signed({ ...annual, id: "evt_sim_cfg_anual_2", type: "checkout.session.async_payment_succeeded" }));
    expect(s.tables.stripe_one_time_purchases).toHaveLength(1);
    expect(s.tables.stripe_one_time_purchases[0]).toMatchObject({ access_end: before.access_end, paid_at: before.paid_at });
    expect(s.emails).toEqual([]);

    const { resolveUserAccess } = await import("../../../supabase/functions/_shared/access-control.ts");
    const a = await resolveUserAccess(usuario);
    expect(a).toMatchObject({
      status: "paid_active", hasAgents: true, hasConsultorio: true, isAnnual: true, isTrial: false, productIds: [PRODUTO_PLANO],
    });
  });
});

describe("indicações não são recompensadas fora de produção", () => {
  const paidAnnualRow = () => ({
    user_id: USER_ID, status: "paid", access_period: "annual_12m", checkout_session_id: "cs_x",
    access_end: new Date(Date.now() + 200 * 86400e3).toISOString(),
  });
  const checkReq = () => new Request("http://localhost/functions/v1/check-subscription", {
    method: "POST", headers: { Authorization: "Bearer jwt-ficticio" },
  });

  it("check-subscription de um pagante indicado não dispara referral-reward na homologação", async () => {
    s.tables.stripe_one_time_purchases = [paidAnnualRow()];
    s.tables.referrals = [{ id: "ref_1", referred_user_id: USER_ID, referrer_id: "pessoa-real", status: "pending" }];
    const res = await (await load("../../../supabase/functions/check-subscription/index.ts"))(checkReq());
    expect(await res.json()).toMatchObject({ access_active: true, access_status: "paid_active", has_agents: true, has_consultorio: true });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(s.tables.referrals[0].status).toBe("pending");
  });

  it("em produção o mesmo cenário dispara a recompensa (regra de produção mantida)", async () => {
    s.env.SUPABASE_URL = PRODUCTION_URL;
    s.tables.stripe_one_time_purchases = [paidAnnualRow()];
    s.tables.referrals = [{ id: "ref_1", referred_user_id: USER_ID, referrer_id: "pessoa-real", status: "pending" }];
    await (await load("../../../supabase/functions/check-subscription/index.ts"))(checkReq());
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String((fetchSpy.mock.calls[0] as unknown[])[0])).toMatch(/\/functions\/v1\/referral-reward$/);
    fetchSpy.mockClear(); // a chamada era esperada aqui; o afterEach confere as demais
  });

  it("referral-reward chamado direto na homologação não toca Stripe, indicação nem e-mail", async () => {
    s.tables.referrals = [{ id: "ref_1", referred_user_id: USER_ID, referrer_id: "pessoa-real", status: "pending" }];
    const req = new Request("http://localhost/functions/v1/referral-reward", {
      method: "POST", headers: { Authorization: "Bearer service-role-ficticia" },
      body: JSON.stringify({ referred_user_id: USER_ID }),
    });
    const res = await (await load("../../../supabase/functions/referral-reward/index.ts"))(req);
    expect(await res.json()).toEqual({ ok: false, reason: "outside_production" });
    expect(s.tables.referrals[0].status).toBe("pending");
    expect(s.stripeCalls).toEqual([]);
    expect(s.emails).toEqual([]);
  });
});

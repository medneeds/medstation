/**
 * Fluxo de pagamento da homologação executando as funções de verdade
 * (create-checkout, stripe-webhook e resolveUserAccess) com Stripe e Supabase
 * simulados em memória. Escrito pelo Claude em 25/11/2026.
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
      list: async () => ({ data: [] }),
      retrieve: async (id: string) => ({ id, email: "homolog-medico@example.com", metadata: {} }),
    };
    subscriptions = {
      list: async () => ({ data: s.stripeSubs }),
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
const PRODUTO_PLANO = "prod_V4jGKeBPH2hGYg";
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
    // Opção A expressa por configuração: o produto do Sandbox criado com o mesmo ID.
    STRIPE_PRODUCT_ID: "prod_V4jGKeBPH2hGYg",
    APP_BASE_URL: "http://localhost:8080",
  };
  Object.assign(s, { tables: {}, checkoutCreates: [], stripeSubs: [], emails: [], rpcs: [], failNextSubscriptionUpsert: false });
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

describe("create-checkout na homologação (Stripe simulado)", () => {
  it("mensal no lançamento usa o Price do Sandbox de STRIPE_PRICE_MONTHLY", async () => {
    vi.useFakeTimers({ now: LANCAMENTO, toFake: ["Date"] });
    const res = await (await load("../../../supabase/functions/create-checkout/index.ts"))(checkoutReq({ plan: "pro_completo" }));
    expect(res.status).toBe(200);
    const p = s.checkoutCreates[0];
    expect(p).toMatchObject({ mode: "subscription", line_items: [{ price: "price_1SandboxMensal01", quantity: 1 }] });
    expect(String(p.success_url)).toMatch(/^http:\/\/localhost:8080\/obrigado\?success=true&plan=pro_completo&session_id=/);
  });

  it("depois de 01/12/2026 o mensal deixa de usar o Price e cria price_data com o ID do produto fixo no código", async () => {
    vi.useFakeTimers({ now: PRECO_CHEIO, toFake: ["Date"] });
    await (await load("../../../supabase/functions/create-checkout/index.ts"))(checkoutReq({ plan: "pro_completo" }));
    expect(s.checkoutCreates[0]).toMatchObject({
      line_items: [{ price_data: { product: PRODUTO_PLANO, unit_amount: 9990, recurring: { interval: "month" } } }],
    });
  });

  it("anual à vista sempre cria price_data com o ID do produto fixo no código", async () => {
    vi.useFakeTimers({ now: LANCAMENTO, toFake: ["Date"] });
    await (await load("../../../supabase/functions/create-checkout/index.ts"))(checkoutReq({ plan: "pro_completo_yearly" }));
    const p = s.checkoutCreates[0] as { mode: string; line_items: Array<{ price_data?: { product?: string } }>; metadata: Row };
    expect(p.mode).toBe("payment");
    expect(p.line_items[0].price_data?.product).toBe(PRODUTO_PLANO);
    expect(p.metadata).toMatchObject({ purpose: "annual_one_time_access", access_period: "annual_12m" });
  });

  it("chave do modo real fora de produção: recusa antes de qualquer chamada ao Stripe", async () => {
    s.env.STRIPE_SECRET_KEY = "sk_live_naoUsar0000";
    const res = await (await load("../../../supabase/functions/create-checkout/index.ts"))(checkoutReq({ plan: "pro_completo" }));
    expect(res.status).toBe(503);
    expect(s.checkoutCreates).toHaveLength(0);
  });
});

describe("stripe-webhook: assinatura mensal, reentrega e acesso", () => {
  const completed = { id: "evt_sim_checkout_1", type: "checkout.session.completed", data: { object: {
    id: "cs_test_sim_1", object: "checkout.session", mode: "subscription", payment_status: "paid",
    subscription: "sub_sim_mensal", customer: "cus_sim_1", amount_total: 4990, currency: "brl",
    customer_details: { email: "homolog-medico@example.com" }, metadata: { user_id: USER_ID, plan: "pro_completo" },
  } } };

  it("assinatura inválida é recusada sem tocar o banco", async () => {
    const webhook = await load("../../../supabase/functions/stripe-webhook/index.ts");
    const req = signed(completed);
    const forged = new Request(req.url, { method: "POST", headers: { "stripe-signature": "t=1,v1=00" }, body: JSON.stringify(completed) });
    expect((await webhook(forged)).status).toBe(400);
    expect(s.tables.stripe_webhook_events ?? []).toHaveLength(0);
  });

  it("checkout concluído grava a assinatura; a reentrega do mesmo evento é ignorada", async () => {
    s.stripeSubs = [monthlySub()];
    const webhook = await load("../../../supabase/functions/stripe-webhook/index.ts");

    const first = await webhook(signed(completed));
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ received: true });

    const again = await webhook(signed(completed));
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ received: true, duplicate: true });

    expect(s.tables.stripe_webhook_events).toHaveLength(1);
    expect(s.tables.stripe_webhook_events[0]).toMatchObject({ status: "processed", attempts: 1 });
    expect(s.tables.stripe_subscriptions).toHaveLength(1);
    expect(s.tables.stripe_subscriptions[0]).toMatchObject({
      user_id: USER_ID, status: "active", product_id: PRODUTO_PLANO, billing_interval: "month", monthly_amount_cents: 4990,
    });
    expect(s.emails).toEqual([]);
  });

  it("se o processamento falha, o evento fica 'failed' e a reentrega do Stripe conclui (2 tentativas)", async () => {
    s.stripeSubs = [monthlySub()];
    s.failNextSubscriptionUpsert = true;
    const webhook = await load("../../../supabase/functions/stripe-webhook/index.ts");

    expect((await webhook(signed(completed))).status).toBe(500);
    expect(s.tables.stripe_webhook_events[0]).toMatchObject({ status: "failed", attempts: 1 });
    expect(s.tables.stripe_subscriptions ?? []).toHaveLength(0);

    expect((await webhook(signed(completed))).status).toBe(200);
    expect(s.tables.stripe_webhook_events[0]).toMatchObject({ status: "processed", attempts: 2 });
    expect(s.tables.stripe_subscriptions).toHaveLength(1);
  });

  it("depois do webhook, o acesso mensal é paid_active com Assistentes e Consultório, sem admin, cortesia nem trial", async () => {
    s.stripeSubs = [monthlySub()];
    const webhook = await load("../../../supabase/functions/stripe-webhook/index.ts");
    await webhook(signed(completed));

    const { resolveUserAccess } = await import("../../../supabase/functions/_shared/access-control.ts");
    s.stripeSubs = [monthlySub()];
    // A busca por e-mail no Stripe simulado volta vazia: o cliente só é achado
    // pelo espelho stripe_subscriptions que o webhook acabou de gravar.
    const a = await resolveUserAccess({ id: USER_ID, email: "homolog-medico@example.com", created_at: "2024-01-01T00:00:00.000Z" });
    expect(a).toMatchObject({
      status: "paid_active", canUsePlatform: true, isPaidSubscriber: true,
      hasAgents: true, hasConsultorio: true, isAnnual: false, isTrial: false,
    });
    expect(a.status).not.toMatch(/admin|courtesy|trial/);
  });
});

describe("stripe-webhook: anual à vista, separado do mensal", () => {
  const annual = { id: "evt_sim_anual_1", type: "checkout.session.completed", data: { object: {
    id: "cs_test_sim_anual", object: "checkout.session", mode: "payment", payment_status: "paid",
    payment_intent: "pi_sim_1", customer: "cus_sim_1", amount_total: 49990, currency: "brl",
    payment_method_types: ["card"], customer_details: { email: "homolog-medico@example.com" },
    metadata: {
      user_id: USER_ID, plan: "pro_completo_yearly", purpose: "annual_one_time_access",
      payment_category: "annual_one_time", access_period: "annual_12m", access_days: "365",
    },
  } } };

  it("grava a compra anual de 12 meses uma vez; a reentrega não concede de novo; sem bônus nem e-mail fora de produção", async () => {
    const webhook = await load("../../../supabase/functions/stripe-webhook/index.ts");
    expect((await webhook(signed(annual))).status).toBe(200);
    expect(await (await webhook(signed(annual))).json()).toEqual({ received: true, duplicate: true });

    const rows = s.tables.stripe_one_time_purchases;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ user_id: USER_ID, status: "paid", access_period: "annual_12m", payment_category: "annual_one_time" });
    const days = (Date.parse(String(rows[0].access_end)) - Date.parse(String(rows[0].access_start))) / 86400e3;
    expect(days).toBeGreaterThanOrEqual(364);
    expect(s.tables.stripe_subscriptions ?? []).toHaveLength(0);
    expect(s.emails).toEqual([]);
  });

  it("outro evento da mesma sessão (async_payment_succeeded) não concede o período de novo", async () => {
    const webhook = await load("../../../supabase/functions/stripe-webhook/index.ts");
    await webhook(signed(annual));
    const before = { ...s.tables.stripe_one_time_purchases[0] };
    const late = { ...annual, id: "evt_sim_anual_2", type: "checkout.session.async_payment_succeeded" };
    expect((await webhook(signed(late))).status).toBe(200);
    expect(s.tables.stripe_webhook_events).toHaveLength(2);
    expect(s.tables.stripe_one_time_purchases).toHaveLength(1);
    expect(s.tables.stripe_one_time_purchases[0]).toMatchObject({
      last_event_id: "evt_sim_anual_1", access_end: before.access_end, paid_at: before.paid_at,
    });
  });

  it("o acesso resultante é anual (isAnnual) e libera os dois módulos", async () => {
    const webhook = await load("../../../supabase/functions/stripe-webhook/index.ts");
    await webhook(signed(annual));
    const { resolveUserAccess } = await import("../../../supabase/functions/_shared/access-control.ts");
    const a = await resolveUserAccess({ id: USER_ID, email: "homolog-medico@example.com", created_at: "2024-01-01T00:00:00.000Z" });
    expect(a).toMatchObject({ status: "paid_active", hasAgents: true, hasConsultorio: true, isAnnual: true, isTrial: false });
  });
});

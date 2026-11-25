/**
 * Acesso de uma assinatura simulada, executando resolveUserAccess de verdade
 * com Stripe e Supabase simulados em memória. Escrito pelo Claude em 25/11/2026.
 * Nenhuma chamada de rede: os módulos do esm.sh são trocados por dublês.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  env: {} as Record<string, string>,
  subscriptions: [] as unknown[],
  oneTime: [] as unknown[],
  isAdmin: false,
  courtesy: false,
  trialEndsAt: null as string | null,
}));

vi.mock("https://esm.sh/stripe@18.5.0", () => ({
  default: class {
    customers = { list: async () => ({ data: [{ id: "cus_simulado_1" }] }) };
    subscriptions = { list: async () => ({ data: state.subscriptions }) };
  },
}));

vi.mock("https://esm.sh/@supabase/supabase-js@2.57.2", () => {
  const query = (table: string) => {
    const rows = () => (table === "stripe_one_time_purchases" ? state.oneTime
      : table === "profiles" ? [{ trial_started_at: null, trial_ends_at: state.trialEndsAt, trial_source: null }]
      : []);
    const chain: Record<string, unknown> = {};
    for (const m of ["select", "eq", "or", "gt", "order", "limit", "in", "is"]) chain[m] = () => chain;
    chain.maybeSingle = async () => ({ data: rows()[0] ?? null, error: null });
    chain.single = chain.maybeSingle;
    chain.then = (resolve: (v: unknown) => void) => resolve({ data: rows(), error: null });
    return chain;
  };
  return {
    createClient: () => ({
      from: query,
      rpc: async (name: string) => ({
        data: name === "has_role" ? state.isAdmin : name === "has_active_courtesy" ? state.courtesy : null,
        error: null,
      }),
    }),
  };
});

// No Sandbox, o produto do plano é criado com o MESMO ID do modo real
// (a API do Stripe aceita `id` na criação do produto); os preços têm IDs novos.
const LIVE_UNIFIED = "prod_V4jGKeBPH2hGYg";
const future = Math.floor(Date.now() / 1000) + 30 * 86400;
const sub = (product: string, interval: "month" | "year") => ({
  status: "active",
  items: { data: [{ current_period_end: future, price: { product, recurring: { interval } } }] },
});
const user = { id: "00000000-0000-4000-8000-000000000001", email: "homolog-medico@example.com", created_at: new Date().toISOString() };

beforeEach(() => {
  state.env = {
    SUPABASE_URL: "https://qcvvwbbeuvawgccstyro.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-ficticia",
    STRIPE_SECRET_KEY: "sk_test_ficticia0000",
  };
  Object.assign(state, { subscriptions: [], oneTime: [], isAdmin: false, courtesy: false, trialEndsAt: null });
  (globalThis as { Deno?: unknown }).Deno = { env: { get: (k: string) => state.env[k] } };
});
afterEach(() => { delete (globalThis as { Deno?: unknown }).Deno; vi.resetModules(); });

const resolve = async () => (await import("../../../supabase/functions/_shared/access-control")).resolveUserAccess(user);
const noShortcuts = (a: { status: string; isTrial: boolean }) => {
  expect(a.status).not.toMatch(/admin|courtesy|trial/);
  expect(a.isTrial).toBe(false);
};

describe("assinatura mensal simulada: paid_active libera Assistentes e Consultório", () => {
  it("no Sandbox (chave de teste, homologação), com o produto criado com o ID do plano", async () => {
    state.subscriptions = [sub(LIVE_UNIFIED, "month")];
    const a = await resolve();
    noShortcuts(a);
    expect(a).toMatchObject({ status: "paid_active", canUsePlatform: true, isPaidSubscriber: true, hasAgents: true, hasConsultorio: true, isAnnual: false, pricingCohort: "current_unified" });
  });

  it("produto com outro ID (não criado com o ID do plano) fica pago mas não libera nada", async () => {
    state.subscriptions = [sub("prod_SandboxOutroId001", "month")];
    const a = await resolve();
    expect(a).toMatchObject({ status: "paid_active", hasAgents: false, hasConsultorio: false });
  });
});

describe("anual fica separado do mensal", () => {
  it("assinatura anual marca isAnnual; a mensal não", async () => {
    state.subscriptions = [sub(LIVE_UNIFIED, "year")];
    expect((await resolve()).isAnnual).toBe(true);
    vi.resetModules();
    state.subscriptions = [sub(LIVE_UNIFIED, "month")];
    expect((await resolve()).isAnnual).toBe(false);
  });

  it("compra anual à vista vale sem assinatura e marca isAnnual", async () => {
    state.oneTime = [{ access_end: new Date(Date.now() + 300 * 86400e3).toISOString(), access_period: "annual_12m" }];
    const a = await resolve();
    noShortcuts(a);
    expect(a).toMatchObject({ status: "paid_active", hasAgents: true, hasConsultorio: true, isAnnual: true });
  });

  it("Pix mensal de 30 dias não marca anual", async () => {
    state.oneTime = [{ access_end: new Date(Date.now() + 20 * 86400e3).toISOString(), access_period: "monthly_30d" }];
    expect((await resolve()).isAnnual).toBe(false);
  });
});

describe("sem pagamento não há atalho", () => {
  it("sem assinatura, sem cortesia e sem trial: nenhum acesso", async () => {
    state.subscriptions = [];
    // Conta antiga: fora da janela de trial que conta a partir de created_at.
    const old = { ...user, created_at: "2024-01-01T00:00:00.000Z" };
    const a = await (await import("../../../supabase/functions/_shared/access-control")).resolveUserAccess(old);
    expect(a).toMatchObject({ canUsePlatform: false, hasAgents: false, hasConsultorio: false });
  });
});

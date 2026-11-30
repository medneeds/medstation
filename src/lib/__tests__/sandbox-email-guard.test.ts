/**
 * E-mails transacionais só saem em produção, mesmo que LOVABLE_API_KEY seja
 * gravada por engano na homologação. Executa send-email.ts e send-and-log.ts
 * de verdade com o envio da Lovable simulado. Escrito pelo Claude em 25/11/2026.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const s = vi.hoisted(() => ({
  env: {} as Record<string, string>,
  sends: [] as Array<Record<string, unknown>>,
  logs: [] as Array<Record<string, unknown>>,
}));

vi.mock("npm:react@18.3.1", () => ({ createElement: () => ({}) }));
vi.mock("npm:@react-email/components@0.0.22", () => ({ renderAsync: async () => "<p>ficticio</p>" }));
vi.mock("npm:@lovable.dev/email-js@0.1.0", () => ({
  EmailAPIError: class extends Error { code = ""; },
  sendLovableEmail: async (payload: Record<string, unknown>) => { s.sends.push(payload); },
}));
vi.mock("../../../supabase/functions/_shared/transactional-email-templates/registry.ts", () => ({
  TEMPLATES: {
    "teste-ficticio": { component: () => null, subject: "Assunto fictício" },
    "login-code": { component: () => null, subject: "Código fictício" },
  },
}));
vi.mock("npm:@supabase/supabase-js@2", () => ({
  createClient: () => ({ from: () => ({ insert: async (row: Record<string, unknown>) => { s.logs.push(row); return { error: null }; } }) }),
}));

const SEND = "../../../supabase/functions/_shared/transactional-email-templates/send-email.ts";
const SEND_LOG = "../../../supabase/functions/_shared/transactional-email-templates/send-and-log.ts";

beforeEach(() => {
  s.env = {
    SUPABASE_URL: "https://qcvvwbbeuvawgccstyro.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-ficticia",
    LOVABLE_API_KEY: "chave-ficticia-gravada-por-engano",
  };
  s.sends = [];
  s.logs = [];
  (globalThis as { Deno?: unknown }).Deno = { env: { get: (k: string) => s.env[k] } };
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("rede proibida no teste"); }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete (globalThis as { Deno?: unknown }).Deno;
});

describe("e-mails transacionais por ambiente", () => {
  it("homologação: não envia, mesmo com LOVABLE_API_KEY presente", async () => {
    const { sendTemplateEmail } = await import(SEND);
    expect(await sendTemplateEmail("teste-ficticio", "homolog-medico@example.com")).toEqual({
      sent: false, reason: "outside_production",
    });
    expect(s.sends).toEqual([]);
  });

  it("homologação: o registro marca suprimido, não enviado", async () => {
    const { sendTemplateEmailWithLog } = await import(SEND_LOG);
    await sendTemplateEmailWithLog("teste-ficticio", "homolog-medico@example.com");
    expect(s.sends).toEqual([]);
    expect(s.logs).toEqual([expect.objectContaining({ status: "suppressed", error_message: "Envio desligado fora de produção" })]);
  });

  it("homologação: o código de login segue como antes (com chave envia; sem chave falha)", async () => {
    const { sendTemplateEmail } = await import(SEND);
    expect(await sendTemplateEmail("login-code", "homolog-medico@example.com")).toEqual({ sent: true });
    delete s.env.LOVABLE_API_KEY;
    await expect(sendTemplateEmail("login-code", "homolog-medico@example.com")).rejects.toThrow("LOVABLE_API_KEY is not configured");
    expect(s.sends).toHaveLength(1);
  });

  it("homologação: modelos de compra, bônus e indicação não saem", async () => {
    const { sendTemplateEmail } = await import(SEND);
    const { transactionalEmailEnabled } = await import("../../../supabase/functions/_shared/deploy-environment.ts");
    for (const t of ["purchase-activation", "arsenal-med-bonus", "referral-reward-granted", "payment-failed", "boleto-reminder"]) {
      expect(transactionalEmailEnabled(t, (k) => s.env[k])).toBe(false);
    }
    expect(await sendTemplateEmail("teste-ficticio", "x@example.com")).toMatchObject({ sent: false });
    expect(s.sends).toEqual([]);
  });

  it("produção: envia como sempre", async () => {
    s.env.SUPABASE_URL = "https://rwiovxyftfbkvzbepfqi.supabase.co";
    const { sendTemplateEmail } = await import(SEND);
    expect(await sendTemplateEmail("teste-ficticio", "homolog-medico@example.com")).toEqual({ sent: true });
    expect(s.sends).toHaveLength(1);
  });
});

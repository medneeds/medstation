// Saldo da IA (agendado a cada hora): avisa os administradores por e-mail antes de acabar.
// Uma mensagem por dia no máximo. Chamada só pelo agendador, com a chave de serviço.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { sendTemplateEmailWithLog } from "../_shared/transactional-email-templates/send-and-log.ts";
import { balanceAlert } from "../_shared/ai-balance.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Saldo em dólares; null quando a chave não tem permissão para ver. */
async function openRouterBalance(): Promise<number | null> {
  const key = Deno.env.get("OPENROUTER_API_KEY");
  if (!key) return null;
  try {
    const r = await fetch("https://openrouter.ai/api/v1/credits", { headers: { Authorization: `Bearer ${key}` } });
    if (!r.ok) return null;
    const d = (await r.json())?.data;
    return typeof d?.total_credits === "number" && typeof d?.total_usage === "number" ? d.total_credits - d.total_usage : null;
  } catch { return null; }
}

Deno.serve(async (req) => {
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!service || req.headers.get("Authorization") !== `Bearer ${service}`) return json({ error: "Não autorizado" }, 401);
  const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", service, { auth: { persistSession: false } });
  const since = new Date(Date.now() - 65 * 60_000).toISOString();
  const [balance, { count }] = await Promise.all([
    openRouterBalance(),
    admin.from("ai_usage_logs").select("id", { count: "exact", head: true }).eq("status", "credit_refused").gte("created_at", since),
  ]);
  const alert = balanceAlert(balance, count ?? 0);
  const result = { balance_visible: balance !== null, refused: count ?? 0, alert: alert?.kind ?? null, sent: 0 };
  if (!alert) return json(result);

  const { data: roles } = await admin.from("user_roles").select("user_id").eq("role", "admin");
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  for (const { user_id } of roles ?? []) {
    const { data } = await admin.auth.admin.getUserById(user_id);
    if (!data?.user?.email) continue;
    try {
      const r = await sendTemplateEmailWithLog("ai-balance-alert", data.user.email, { templateData: alert, idempotencyKey: `ai-balance-${day}-${alert.kind}-${user_id}` });
      if (r.sent) result.sent++;
    } catch (e) { console.error("[ai-balance-check] envio falhou:", (e as Error).message); }
  }
  return json(result);
});

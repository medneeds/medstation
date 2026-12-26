// Recuperador de vendas (pg_cron, de hora em hora, minuto 37): renovação que falhou no Stripe.
// Sai sem fazer nada com a flag payment_recovery_auto desligada. Quem recebe o quê: regra pura em
// _shared/payment-recovery.ts. Antes de cada envio confere a assinatura AO VIVO no Stripe e o acesso
// real da conta. Cada etapa é única por fatura, então rodadas sobrepostas não duplicam e-mail.
// Nunca cobra, nunca altera a assinatura e nunca concede acesso. A resposta traz só contagens.
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { resolveUserAccess } from "../_shared/access-control.ts";
import { sendTemplateEmailWithLog } from "../_shared/transactional-email-templates/send-and-log.ts";
import {
  FIRST_NOTICE_STEP,
  firstName,
  insideSendWindow,
  PAYMENT_RECOVERY_FLAG,
  paymentRecoveryStepDue,
  promisedStandbyAt,
  safePayUrl,
  type SentStep,
} from "../_shared/payment-recovery.ts";

const ACCOUNT_URL = "https://medstation-ai.com.br/assinatura";
const REPLY_TO = "contato@medstation-ai.com.br";
const TEMPLATE = {
  check_in: "payment-recovery-check-in",
  warning: "payment-recovery-warning",
  standby: "payment-recovery-standby",
  last_call: "payment-recovery-last-call",
} as const;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Hora cheia do início do stand-by; o texto diz "por volta das". */
function standbyLabel(at: number): string {
  const d = new Date(Math.floor(at / 3_600_000) * 3_600_000);
  const day = d.toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza", day: "2-digit", month: "2-digit" });
  const hour = d.toLocaleTimeString("pt-BR", { timeZone: "America/Fortaleza", hour: "2-digit", hour12: false });
  return `${day}, por volta das ${hour.replace(/\D/g, "")}h`;
}

Deno.serve(async () => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );

  const { data: flag, error: flagError } = await supabase.from("feature_flags")
    .select("enabled_global").eq("key", PAYMENT_RECOVERY_FLAG).maybeSingle();
  if (flagError) return json({ error: "flag_unavailable" }, 500);
  if (!flag?.enabled_global) return json({ skipped: "auto_disabled" });

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  if (!stripeKey) return json({ error: "stripe_not_configured" }, 500);
  const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

  const counts: Record<string, number> = {};
  const count = (key: string) => { counts[key] = (counts[key] ?? 0) + 1; };

  // 1. Resultado: faturas avisadas que foram pagas depois.
  const { data: openRows } = await supabase.from("payment_recovery_emails")
    .select("invoice_id").is("recovered_at", null).neq("step", FIRST_NOTICE_STEP)
    .gte("sent_at", new Date(Date.now() - 45 * 86_400_000).toISOString()).limit(500);
  for (const invoiceId of new Set((openRows ?? []).map((r) => r.invoice_id as string))) {
    try {
      const invoice = await stripe.invoices.retrieve(invoiceId);
      if (invoice.status !== "paid") continue;
      const paidAt = invoice.status_transitions?.paid_at;
      await supabase.from("payment_recovery_emails")
        .update({ recovered_at: new Date(paidAt ? paidAt * 1000 : Date.now()).toISOString() })
        .eq("invoice_id", invoiceId).is("recovered_at", null);
      count("recovered");
    } catch (err) {
      console.error("[payment-recovery] invoice check failed", (err as Error)?.message);
    }
  }

  if (!insideSendWindow(Date.now())) return json({ skipped: "outside_window", counts });

  // 2. Quem está com a renovação em aberto. Quem já pediu cancelamento não é cobrado.
  const { data: subs, error } = await supabase.from("stripe_subscriptions")
    .select("stripe_subscription_id, user_id, past_due_since")
    .eq("status", "past_due").eq("cancel_at_period_end", false)
    .not("past_due_since", "is", null).limit(500);
  if (error) return json({ error: "query_failed" }, 500);

  for (const row of subs ?? []) {
    try {
      const { data: history, error: historyError } = await supabase.from("payment_recovery_emails")
        .select("step, outcome, sent_at").eq("stripe_subscription_id", row.stripe_subscription_id);
      if (historyError) throw new Error(historyError.message);
      const sent: SentStep[] = (history ?? []).map((h) => ({ step: h.step, outcome: h.outcome, sentAt: h.sent_at }));
      const now = Date.now();
      const step = paymentRecoveryStepDue({ pastDueSince: row.past_due_since, sent, now });
      if (!step) { count("waiting"); continue; }

      // Conferência ao vivo: o espelho local pode estar atrasado.
      const sub = await stripe.subscriptions.retrieve(row.stripe_subscription_id, {
        expand: ["customer", "latest_invoice"],
      });
      const invoice = sub.latest_invoice as Stripe.Invoice | null;
      const customer = sub.customer as Stripe.Customer | Stripe.DeletedCustomer;
      if (sub.status !== "past_due" || sub.cancel_at_period_end || !invoice?.id || invoice.status !== "open") {
        count("already_resolved");
        continue;
      }
      if (customer.deleted || !customer.email) { count("no_email"); continue; }

      let name = firstName(customer.name);
      if (row.user_id) {
        const { data: account } = await supabase.auth.admin.getUserById(row.user_id);
        if (account?.user) {
          const access = await resolveUserAccess(account.user);
          // Outro acesso vigente (anual, cortesia, admin) ou Stripe fora do ar: não cobra.
          if (access.status !== "past_due" && access.status !== "standby") { count("has_other_access"); continue; }
        }
        const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", row.user_id).maybeSingle();
        name = firstName(profile?.full_name) ?? name;
      }

      const { data: claimed, error: claimError } = await supabase.from("payment_recovery_emails").insert({
        stripe_subscription_id: sub.id,
        invoice_id: invoice.id,
        user_id: row.user_id,
        step,
        amount_cents: invoice.amount_remaining,
      }).select("id").maybeSingle();
      if (claimError || !claimed) { count(claimError?.code === "23505" ? "already_sent" : "claim_failed"); continue; }

      let result;
      try {
        result = await sendTemplateEmailWithLog(TEMPLATE[step], customer.email, {
          templateData: {
            name,
            amount: brl(invoice.amount_remaining),
            standbyDate: step === "warning" ? standbyLabel(promisedStandbyAt(row.past_due_since, now)) : undefined,
            payUrl: safePayUrl(invoice.hosted_invoice_url, ACCOUNT_URL),
            accountUrl: ACCOUNT_URL,
          },
          idempotencyKey: `payment-recovery-${invoice.id}-${step}`,
          replyTo: REPLY_TO,
        });
      } catch (err) {
        // Não saiu: libera a reserva para a próxima hora.
        await supabase.from("payment_recovery_emails").delete().eq("id", claimed.id);
        throw err;
      }
      // Se esta gravação falhar, a linha fica "sending": não reenvia e não bloqueia ninguém.
      const { error: updateError } = await supabase.from("payment_recovery_emails")
        .update({ outcome: result.sent ? "sent" : "suppressed", sent_at: new Date().toISOString() })
        .eq("id", claimed.id);
      if (updateError) throw new Error(updateError.message);
      count(result.sent ? `sent_${step}` : "suppressed");
    } catch (err) {
      console.error("[payment-recovery] failed", row.stripe_subscription_id, (err as Error)?.message);
      count("failed");
    }
  }

  return json({ checked: subs?.length ?? 0, counts });
});

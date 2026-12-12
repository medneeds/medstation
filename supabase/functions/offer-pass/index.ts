// Público: diz se um link da Black reaberta está valendo e até quando.
// A página /oferta/:token usa o prazo e a hora do servidor para o cronômetro;
// o e-mail sai mascarado. Regras em ../_shared/offer-pass.ts.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { isOfferPassTokenShape, maskOfferEmail, offerPassStatus, type OfferPassRow } from "../_shared/offer-pass.ts";
import { BLACK_REOPEN_PLAN_SLUG, getOneTimePlan } from "../_shared/one-time-purchase.ts";
import { currentPriceCents } from "../_shared/pricing-schedule.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const now = Date.now();
  try {
    const body = await req.json().catch(() => ({}));
    if (!isOfferPassTokenShape(body.token)) return json({ status: "not_found", serverNow: new Date(now).toISOString() });

    const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
      auth: { persistSession: false },
    });
    const { data } = await admin
      .from("offer_passes")
      .select("id, token, email, expires_at, revoked_at, used_at, first_opened_at")
      .eq("token", body.token)
      .maybeSingle();
    if (!data) return json({ status: "not_found", serverNow: new Date(now).toISOString() });

    const status = offerPassStatus(data as OfferPassRow, now);
    if (status === "valid" && !data.first_opened_at) {
      await admin.from("offer_passes").update({ first_opened_at: new Date(now).toISOString() }).eq("id", data.id);
    }
    const plan = getOneTimePlan(BLACK_REOPEN_PLAN_SLUG)!;
    return json({
      status,
      expiresAt: data.expires_at,
      serverNow: new Date(now).toISOString(),
      email: maskOfferEmail(data.email),
      amountCents: plan.amountCents,
      // "De": preço do anual cobrado hoje (nunca um preço futuro).
      regularCents: currentPriceCents(now).yearlyCents,
    });
  } catch (error) {
    console.error("[OFFER-PASS]", error instanceof Error ? error.message : String(error));
    return json({ status: "error", serverNow: new Date(now).toISOString() }, 500);
  }
});

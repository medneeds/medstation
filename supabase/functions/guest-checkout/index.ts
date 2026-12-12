import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import {
  checkoutSubmitMessage,
  buildOneTimeLineItem,
  BLACK_ANNUAL_PLAN_SLUG,
  BLACK_REOPEN_PLAN_SLUG,
  getOneTimePlan,
  isAnnualPlan,
  isAsyncMethodUnavailableError,
  isOfferedOneTimePlan,
  MONTHLY_PIX_PLAN_SLUG,
  oneTimePaymentMethodOptions,
  oneTimePaymentMethodTypes,
  oneTimePriceIdFromEnv,
  resolveOneTimePlan,
} from "../_shared/one-time-purchase.ts";
import { monthlySubscriptionLineItem, pricingCohort } from "../_shared/pricing-schedule.ts";
import { recordPurchaseAttempt } from "../_shared/purchase-attempts.ts";
import { allowsPurchaseWithActiveSubscription } from "../_shared/annual-switch.ts";
import { trackingMetadata, utmMetadata } from "../_shared/meta-capi.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import {
  checkoutExpiresAtForPass,
  isOfferPassTokenShape,
  offerPassRefusal,
  offerPassStatus,
  type OfferPassRow,
} from "../_shared/offer-pass.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[GUEST-CHECKOUT] ${step}${detailsStr}`);
};

const CURRENT_PRICES: Record<string, string> = {
  pro_completo: "price_1U4Zo7ACiwQRloW4cJIn0jYn",
  pro_completo_yearly: "price_1U4ZoTACiwQRloW4f30FmEPb",
  [MONTHLY_PIX_PLAN_SLUG]: "one_time",
  [BLACK_ANNUAL_PLAN_SLUG]: "one_time",
  [BLACK_REOPEN_PLAN_SLUG]: "one_time",
};

function serviceClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );
}

type PassCheck = { ok: true; pass: OfferPassRow & { id: string } } | { ok: false; message: string };

/** Black reaberta: o link precisa existir, estar no prazo; o e-mail vem do próprio link. */
async function checkOfferPass(token: unknown): Promise<PassCheck> {
  if (!isOfferPassTokenShape(token)) return { ok: false, message: offerPassRefusal("not_found") };
  const { data } = await serviceClient()
    .from("offer_passes")
    .select("id, token, email, expires_at, revoked_at, used_at")
    .eq("token", token)
    .maybeSingle();
  if (!data) return { ok: false, message: offerPassRefusal("not_found") };
  const status = offerPassStatus(data as OfferPassRow);
  if (status !== "valid") return { ok: false, message: offerPassRefusal(status) };
  return { ok: true, pass: data as OfferPassRow & { id: string } };
}


serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    logStep("Function started");

    const body = await req.json().catch(() => ({}));
    let email: string | undefined = body.email?.trim().toLowerCase();
    const billingPeriod = body.billingPeriod || "monthly";
    let couponCode: string | undefined = body.couponCode?.trim();
    const requestedPlan: string | undefined = body.plan;
    const plan = requestedPlan || (billingPeriod === "yearly" ? "pro_completo_yearly" : "pro_completo");

    if (!CURRENT_PRICES[plan]) {
      return new Response(
        JSON.stringify({
          error: "Este plano legado não está mais disponível para novas contratações. Escolha o plano único MedStation Completo.",
          code: "LEGACY_PLAN_RETIRED",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Black reaberta: só com link individual válido; o e-mail é sempre o do link.
    let offerPass: (OfferPassRow & { id: string }) | null = null;
    if (plan === BLACK_REOPEN_PLAN_SLUG) {
      const check = await checkOfferPass(body.offerPass);
      if (!check.ok) {
        return new Response(
          JSON.stringify({ error: check.message, code: "OFFER_PASS_INVALID" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      offerPass = check.pass;
      email = check.pass.email;
    }
    const planOptions = { offerPassValid: offerPass !== null };

    // Black MedStation: só dentro da janela de novembro (horário de Brasília).
    if (plan === BLACK_ANNUAL_PLAN_SLUG && !isOfferedOneTimePlan(plan)) {
      return new Response(
        JSON.stringify({
          error: "A oferta Black MedStation vale só de 1 a 30 de novembro. Confira os planos na página inicial.",
          code: "OFFER_NOT_ACTIVE",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Pix retirado das opções: o plano Pix mensal não é mais vendido.
    if (getOneTimePlan(plan) && resolveOneTimePlan(plan, Date.now(), planOptions)?.offered !== true) {
      return new Response(
        JSON.stringify({
          error: "O pagamento via Pix não está mais disponível. Assine no cartão ou escolha o plano anual no cartão ou boleto.",
          code: "PAYMENT_OPTION_RETIRED",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (!email) throw new Error("Email é obrigatório");

    logStep("Checkout requested", { plan, coupon: Boolean(couponCode) });

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const customers = await stripe.customers.list({ email, limit: 10 });
    let reusableCustomerId: string | undefined;
    // Anual à vista (comum ou Black) pode ser comprado por quem já tem o mensal:
    // o webhook encerra o mensal no fim do período pago, sem cobrança dupla.
    const allowWithActiveSub = allowsPurchaseWithActiveSubscription(resolveOneTimePlan(plan, Date.now(), planOptions)?.accessPeriod);
    let replacesSubscription: string | undefined;

    for (const customer of customers.data) {
      reusableCustomerId ??= customer.id;
      const existingSubs = await stripe.subscriptions.list({
        customer: customer.id,
        status: "all",
        limit: 20,
      });
      const existingActive = existingSubs.data.find((subscription: { status: string }) =>
        ["active", "trialing", "past_due"].includes(subscription.status),
      );
      if (existingActive && allowWithActiveSub) {
        replacesSubscription ??= existingActive.id;
        continue;
      }
      if (existingActive) {
        return new Response(
          JSON.stringify({
            error: "Já existe uma assinatura para este e-mail. Entre na sua conta para continuar.",
            code: "EXISTING_SUBSCRIPTION",
          }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    const origin = req.headers.get("origin") || "https://medstation-ai.com.br";
    // Compra iniciada na página da Black (planos alternativos): volta para lá se desistir.
    const fromBlackPage = body.entry === "black_page";
    const annual = isAnnualPlan(plan);
    const oneTimePlan = resolveOneTimePlan(plan, Date.now(), planOptions);
    // Oferta fechada não acumula cupom nem desconto de indicação.
    if (oneTimePlan?.offer) couponCode = undefined;

    const baseMetadata: Record<string, string> = {
      plan,
      billing_period: billingPeriod,
      pricing_cohort: oneTimePlan?.offer ?? pricingCohort(),
      acquisition: "guest_checkout",
      ...(fromBlackPage ? { entry: "black_page" } : {}),
      // Aceite de marketing do navegador: libera o envio da compra pela API de Conversões.
      ...utmMetadata(body.utm),
      ...trackingMetadata(body.tracking, {
        ip: req.headers.get("x-forwarded-for"),
        userAgent: req.headers.get("user-agent"),
      }),
    };

    const oneTimeMetadata: Record<string, string> = oneTimePlan
      ? {
        ...baseMetadata,
        purpose: oneTimePlan.purpose,
        payment_category: oneTimePlan.category,
        access_period: oneTimePlan.accessPeriod,
        access_days: String(oneTimePlan.accessDays),
        ...(oneTimePlan.offer ? { offer: oneTimePlan.offer } : {}),
        ...(offerPass ? { offer_pass_id: offerPass.id } : {}),
        ...(replacesSubscription ? { replaces_subscription: replacesSubscription } : {}),
      }
      : baseMetadata;

    const sessionConfig: Stripe.Checkout.SessionCreateParams = oneTimePlan
      ? {
        customer: reusableCustomerId,
        customer_email: reusableCustomerId ? undefined : email,
        line_items: [buildOneTimeLineItem(oneTimePlan, oneTimePriceIdFromEnv(oneTimePlan, (k) => Deno.env.get(k)))] as
          Stripe.Checkout.SessionCreateParams.LineItem[],
        mode: "payment",
        currency: oneTimePlan.currency,
        payment_method_types: oneTimePaymentMethodTypes(oneTimePlan, true) as
          Stripe.Checkout.SessionCreateParams.PaymentMethodType[],
        payment_method_options: oneTimePaymentMethodOptions(oneTimePaymentMethodTypes(oneTimePlan, true)) as
          Stripe.Checkout.SessionCreateParams.PaymentMethodOptions | undefined,
        success_url: `${origin}/obrigado?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: oneTimePlan.offer || fromBlackPage ? `${origin}/black?canceled=true` : `${origin}/?canceled=true`,
        billing_address_collection: "auto",
        // Benefícios e garantia na própria página de pagamento do Stripe.
        custom_text: { submit: { message: checkoutSubmitMessage(oneTimePlan) } },
        metadata: oneTimeMetadata,
        payment_intent_data: { metadata: oneTimeMetadata },
        // Quem desiste ganha um link para retomar o mesmo pagamento (painel Black).
        // Na Black reaberta a sessão acompanha o prazo do link e não tem
        // recuperação: o link de retomada do Stripe furaria o prazo.
        ...(offerPass
          ? { expires_at: checkoutExpiresAtForPass(offerPass.expires_at) }
          : { expires_at: Math.floor(Date.now() / 1000) + 3 * 3600, after_expiration: { recovery: { enabled: true } } }),
      }
      : {
        customer: reusableCustomerId,
        customer_email: reusableCustomerId ? undefined : email,
        line_items: [monthlySubscriptionLineItem(CURRENT_PRICES[plan])] as
          Stripe.Checkout.SessionCreateParams.LineItem[],
        mode: "subscription",
        success_url: `${origin}/obrigado?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: fromBlackPage ? `${origin}/black?canceled=true` : `${origin}/?canceled=true`,
        payment_method_collection: "always",
        phone_number_collection: { enabled: false },
        billing_address_collection: "auto",
        // Benefícios e garantia na própria página de pagamento do Stripe.
        custom_text: { submit: { message: checkoutSubmitMessage(oneTimePlan) } },
        allow_promotion_codes: !couponCode,
        metadata: baseMetadata,
        subscription_data: { metadata: baseMetadata },
      };

    if (couponCode) sessionConfig.discounts = [{ coupon: couponCode }];

    let session: Stripe.Checkout.Session;
    try {
      session = await stripe.checkout.sessions.create(sessionConfig).catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        if (!sessionConfig.after_expiration || !/after_expiration|recovery|expires_at/i.test(message)) throw error;
        // Recuperação é bônus: nunca impede a venda.
        logStep("RECOVERY_UNAVAILABLE", { message });
        delete sessionConfig.after_expiration;
        delete sessionConfig.expires_at;
        return stripe.checkout.sessions.create(sessionConfig);
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (oneTimePlan && isAsyncMethodUnavailableError(message)) {
        if (!oneTimePlan.allowCardFallback) {
          logStep("PIX_UNAVAILABLE_NO_FALLBACK", { plan });
          return new Response(
            JSON.stringify({
              error: "O pagamento via Pix ainda não está disponível. Use a assinatura mensal no cartão.",
              code: "PIX_UNAVAILABLE",
            }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }
        logStep("ASYNC_METHOD_UNAVAILABLE_FALLBACK_CARD", { plan, message });
        sessionConfig.payment_method_types = oneTimePaymentMethodTypes(oneTimePlan, false) as
          Stripe.Checkout.SessionCreateParams.PaymentMethodType[];
        delete sessionConfig.payment_method_options;
        session = await stripe.checkout.sessions.create(sessionConfig);
      } else {
        throw error;
      }
    }
    logStep("Checkout session created", { sessionId: session.id, plan, mode: sessionConfig.mode, annual });

    if (oneTimePlan) {
      await recordPurchaseAttempt({
        checkoutSessionId: session.id,
        plan: oneTimePlan,
        paymentMethodTypes: (sessionConfig.payment_method_types as string[]) ?? [],
        email,
        stripeCustomerId: reusableCustomerId ?? null,
        metadata: oneTimeMetadata,
      });
    }

    if (offerPass) {
      // Registro para o painel: última sessão aberta por este link.
      await serviceClient().from("offer_passes")
        .update({ checkout_session_id: session.id, last_checkout_at: new Date().toISOString() })
        .eq("id", offerPass.id)
        .then(({ error }) => { if (error) logStep("OFFER_PASS_UPDATE_FAILED", { message: error.message }); });
    }



    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});

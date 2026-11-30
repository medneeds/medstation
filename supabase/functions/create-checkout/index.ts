import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { referralCouponFor, resolveReturnOrigin, resolveStripeEnvironment, type StripeCatalog } from "../_shared/deploy-environment.ts";
import {
  checkoutSubmitMessage,
  buildOneTimeLineItem,
  BLACK_ANNUAL_PLAN_SLUG,
  getOneTimePlan,
  isAnnualPlan,
  isAsyncMethodUnavailableError,
  isOfferedOneTimePlan,
  MONTHLY_PIX_PLAN_SLUG,
  oneTimePaymentMethodOptions,
  oneTimePaymentMethodTypes,
  oneTimePriceIdFromEnv,
  resolveOneTimePlan,
  withCatalogProduct,
} from "../_shared/one-time-purchase.ts";
import { monthlySubscriptionLineItem, pricingCohort } from "../_shared/pricing-schedule.ts";
import { recordPurchaseAttempt } from "../_shared/purchase-attempts.ts";
import { allowsPurchaseWithActiveSubscription } from "../_shared/annual-switch.ts";
import { trackingMetadata, utmMetadata } from "../_shared/meta-capi.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[CREATE-CHECKOUT] ${step}${detailsStr}`);
};

// Os IDs de preço vêm do ambiente (deploy-environment.ts): em produção são os
// de sempre; fora dela, os do Stripe de teste configurados por variável.
function currentPrices(catalog: StripeCatalog): Record<string, string> {
  return {
    pro_completo: catalog.monthlyPriceId,
    pro_completo_yearly: catalog.yearlyPriceId,
    [MONTHLY_PIX_PLAN_SLUG]: "one_time",
    [BLACK_ANNUAL_PLAN_SLUG]: "one_time",
  };
}



serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
  );

  try {
    logStep("Function started");

    // Antes de qualquer chamada ao Stripe: fora de produção só com chave de
    // teste e catálogo de teste configurados. Em produção isto nunca recusa.
    const stripeEnv = resolveStripeEnvironment((key) => Deno.env.get(key));
    if (!stripeEnv.ok) {
      console.error("[CREATE-CHECKOUT] stripe environment not configured", { reason: stripeEnv.reason, missing: stripeEnv.missing });
      return new Response(
        JSON.stringify({ error: "Checkout indisponível neste ambiente.", code: "ENVIRONMENT_NOT_CONFIGURED" }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const CURRENT_PRICES = currentPrices(stripeEnv.catalog);


    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("User not authenticated");
    const token = authHeader.replace("Bearer ", "");
    const { data, error: userError } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (userError || !user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { authenticated: true });

    const body = await req.json().catch(() => ({}));
    let couponCode = body.couponCode?.trim();
    const billingPeriod = body.billingPeriod || "monthly";

    if (!couponCode) {
      try {
        const { data: settings } = await supabaseClient
          .from("referral_settings")
          .select("active, referred_stripe_coupon")
          .eq("id", 1)
          .maybeSingle();
        const programActive = settings?.active !== false;
        // Fora de produção o cupom do banco é ignorado: só o do Sandbox (STRIPE_REFERRAL_COUPON).
        const referralCoupon = referralCouponFor(settings?.referred_stripe_coupon, stripeEnv.catalog, (key) => Deno.env.get(key));

        if (programActive) {
          const { data: pendingRef } = await supabaseClient
            .from("referrals")
            .select("id")
            .eq("referred_user_id", user.id)
            .eq("status", "pending")
            .maybeSingle();
          if (pendingRef && referralCoupon) {
            couponCode = referralCoupon;
            logStep("Referral discount selected", { referral: true });
          }
        }
      } catch (error) {
        console.error("[CREATE-CHECKOUT] referral lookup failed", {
          message: error instanceof Error ? error.message : "unknown",
        });
      }
    }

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
    if (getOneTimePlan(plan) && !isOfferedOneTimePlan(plan)) {
      return new Response(
        JSON.stringify({
          error: "O pagamento via Pix não está mais disponível. Assine no cartão ou escolha o plano anual no cartão ou boleto.",
          code: "PAYMENT_OPTION_RETIRED",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Plano avulso sem produto neste ambiente (Black sem STRIPE_BLACK_PRODUCT_ID): recusa antes do Stripe.
    const basePlan = getOneTimePlan(plan);
    if (basePlan && !withCatalogProduct(basePlan, stripeEnv.catalog)) {
      return new Response(
        JSON.stringify({ error: "Checkout indisponível neste ambiente.", code: "ENVIRONMENT_NOT_CONFIGURED" }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    logStep("Unified plan resolved", { plan, coupon: Boolean(couponCode) });

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const customers = await stripe.customers.list({ email: user.email, limit: 10 });
    let reusableCustomerId: string | undefined;
    // Anual à vista (comum ou Black) pode ser comprado por quem já tem o mensal:
    // o webhook encerra o mensal no fim do período pago, sem cobrança dupla.
    const allowWithActiveSub = allowsPurchaseWithActiveSubscription(resolveOneTimePlan(plan)?.accessPeriod);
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
            error: "Sua conta já possui uma assinatura ativa.",
            code: "EXISTING_SUBSCRIPTION",
          }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // Produção: exige o cabeçalho Origin, como sempre. Fora dela: nunca o site de produção.
    const origin = resolveReturnOrigin(req.headers.get("origin"), (key) => Deno.env.get(key), { fallbackToSite: false });
    if (!origin) throw new Error("Request origin is required");
    // Compra iniciada na página da Black (planos alternativos): volta para lá se desistir.
    const fromBlackPage = body.entry === "black_page";

    const annual = isAnnualPlan(plan);
    const resolvedPlan = resolveOneTimePlan(plan);
    // Produto do catálogo deste ambiente (Sandbox fora de produção; o de sempre em produção).
    const oneTimePlan = resolvedPlan ? withCatalogProduct(resolvedPlan, stripeEnv.catalog) : null;
    if (resolvedPlan && !oneTimePlan) {
      console.error("[CREATE-CHECKOUT] product not configured", { plan });
      return new Response(
        JSON.stringify({ error: "Checkout indisponível neste ambiente.", code: "ENVIRONMENT_NOT_CONFIGURED" }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    // Oferta fechada não acumula cupom nem desconto de indicação.
    if (oneTimePlan?.offer) couponCode = undefined;

    const baseMetadata: Record<string, string> = {
      user_id: user.id,
      plan,
      pricing_cohort: oneTimePlan?.offer ?? pricingCohort(),
      acquisition: "authenticated_checkout",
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
        ...(replacesSubscription ? { replaces_subscription: replacesSubscription } : {}),
      }
      : baseMetadata;

    const sessionConfig: Stripe.Checkout.SessionCreateParams = oneTimePlan
      ? {
        customer: reusableCustomerId,
        customer_email: reusableCustomerId ? undefined : user.email,
        line_items: [buildOneTimeLineItem(oneTimePlan, oneTimePriceIdFromEnv(oneTimePlan, (k) => Deno.env.get(k)))] as
          Stripe.Checkout.SessionCreateParams.LineItem[],
        mode: "payment",
        currency: oneTimePlan.currency,
        payment_method_types: oneTimePaymentMethodTypes(oneTimePlan, true) as
          Stripe.Checkout.SessionCreateParams.PaymentMethodType[],
        payment_method_options: oneTimePaymentMethodOptions(oneTimePaymentMethodTypes(oneTimePlan, true)) as
          Stripe.Checkout.SessionCreateParams.PaymentMethodOptions | undefined,
        success_url: `${origin}/obrigado?success=true&plan=${plan}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: oneTimePlan.offer || fromBlackPage ? `${origin}/black?canceled=true` : `${origin}/pricing?canceled=true`,
        billing_address_collection: "auto",
        // Benefícios e garantia na própria página de pagamento do Stripe.
        custom_text: { submit: { message: checkoutSubmitMessage(oneTimePlan) } },
        metadata: oneTimeMetadata,
        payment_intent_data: { metadata: oneTimeMetadata },
        // Quem desiste ganha um link para retomar o mesmo pagamento (painel Black).
        expires_at: Math.floor(Date.now() / 1000) + 3 * 3600,
        after_expiration: { recovery: { enabled: true } },
      }
      : {
        customer: reusableCustomerId,
        customer_email: reusableCustomerId ? undefined : user.email,
        line_items: [monthlySubscriptionLineItem(CURRENT_PRICES[plan], Date.now(), stripeEnv.catalog.unifiedProductId)] as
          Stripe.Checkout.SessionCreateParams.LineItem[],
        mode: "subscription",
        success_url: `${origin}/obrigado?success=true&plan=${plan}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: fromBlackPage ? `${origin}/black?canceled=true` : `${origin}/pricing?canceled=true`,
        payment_method_collection: "always",
        phone_number_collection: { enabled: false },
        billing_address_collection: "auto",
        // Benefícios e garantia na própria página de pagamento do Stripe.
        custom_text: { submit: { message: checkoutSubmitMessage(oneTimePlan) } },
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
          // Pix mensal é Pix-first: não vira cartão silenciosamente.
          logStep("PIX_UNAVAILABLE_NO_FALLBACK", { plan });
          return new Response(
            JSON.stringify({
              error: "O pagamento via Pix ainda não está disponível nesta conta. Use a assinatura mensal no cartão.",
              code: "PIX_UNAVAILABLE",
            }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }
        // Boleto/Pix ainda não ativado na conta Stripe: no anual seguimos só com cartão.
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
        userId: user.id,
        email: user.email,
        stripeCustomerId: reusableCustomerId ?? null,
        metadata: oneTimeMetadata,
      });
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

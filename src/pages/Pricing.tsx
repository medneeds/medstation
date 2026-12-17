import { Seo } from "@/components/Seo";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { ArrowRight, Check, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { hasPlan } from "@/lib/subscriptionStatus";
import { GlassBackdrop } from "@/components/glass/GlassBackdrop";
import { NextPlans } from "@/components/landing/SalesSections";
import { LogoMark } from "@/components/LogoMark";
import { Wordmark } from "@/components/Wordmark";
import { GuestEmailDialog } from "@/components/GuestEmailDialog";
import { DISPLAY_PRICING, brl, type PlanSlug } from "@/lib/subscription-tiers";
import { trackCtaClick, trackCheckoutStarted } from "@/lib/analytics";
import { describeCheckoutError } from "@/lib/checkoutErrors";
import { AnnualBonusCard } from "@/components/AnnualBonusCard";
import { BOARDING } from "@/lib/boarding";
import { ANNUAL_BONUS } from "@/lib/annualBonus";
import { SiteFooter } from "@/components/SiteFooter";
import { checkoutTracking } from "@/lib/conversion";


const included = [
  "Examinus — exames e laudos resumidos",
  "Clínicus — anamnese e evolução estruturadas",
  "Prescriptus — conduta e prescrição com alertas",
  "Gasometrus — gasometria interpretada",
  "Protocolus — protocolos direto ao ponto",
  "Orientus — orientação de alta ao paciente",
  "Atestus — atestados prontos",
  "Mediscuss — discussão de caso complexo",
  "Legalis — orientação jurídica e ética",
  "Codexus — CID e codificação",
  "Numerus — escores e cálculos de beira de leito",
  "Scorius — estratificação de risco",
  "Modo Escuta — ouve o atendimento e devolve a anamnese pronta",
  "Modo Rotineiro — mapa de leitos, evolução diária e Round",
  "Modo Operador — converte documentos e organiza exames",
];

export default function Pricing() {
  const [loadingPlan, setLoadingPlan] = useState<PlanSlug | null>(null);
  const [showCoupon, setShowCoupon] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "yearly">("monthly");
  const [pendingPlan, setPendingPlan] = useState<PlanSlug | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { subscribed, isTrial, isLifetime, accessStatus, subscriptionEnd, loading: subLoading } = useSubscription();

  const isYearly = billingPeriod === "yearly";
  const plan: PlanSlug = isYearly ? "pro_completo_yearly" : "pro_completo";
  const price = isYearly ? DISPLAY_PRICING.bundle.yearly : DISPLAY_PRICING.bundle.monthly;

  const handleApplyCoupon = () => {
    const trimmedCode = couponCode.trim();
    if (!trimmedCode) {
      toast({ title: "Código inválido", description: "Digite um código de cupom válido.", variant: "destructive" });
      return;
    }
    setCouponApplied(true);
    toast({ title: "Cupom aplicado!", description: `Código ${trimmedCode} será aplicado no checkout.` });
  };

  const runGuestCheckout = async (p: PlanSlug, email: string) => {
    setLoadingPlan(p);
    trackCheckoutStarted({
      origin: "pricing_page",
      plan: p,
      billing_period: billingPeriod,
      auth_state: "guest",
      coupon: couponApplied ? couponCode.trim() : null,
    });
    try {
      const { data, error } = await supabase.functions.invoke("guest-checkout", {
        body: { tracking: checkoutTracking(), email, plan: p, couponCode: couponApplied ? couponCode.trim() : undefined },
      });
      if (error) throw error;
      if (data?.url) window.location.href = data.url;
    } catch (error: any) {
      console.error("Checkout error:", error);
      toast({ title: "Erro no checkout", description: await describeCheckoutError(error), variant: "destructive" });
      setLoadingPlan(null);
    }

  };

  const startCheckout = async (p: PlanSlug) => {
    setLoadingPlan(p);
    trackCtaClick({
      cta: `pricing_${p}`,
      section: "pricing_page",
      plan: p,
      billing_period: billingPeriod,
      destination: "checkout",
    });
    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (session) {
        trackCheckoutStarted({
          origin: "pricing_page",
          plan: p,
          billing_period: billingPeriod,
          auth_state: "authenticated",
          coupon: couponApplied ? couponCode.trim() : null,
        });
        const { data, error } = await supabase.functions.invoke("create-checkout", {
          body: { tracking: checkoutTracking(), plan: p, couponCode: couponApplied ? couponCode.trim() : undefined },
        });
        if (error) throw error;
        if (data?.url) window.location.href = data.url;
        return;
      }

      setPendingPlan(p);
      setDialogOpen(true);
      setLoadingPlan(null);
    } catch (error: any) {
      console.error("Checkout error:", error);
      toast({ title: "Erro no checkout", description: await describeCheckoutError(error), variant: "destructive" });
      setLoadingPlan(null);
    }

  };

  const loading = loadingPlan !== null;
  const trialEnd = isTrial && subscriptionEnd ? new Date(subscriptionEnd).toLocaleDateString("pt-BR") : null;

  // Quem já tem plano nunca vê a venda: vai para a própria assinatura.
  if (!subLoading && hasPlan({ accessStatus, isLifetime, isTrial })) return <Navigate to="/assinatura" replace />;

  return (
    <div className="glass-scope boarding relative min-h-dvh overflow-x-clip">
      <Seo path="/pricing" title="Planos da MedStation" description={`Boarding por ${brl(DISPLAY_PRICING.bundle.monthly.now)} por mês: assistentes, modos de trabalho, Studio e 10 horas de voz. Teste 7 dias grátis, sem cartão.`} />
      <GlassBackdrop />
      <div className="relative z-10">
        <header className="boarding-in flex h-20 items-center justify-between gap-3">
          <Link to="/" aria-label="MedStation, página inicial" className="flex min-h-11 items-center gap-2.5"><LogoMark className="h-9 w-9" /><Wordmark className="h-[1.35rem]" /></Link>
          <Link to={isTrial ? "/dashboard" : "/auth"} className="glass flex h-11 items-center rounded-full px-5 font-semibold">{isTrial ? "Voltar ao app" : "Entrar"}</Link>
        </header>
        <main>
          <section className="boarding-in grid items-start gap-8 pb-8 pt-4 md:pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-0">
            <div>
              <h1 className="text-[2.65rem] leading-[1.02] sm:text-6xl xl:text-7xl">Escolha e embarque</h1>
              <p className="glass-muted mt-5 max-w-[34rem] text-lg leading-relaxed md:text-xl">O Boarding libera a MedStation para o seu dia: documentação, decisão e rotina em uma assinatura.</p>
              {trialEnd && <p className="glass mt-6 max-w-[34rem] rounded-[1.5rem] px-5 py-4 leading-relaxed">Seu teste vai até <strong className="font-semibold">{trialEnd}</strong>. Assine para continuar com tudo liberado depois dessa data.</p>}
            </div>

            <div className="pass pass-v lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <div className="pass-body">
                <p className="text-3xl font-bold tracking-tight">Boarding</p>
                <div role="group" aria-label="Forma de pagamento" className="glass-in mt-4 grid grid-cols-2 gap-1 rounded-full p-1">
                  {(["monthly", "yearly"] as const).map((c) => (
                    <button key={c} type="button" aria-pressed={billingPeriod === c} onClick={() => setBillingPeriod(c)} className={`h-11 rounded-full font-semibold ${billingPeriod === c ? "glass-cta" : ""}`}>{c === "monthly" ? "Mensal" : "Anual"}</button>
                  ))}
                </div>
                <p className="mt-6"><span className="text-5xl font-bold tracking-tight">{brl(price.now)}</span> <span className="glass-muted text-lg">{isYearly ? "por ano" : "por mês"}</span></p>
                <p className="glass-muted mt-2 leading-relaxed">{isYearly ? `${brl(price.now / 12)} por mês, com 2 meses grátis. Pagamento único no cartão de crédito.` : "Renova todo mês. Cancele quando quiser."}</p>
                <p className="mt-3 leading-relaxed">Inclui {BOARDING.voiceHours} horas de voz por mês, somando Modo Escuta e Round. O Round usa até {BOARDING.roundMonthlyMinutes / 60} delas.</p>
                {isYearly ? <AnnualBonusCard className="mt-4" /> : <p className="mt-4 leading-relaxed">No anual você também leva o {ANNUAL_BONUS.name}, vendido por {ANNUAL_BONUS.valueLabel}.</p>}
              </div>
              <div className="pass-stub">
                <button type="button" onClick={() => startCheckout(plan)} disabled={loading || (subscribed && !isTrial && !subLoading)} className="glass-cta flex h-14 w-full items-center justify-center gap-2 rounded-full text-lg font-semibold disabled:opacity-60">
                  {subscribed && !isTrial ? "Plano ativo" : loading ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Abrindo o pagamento</> : <>Assinar agora <ArrowRight className="h-5 w-5" aria-hidden="true" /></>}
                </button>
                <p className="flex items-center justify-center gap-2 font-medium"><ShieldCheck className="h-5 w-5" aria-hidden="true" /> 7 dias para pedir o dinheiro de volta</p>
                {!showCoupon ? (
                  <button type="button" onClick={() => setShowCoupon(true)} className="mx-auto min-h-11 font-medium underline underline-offset-4">Tem um cupom?</button>
                ) : (
                  <div className="glass-work flex gap-2">
                    <Input type="text" placeholder="Cupom" aria-label="Código do cupom" value={couponCode} onChange={(e) => { setCouponCode(e.target.value); setCouponApplied(false); }} className="h-12 rounded-full px-5 text-base" disabled={couponApplied} />
                    <button type="button" onClick={handleApplyCoupon} disabled={!couponCode.trim() || couponApplied} className="glass-in h-12 shrink-0 rounded-full px-5 font-semibold disabled:opacity-60">{couponApplied ? "Aplicado" : "Aplicar"}</button>
                  </div>
                )}
              </div>
            </div>
              <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:col-start-1 lg:row-start-2 lg:mt-8">
                {included.map((item) => {
                  const [name, text] = item.split(" — ");
                  return <li key={item} className="flex items-start gap-2.5 leading-snug"><Check className="mt-0.5 h-[18px] w-[18px] shrink-0" aria-hidden="true" /><span><strong className="font-semibold">{name}</strong><span className="glass-muted block">{text}</span></span></li>;
                })}
              </ul>
          </section>

          <section className="boarding-in pb-12 md:pb-20" aria-label="Próximos planos"><NextPlans /></section>

          {!isTrial && (
            <section className="boarding-in pb-16 text-center md:pb-24">
              <h2 className="text-3xl md:text-4xl">Prefere conhecer antes?</h2>
              <p className="glass-muted mt-3 text-lg">São 7 dias com assistentes, modos e Studio, sem cartão.</p>
              <button type="button" onClick={() => navigate("/auth?aba=teste")} className="glass mt-6 h-12 rounded-full px-7 font-semibold">Testar 7 dias grátis</button>
            </section>
          )}
        </main>
        <SiteFooter className="text-sm" />
      </div>

      <GuestEmailDialog
        open={dialogOpen}
        onOpenChange={(o) => { setDialogOpen(o); if (!o) setPendingPlan(null); }}
        planLabel="MedStation Boarding"
        priceLabel={`${brl(price.now)}${isYearly ? "/ano · pagamento único no cartão" : "/mês"}`}
        loading={loadingPlan !== null}
        onConfirm={(email) => { if (pendingPlan) runGuestCheckout(pendingPlan, email); }}
      />
    </div>
  );
}

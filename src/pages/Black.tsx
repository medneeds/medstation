import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, CalendarCheck, Check, ChevronDown, Loader2, Lock, ShieldCheck } from "lucide-react";
import { GlassBackdrop } from "@/components/glass/GlassBackdrop";
import { DoctorsSection } from "@/components/landing/DoctorsSection";
import { AssistantsSection, LineSection } from "@/components/landing/SalesSections";
import { TimeQuiz } from "@/components/landing/TimeQuiz";
import { VslVideo } from "@/components/landing/VslVideo";
import { WhatsAppFloatingButton, WhatsAppInlineButton } from "@/components/landing/WhatsAppContact";
import { FormLegalNotice } from "@/components/legal/FormLegalNotice";
import { LogoMark } from "@/components/LogoMark";
import { Robot } from "@/components/Robot";
import { Seo } from "@/components/Seo";
import { SiteFooter } from "@/components/SiteFooter";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Wordmark } from "@/components/Wordmark";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { campaignUtm, trackCheckoutStarted, trackCtaClick } from "@/lib/analytics";
import { ANNUAL_BONUS } from "@/lib/annualBonus";
import { friendlyCheckoutError, readRememberedEmail, rememberCheckoutEmail, suggestEmailFix } from "@/lib/blackCheckout";
import { saveBlackLead } from "@/lib/blackLead";
import { BLACK_PAGE_PLANS, type BlackPagePlanKey } from "@/lib/blackPagePlans";
import { boardingPrice } from "@/lib/boarding";
import { hasMarketingConsent } from "@/lib/consent";
import { checkoutTracking } from "@/lib/conversion";
import { BLACK_OFFER, PRICE_TABLE, blackStatus, timeLeft, type BlackStatus } from "@/lib/pricingSchedule";
import { brl } from "@/lib/subscription-tiers";
import { cn } from "@/lib/utils";

const PRICE = BLACK_OFFER.amountCents / 100;
// "De/por" e "% off" usam o preço anual efetivamente praticado durante a oferta
// (novembro = preço de lançamento). Usar como referência um preço que ainda não
// foi cobrado (o de dezembro) é propaganda enganosa (CDC art. 37 / Procon).
// Desde 03/11 a Black inclui o Arsenal Med, então o "de" (anual + Arsenal Med,
// R$ 499,90, que segue à venda no card e para quem está logado) e o "por" são o mesmo produto.
const CURRENT_YEARLY = PRICE_TABLE.launch.yearlyCents / 100;
/** Preço anual a partir de 1º/12 — só aparece rotulado como preço futuro. */
const DECEMBER_YEARLY = BLACK_OFFER.anchorCents / 100;
const MONTHLY_FULL = PRICE_TABLE.full.monthlyCents / 100;
const SAVINGS = DECEMBER_YEARLY - PRICE;
const SAVINGS_NOW = CURRENT_YEARLY - PRICE;

/**
 * Âncora do plantão (decisão do Artur, 03/11): o médico mede dinheiro em
 * plantões. É comparação de valor com referência de mercado, não "de/por";
 * a base fica sempre no rodapé (SHIFT_NOTE). Se o preço da Black passar da
 * referência, a frase deixa de ser verdade — por isso a checagem abaixo.
 */
const SHIFT_6H_REF = 500;
const SHIFT_ANCHOR_OK = PRICE < SHIFT_6H_REF;
const SHIFT_ANCHOR = "menos que um plantão de 6 horas";
const SHIFT_NOTE = `* Referência de mercado: plantões de 6 horas costumam pagar a partir de ${brl(SHIFT_6H_REF)}. O valor varia por cidade e serviço.`;

const CTA_LABEL = `Garantir meus 12 meses por ${brl(PRICE)}`;
const included = [
  "Os 12 assistentes clínicos e os 3 modos, todos liberados",
  "Modo Escuta: a consulta vira anamnese enquanto você atende",
  "Modo Rotineiro e Modo Operador para as tarefas repetitivas do plantão",
  "Cofre Inteligente para guardar notas, casos e arquivos importantes",
  "Todas as novidades lançadas durante os seus 12 meses",
  `E-book ${ANNUAL_BONUS.name}: ${ANNUAL_BONUS.tagline.toLowerCase()}, com acesso durante os seus 12 meses`,
];

const faq = [
  {
    q: "Como recebo o acesso depois de pagar?",
    a: `Assim que o pagamento é confirmado, enviamos um e-mail para o endereço que você informou com o link para entrar. Se você já tem conta, os 12 meses entram nela automaticamente. As instruções do ${ANNUAL_BONUS.name} chegam por e-mail depois da confirmação, e o acesso fica no painel do Arsenal Med, com o mesmo e-mail da compra.`,
  },
  {
    q: `O ${ANNUAL_BONUS.name} vem mesmo incluso?`,
    a: `Vem, sem custo extra. A Black inclui acesso ao e-book ${ANNUAL_BONUS.name} (${ANNUAL_BONUS.tagline.toLowerCase()}) durante os seus 12 meses de MedStation.`,
  },
  {
    q: "E se eu preferir pagar por mês?",
    a: `Também dá. Logo abaixo do botão da Black está o plano mensal de ${brl(PRICE_TABLE.launch.monthlyCents / 100)} por mês no cartão, que você cancela quando quiser. O mensal não inclui o ${ANNUAL_BONUS.name}. A oferta de ${brl(PRICE)} pelos 12 meses vale só para a Black, até 30/11.`,
  },
  {
    q: "Posso parcelar ou pagar com Pix ou boleto?",
    a: `Nesta oferta, o pagamento é único no cartão de crédito: ${brl(PRICE)} à vista, sem parcelamento, Pix ou boleto.`,
  },
  {
    q: "Como funciona a garantia de 7 dias?",
    a: "Se desistir em até 7 dias corridos do pagamento, devolvemos 100% do valor, sem precisar justificar. É só pedir pelo e-mail contato@medstation-ai.com.br com o e-mail da conta.",
  },
  {
    q: "A Black renova sozinha?",
    a: `Não. É um pagamento único de ${brl(PRICE)} que libera 12 meses de acesso, sem cobrança automática no fim.`,
  },
  {
    q: "E depois dos 12 meses?",
    a: "Nada é cobrado automaticamente. Ao fim dos 12 meses, você decide se quer continuar, pelo preço vigente na época. Se não renovar, o acesso simplesmente se encerra, sem multa nem cobrança.",
  },
  {
    q: "Já tenho conta na MedStation. Posso aproveitar?",
    a: "Pode. Use o mesmo e-mail da sua conta: os 12 meses entram assim que o pagamento for confirmado.",
  },
  {
    q: "Posso usar cupom junto?",
    a: "A Black já é o menor preço do ano para a MedStation, por isso cupons e descontos de indicação não se somam a ela.",
  },
  {
    q: "Já sou assinante mensal. Como faço?",
    a: "Pode trocar pela Black aqui mesmo, com o e-mail da sua conta. Seu mensal é encerrado sozinho no fim do mês que você já pagou, sem cobrança dupla, e os 12 meses começam a contar depois desse dia.",
  },
  {
    q: "E depois de novembro?",
    a: `A partir de 1º de dezembro, a MedStation passa a custar ${brl(MONTHLY_FULL)} por mês ou ${brl(DECEMBER_YEARLY)} por ano.`,
  },
];

function useClock(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/**
 * Estado da oferta (antes/durante/depois). Confere a cada segundo, mas só
 * re-renderiza quando o estado muda: o relógio que bate todo segundo fica
 * dentro dos contadores, não na página inteira.
 */
function useBlackStatus(intervalMs = 1000): BlackStatus {
  const [status, setStatus] = useState<BlackStatus>(() => blackStatus(Date.now()));
  useEffect(() => {
    const id = window.setInterval(() => setStatus(blackStatus(Date.now())), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return status;
}

/** true depois que a página rolou mais que `px` (barra fixa do celular). */
function useScrolledPast(px: number) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const check = () => setPast(window.scrollY > px);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, [px]);
  return past;
}

/**
 * Prazo da oferta em uma linha de texto. Sem blocos de segundos correndo: o
 * público é médico e desconfia de urgência de varejo (auditoria de 03/11).
 * Atualiza de minuto em minuto, o suficiente para a virada do último dia.
 */
function Countdown({ target, label }: { target: string; label: string }) {
  const now = useClock(60_000);
  const t = timeLeft(target, now);
  const left =
    t.days >= 1
      ? `faltam ${t.days} ${t.days === 1 ? "dia" : "dias"}`
      : `faltam ${t.hours}h ${String(t.minutes).padStart(2, "0")}min`;
  return (
    <p className="flex items-center gap-2 font-medium" role="timer" aria-live="off">
      <CalendarCheck className="h-5 w-5" aria-hidden="true" />
      <span>
        {label} · <span className="font-semibold">{left}</span>
      </span>
    </p>
  );
}

const OPEN_CHECKOUT_EVENT = "black:open-checkout";

/** Botão do topo: rola até o card, para a pessoa ver a oferta antes de pagar. */
function goToOffer(cta: string) {
  trackCtaClick({ cta, section: "black", destination: "offer_card" });
  document.getElementById("assinar")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Qualquer botão de compra da página abre o pop-up de e-mail no card. */
function openCheckout(cta: string, choice: BlackPagePlanKey = "black") {
  trackCtaClick({ cta, section: "black", destination: "checkout_popup" });
  window.dispatchEvent(new CustomEvent(OPEN_CHECKOUT_EVENT, { detail: { choice } }));
}

const POPUP_TITLE: Record<BlackPagePlanKey, string> = {
  black: "Black: 12 meses + Arsenal Med",
  monthly: "Plano mensal",
  annual_arsenal: "Anual regular + Arsenal Med",
};

function CheckoutCard({ status }: { status: BlackStatus }) {
  const [email, setEmail] = useState(() => readRememberedEmail());
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingChoice, setLoadingChoice] = useState<BlackPagePlanKey | null>(null);
  const [vipSaved, setVipSaved] = useState(false);
  const [popupChoice, setPopupChoice] = useState<BlackPagePlanKey | null>(null);
  const { toast } = useToast();
  const upcoming = status === "upcoming";

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessionEmail(data.session?.user?.email ?? null));
  }, []);

  // Botão clicado: quem está logado vai direto ao pagamento; os demais informam o e-mail no pop-up.
  const requestCheckout = (choice: BlackPagePlanKey) => {
    if (status === "ended" || loading) return;
    if (sessionEmail) {
      void startCheckout(choice);
      return;
    }
    setPopupChoice(choice);
  };

  const requestRef = useRef(requestCheckout);
  requestRef.current = requestCheckout;
  useEffect(() => {
    const onOpen = (event: Event) => {
      const choice = (event as CustomEvent<{ choice?: BlackPagePlanKey }>).detail?.choice ?? "black";
      requestRef.current(choice);
    };
    window.addEventListener(OPEN_CHECKOUT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHECKOUT_EVENT, onOpen);
  }, []);

  const submitPopup = (e: React.FormEvent) => {
    e.preventDefault();
    if (popupChoice) void startCheckout(popupChoice);
  };

  const startCheckout = async (choice: BlackPagePlanKey) => {
    if (status === "ended" || loading) return;
    const option = BLACK_PAGE_PLANS[choice];
    const clean = (sessionEmail ?? email).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      toast({ variant: "destructive", title: "E-mail inválido", description: "Confira o e-mail e tente de novo." });
      return;
    }
    setLoading(true);
    setLoadingChoice(choice);

    // Antes da abertura: entra na lista VIP e é avisado à meia-noite.
    if (status === "upcoming") {
      trackCtaClick({ cta: "black_vip", section: "black", destination: "vip_list" });
      await saveBlackLead(clean, "black_vip");
      setLoading(false);
      setLoadingChoice(null);
      setPopupChoice(null);
      setVipSaved(true);
      return;
    }

    // Guarda o contato antes do pagamento para recuperar quem desistir.
    await saveBlackLead(clean, option.leadSource);
    if (!sessionEmail) rememberCheckoutEmail(clean);
    try {
      if (hasMarketingConsent()) (window as { fbq?: (...a: unknown[]) => void }).fbq?.("track", "Lead", { content_name: option.plan });
    } catch {
      /* noop */
    }
    trackCheckoutStarted({
      origin: "black_2026",
      product: "pro_completo",
      plan: option.plan,
      billing_period: option.billingPeriod,
      price_brl: option.priceBrl,
      auth_state: sessionEmail ? "authenticated" : "guest",
    });
    try {
      const { data, error } = sessionEmail
        ? await supabase.functions.invoke("create-checkout", {
          body: { tracking: checkoutTracking(), utm: campaignUtm(), plan: option.plan, billingPeriod: option.billingPeriod, entry: "black_page" },
        })
        : await supabase.functions.invoke("guest-checkout", {
          body: { tracking: checkoutTracking(), utm: campaignUtm(), email: clean, product: "pro_completo", billingPeriod: option.billingPeriod, plan: option.plan, entry: "black_page" },
        });
      if (error) {
        let message = error.message;
        try {
          const body = await (error as { context?: Response }).context?.json();
          if (body?.error) message = body.error;
        } catch {
          // mantém a mensagem original
        }
        throw new Error(message);
      }
      if (!data?.url) throw new Error("Não foi possível abrir o pagamento.");
      window.location.href = data.url;
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Não deu certo",
        description: friendlyCheckoutError((err as Error)?.message),
      });
      setLoading(false);
      setLoadingChoice(null);
    }
  };

  return (
    <div id="assinar" className="pass pass-v scroll-mt-6">
      <div className="pass-body">
        <p className="text-2xl font-bold tracking-tight">Black: 12 meses</p>
        {/* "De" = anual + Arsenal Med à venda hoje (mesmo produto da Black). */}
        <p className="glass-muted mt-4">Anual com {ANNUAL_BONUS.name}: de <span className="line-through">{brl(CURRENT_YEARLY)}</span> por</p>
        <p className="mt-1 text-6xl font-bold tracking-tight">{brl(PRICE)}</p>
        <p className="mt-1.5 font-medium">Pagamento único no cartão de crédito</p>
        <ul className="mt-5 grid gap-2">
          {["MedStation completa por 12 meses", `E-book ${ANNUAL_BONUS.name} incluso`, "Sem renovação automática"].map((i) => <li key={i} className="flex gap-2.5 leading-snug"><Check className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{i}</li>)}
        </ul>
      </div>
      <div className="pass-stub">
        {upcoming && vipSaved ? (
          <p role="status" className="leading-relaxed"><strong className="font-semibold">Pronto, você está na lista VIP.</strong> A Black abre à meia-noite de 1º de novembro. É só voltar a esta página.</p>
        ) : (
          <>
            {upcoming && <p className="leading-relaxed">A Black abre à meia-noite de 1º de novembro. Entre na lista VIP e seja avisado primeiro.</p>}
            {sessionEmail && <p className="glass-muted">Você vai assinar com a conta {sessionEmail}.</p>}
            <button type="button" disabled={loading} onClick={() => { trackCtaClick({ cta: "black_card", section: "black", destination: "checkout_popup" }); requestCheckout("black"); }} className="glass-cta flex min-h-14 w-full items-center justify-center gap-2 rounded-full px-5 text-lg font-semibold disabled:opacity-70">
              {loading && (upcoming || loadingChoice === "black") ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> {upcoming ? "Salvando" : "Abrindo o pagamento"}</> : <>{upcoming ? "Entrar na lista VIP" : CTA_LABEL} <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" /></>}
            </button>
            <p className="flex items-center justify-center gap-2 font-medium"><ShieldCheck className="h-5 w-5" aria-hidden="true" /> 7 dias para pedir o dinheiro de volta</p>
            {!upcoming && <OtherPlans loading={loading} loadingChoice={loadingChoice} onChoose={(choice) => { trackCtaClick({ cta: `black_card_${choice}`, section: "black", destination: "checkout_popup" }); requestCheckout(choice); }} />}
          </>
        )}
      </div>
      <Dialog open={popupChoice !== null} onOpenChange={(open) => !open && !loading && setPopupChoice(null)}>
        <DialogContent className="glass-scope glass-work sales-dialog rounded-[2rem] border-0 p-6 sm:max-w-md md:p-7">
          <form onSubmit={submitPopup} className="space-y-4">
            <DialogHeader className="text-left">
              <DialogTitle className="pr-8 text-2xl leading-tight">{upcoming ? "Entrar na lista VIP" : popupChoice ? POPUP_TITLE[popupChoice] : ""}</DialogTitle>
              {!upcoming && popupChoice && <p className="text-3xl font-bold tracking-tight">{brl(BLACK_PAGE_PLANS[popupChoice].priceBrl)}<span className="text-base font-medium">{BLACK_PAGE_PLANS[popupChoice].billingPeriod === "monthly" ? " por mês" : " por 12 meses"}</span></p>}
              <DialogDescription className="glass-muted text-base">{upcoming ? "Informe seu e-mail e avisamos assim que a Black abrir." : "Seu acesso chega neste e-mail."}</DialogDescription>
            </DialogHeader>
            <div>
              <label htmlFor="black-email" className="font-medium">Seu e-mail</label>
              <Input id="black-email" type="email" inputMode="email" autoComplete="email" autoFocus required placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={loading} className="mt-1.5 h-12 rounded-full px-5 text-base" />
              {suggestEmailFix(email)
                ? <button type="button" onClick={() => setEmail(suggestEmailFix(email) ?? email)} className="mt-1 min-h-11 text-left font-medium underline underline-offset-4">Você quis dizer {suggestEmailFix(email)}?</button>
                : <p className="glass-muted mt-2 text-sm">Se já tem conta na MedStation, use o mesmo e-mail.</p>}
            </div>
            <button type="submit" disabled={loading} className="glass-cta flex h-14 w-full items-center justify-center gap-2 rounded-full text-lg font-semibold disabled:opacity-70">
              {loading ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> {upcoming ? "Salvando" : "Abrindo o pagamento"}</> : upcoming ? "Entrar na lista VIP" : <>Ir para o pagamento <ArrowRight className="h-5 w-5" aria-hidden="true" /></>}
            </button>
            <p className="flex items-center justify-center gap-2 text-sm"><Lock className="h-4 w-4" aria-hidden="true" /> Pagamento seguro pela Stripe</p>
            <FormLegalNotice mentionsReminder />
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OtherPlans({
  loading,
  loadingChoice,
  onChoose,
}: {
  loading: boolean;
  loadingChoice: BlackPagePlanKey | null;
  onChoose: (choice: BlackPagePlanKey) => void;
}) {
  // Decisão do Artur (03/11): o mensal fica à vista ao lado da Black, porque
  // "R$ 49,90/mês ou R$ 399,90 pelos 12 meses" ancora o preço. O anual + Arsenal
  // Med de R$ 499,90 fica só como link discreto: a Black já inclui o e-book por menos.
  const monthly = BLACK_PAGE_PLANS.monthly;
  return (
    <div id="outros-planos" className="border-t border-[color:var(--glass-line)] pt-4">
      <p className="leading-relaxed">Prefere por mês? <strong className="font-semibold">{brl(monthly.priceBrl)}</strong>, sem o e-book. Cancele quando quiser.</p>
      <button type="button" onClick={() => onChoose("monthly")} disabled={loading} className="glass-in mt-2.5 flex h-12 w-full items-center justify-center rounded-full font-semibold disabled:opacity-70">{loadingChoice === "monthly" ? "Abrindo..." : "Assinar o mensal"}</button>
      {/* O "de R$ 499,90" segue à venda, para a referência ter lastro (CDC art. 37). */}
      <p className="glass-muted mt-3 text-sm leading-relaxed">O anual regular com o Arsenal Med segue à venda por {brl(BLACK_PAGE_PLANS.annual_arsenal.priceBrl)}. <button type="button" onClick={() => onChoose("annual_arsenal")} disabled={loading} className="font-medium underline underline-offset-4">{loadingChoice === "annual_arsenal" ? "Abrindo..." : "Assinar o anual regular"}</button></p>
    </div>
  );
}

function GoldCta({ cta, className }: { cta: string; className?: string }) {
  return <button type="button" onClick={() => openCheckout(cta)} className={cn("glass-cta inline-flex min-h-14 items-center justify-center gap-2 rounded-full px-7 text-lg font-semibold", className)}>{CTA_LABEL} <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" /></button>;
}

function Header() {
  return (
    <header className="boarding-in flex h-20 items-center justify-between gap-3">
      <Link to="/" aria-label="MedStation, página inicial" className="flex min-h-11 items-center gap-2.5"><LogoMark className="h-9 w-9" /><Wordmark className="h-[1.35rem]" /></Link>
      <div className="flex items-center gap-2">
        <Link to="/auth?aba=teste" onClick={() => trackCtaClick({ cta: "black_trial", section: "black", destination: "/auth?aba=teste" })} className="hidden h-11 items-center px-4 font-semibold sm:flex">Teste grátis</Link>
        <Link to="/auth" onClick={() => trackCtaClick({ cta: "black_login", section: "black", destination: "/auth" })} className="glass flex h-11 items-center rounded-full px-5 font-semibold">Entrar</Link>
      </div>
    </header>
  );
}

/** Fora de novembro: sem preço antigo nem comparação vencida, só o caminho para o que está à venda. */
function Ended() {
  return (
    <section className="boarding-in grid items-center gap-x-12 gap-y-4 pb-14 pt-4 md:pb-20 lg:min-h-[calc(100svh-6rem)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div>
        <h1 className="text-[2.6rem] leading-[1.02] sm:text-6xl xl:text-7xl"><span className="block">A Black 2026 terminou.</span> <span className="block">O embarque continua.</span></h1>
        <p className="glass-muted mt-5 max-w-[34rem] text-lg leading-relaxed md:text-xl">O Boarding traz a MedStation inteira por {boardingPrice("monthly")} por mês, com 7 dias para pedir o dinheiro de volta. Se preferir, teste antes, sem cartão.</p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Link to="/auth?aba=teste" onClick={() => trackCtaClick({ cta: "black_fim_teste", section: "black", destination: "/auth?aba=teste" })} className="glass-cta flex h-14 items-center justify-center gap-2 rounded-full px-7 text-lg font-semibold">Testar 7 dias grátis <ArrowRight className="h-5 w-5" aria-hidden="true" /></Link>
          <Link to="/pricing" onClick={() => trackCtaClick({ cta: "black_fim_planos", section: "black", destination: "/pricing" })} className="glass flex h-14 items-center justify-center rounded-full px-7 text-lg font-semibold">Ver o plano</Link>
        </div>
        <p className="glass-muted mt-6">Quem garantiu a Black segue com os 12 meses, sem mudança.</p>
      </div>
      <Robot scenes={["acena", "anda"]} className="mx-auto h-52 w-52 md:h-80 md:w-80 xl:h-96 xl:w-96" />
    </section>
  );
}

function Offer({ status, canceled }: { status: BlackStatus; canceled: boolean }) {
  const active = status === "active";
  const compare: [string, string][] = [
    [`Mensal, 12 vezes de ${brl(PRICE_TABLE.launch.monthlyCents / 100)}, sem e-book`, brl((PRICE_TABLE.launch.monthlyCents / 100) * 12)],
    [`Anual com ${ANNUAL_BONUS.name}, hoje`, brl(CURRENT_YEARLY)],
    ["Anual a partir de 1º/12", brl(DECEMBER_YEARLY)],
    [`Black: 12 meses com ${ANNUAL_BONUS.name}`, brl(PRICE)],
  ];
  return (
    <>
      <section className="boarding-in grid items-start gap-x-14 gap-y-9 pb-14 pt-4 md:pb-20 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,29rem)]">
        <div>
          <h1 className="text-[2.6rem] leading-[1.02] sm:text-6xl">{SHIFT_ANCHOR_OK ? <>Um ano de MedStation por {SHIFT_ANCHOR}<sup className="text-[0.4em]">*</sup></> : <>Um ano de MedStation por {brl(PRICE)}</>}</h1>
          <p className="glass-muted mt-5 max-w-[34rem] text-lg leading-relaxed md:text-xl">Tire das suas costas o trabalho burocrático e repetitivo da rotina médica, por 12 meses, com um pagamento só.</p>
          <div className="mt-5">{active ? <Countdown target={BLACK_OFFER.endsAt} label="Oferta até 30/11" /> : <Countdown target={BLACK_OFFER.startsAt} label="A Black começa em 1º/11" />}</div>
          <VslVideo className="mt-7 max-w-none" />
        </div>
        <div>
          {canceled && active && <p className="glass mb-3 rounded-[1.5rem] p-4">O pagamento não foi concluído. Sua oferta continua aqui até 30/11.</p>}
          <CheckoutCard status={status} />
          {SHIFT_ANCHOR_OK && <p className="glass-muted mt-4 text-sm leading-relaxed">{SHIFT_NOTE}</p>}
        </div>
      </section>
      <TimeQuiz section="black" primary={active ? "Garantir a Black" : "Entrar na lista VIP"} onPrimary={() => goToOffer("black_quiz")} />
      <LineSection />
      <AssistantsSection />
      <DoctorsSection />
      <section className="boarding-in grid gap-12 py-12 md:py-20 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="text-4xl leading-[1.05] md:text-5xl">O que entra no seu ano</h2>
          <ul className="mt-6 grid gap-3 text-[1.05rem]">{included.map((i) => <li key={i} className="flex gap-3 leading-snug"><Check className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{i}</li>)}</ul>
          <dl className="plan-facts mt-8">{compare.map(([k, v], i) => <div key={k} className={cn(i === compare.length - 1 && "text-lg font-semibold")}><dt className={cn(i === compare.length - 1 && "!text-foreground")}>{k}</dt><dd>{v}</dd></div>)}</dl>
          <p className="glass-muted mt-4 leading-relaxed">São {brl(SAVINGS_NOW)} a menos que o anual de hoje e {brl(SAVINGS)} a menos que o anual de dezembro.</p>
        </div>
        <div>
          <h2 className="text-3xl md:text-4xl">Perguntas frequentes</h2>
          <div className="mt-4">
            {faq.map(({ q, a }) => (
              <details key={q} className="group border-b border-[color:var(--glass-line)]">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
                <p className="glass-muted max-w-[38rem] pb-5 text-[1.05rem] leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-lg font-semibold">Ficou com dúvida? Fale comigo, Artur.</p>
          <WhatsAppInlineButton className="mt-3" />
        </div>
      </section>
      {active && (
        <section className="boarding-in flex flex-col items-center pb-20 pt-6 text-center">
          <Robot scenes={["acena", "anda"]} className="h-44 w-44" />
          <h2 className="mt-3 max-w-[18ch] text-4xl leading-[1.05] md:text-6xl">Um ano inteiro por {brl(PRICE)}</h2>
          <GoldCta cta="black_footer" className="mt-7" />
          <p className="glass-muted mt-3">Pagamento único, só até 30 de novembro.</p>
        </section>
      )}
    </>
  );
}

export default function Black() {
  const status = useBlackStatus();
  const [params] = useSearchParams();
  const active = status === "active";
  // No celular, a barra fixa só aparece depois do cartão de compra.
  const showBar = useScrolledPast(1100);

  // A Black é sempre escura: força o tema escuro enquanto a página está aberta
  // (inclui janelas e avisos que abrem fora da página) e restaura ao sair.
  useEffect(() => {
    const root = document.documentElement;
    const hadDark = root.classList.contains("dark");
    const hadLight = root.classList.contains("light");
    const prevScheme = root.style.colorScheme;
    const apply = () => {
      if (!root.classList.contains("dark") || root.classList.contains("light")) {
        root.classList.remove("light");
        root.classList.add("dark");
      }
      if (root.style.colorScheme !== "dark") root.style.colorScheme = "dark";
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(root, { attributes: true, attributeFilter: ["class", "style"] });
    return () => {
      observer.disconnect();
      if (!hadDark) root.classList.remove("dark");
      if (hadLight) root.classList.add("light");
      root.style.colorScheme = prevScheme;
    };
  }, []);

  return (
    <div className="dark glass-scope boarding sales relative min-h-dvh overflow-x-clip">
      <Seo path="/black" title="Black MedStation" description={status === "ended" ? "A Black 2026 terminou. Conheça o Boarding, o plano atual da MedStation, ou teste 7 dias sem cartão." : `Só em novembro: 12 meses de MedStation com o e-book ${ANNUAL_BONUS.name} por ${brl(PRICE)}, em pagamento único no cartão.`} />
      <GlassBackdrop />
      <div className="relative z-10">
        <Header />
        <main>{status === "ended" ? <><Ended /><LineSection /><DoctorsSection /></> : <Offer status={status} canceled={params.get("canceled") === "true"} />}</main>
        <SiteFooter className={cn("text-sm", active && "pb-28 md:pb-8")} />
      </div>
      {status !== "ended" && <WhatsAppFloatingButton aboveStickyBar={active} mobileShowAfter={1400} />}
      {active && showBar && <div className="sales-bar md:hidden"><button type="button" onClick={() => openCheckout("black_sticky_mobile")} className="glass-cta flex min-h-[3.25rem] w-full items-center justify-center rounded-full px-4 font-semibold">{CTA_LABEL}</button></div>}
    </div>
  );
}

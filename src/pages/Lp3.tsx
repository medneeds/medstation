import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowRight, BedDouble, Check, ChevronDown, MessagesSquare, Mic, Pill, ScanLine, Stethoscope, type LucideIcon } from "lucide-react";
import { DeferredIdle, DeferredSection } from "@/components/DeferredSection";
import { GlassBackdrop } from "@/components/glass/GlassBackdrop";
import { BlackFridayBanner } from "@/components/landing/BlackFridayBanner";
import { DoctorsSection, DoctorsStrip } from "@/components/landing/DoctorsSection";
import { AssistantsSection, LineSection, PlanLine } from "@/components/landing/SalesSections";
import { LeadForm } from "@/components/LeadForm";
import { LogoMark } from "@/components/LogoMark";
import { Robot } from "@/components/Robot";
import { Seo } from "@/components/Seo";
import { SiteFooter } from "@/components/SiteFooter";
import { Wordmark } from "@/components/Wordmark";
import founderPhoto from "@/assets/real-users/dr-artur-batista.jpg.asset.json";
import { useReferralCapture } from "@/hooks/useReferralCapture";
import { trackCtaClick } from "@/lib/analytics";
import { ANNUAL_BONUS } from "@/lib/annualBonus";
import { BOARDING, BOARDING_PLAN, boardingPrice } from "@/lib/boarding";
import { consumeLandingShellAction } from "@/lib/landingShell";
import { BLACK_OFFER, isBlackActive } from "@/lib/pricingSchedule";
import { brl, DISPLAY_PRICING } from "@/lib/subscription-tiers";

// Blocos abaixo da dobra: fora do bundle inicial, mas pré-carregados logo após o primeiro paint.
const importConciergeFab = () => import("@/components/ConciergeFab");
const importTimeQuiz = () => import("@/components/landing/TimeQuiz");
const importSubscribeNowDialog = () => import("@/components/landing/SubscribeNowDialog");
const ConciergeFab = lazy(() => importConciergeFab().then((m) => ({ default: m.ConciergeFab })));
const TimeQuiz = lazy(() => importTimeQuiz().then((m) => ({ default: m.TimeQuiz })));
const SubscribeNowDialog = lazy(() => importSubscribeNowDialog().then((m) => ({ default: m.SubscribeNowDialog })));

const BLACK_PRICE_LABEL = brl(BLACK_OFFER.amountCents / 100);
const { monthly, yearly } = DISPLAY_PRICING.bundle;

/** O que a MedStation faz, em palavras de médico. Quem chega tem de entender só por esta lista. */
const WHAT: [LucideIcon, string][] = [
  [Stethoscope, "escreve anamnese, evolução e alta"],
  [ScanLine, "lê exames, raio-x e ECG"],
  [Pill, "consulta doses e protocolos"],
  [MessagesSquare, "redige pareceres e atestados"],
  [Mic, "ouve a consulta e documenta"],
  [BedDouble, "organiza a visita e as pendências"],
];

const faq = [
  { q: "Como funciona o teste de 7 dias?", a: "Você informa o e-mail e recebe um link seguro de acesso. Assistentes, modos e Studio ficam liberados por 7 dias, com uma amostra de 1 hora de Round. Não pedimos cartão." },
  { q: "E depois dos 7 dias?", a: "Para continuar, basta assinar. Sem assinatura, os assistentes ficam bloqueados, mas sua conta e seus registros continuam salvos." },
  { q: "O que vem no Boarding?", a: `A MedStation inteira: os 12 assistentes, os modos, o Round e o Studio, por ${brl(monthly.now)} por mês ou ${brl(yearly.now)} por ano. Os próximos planos são para quem usa muito mais voz ou trabalha em equipe.` },
  { q: "Quanto tempo de voz eu tenho?", a: `São ${BOARDING.voiceHours} horas por mês, somando Modo Escuta e Round. O Round usa até ${BOARDING.roundMonthlyMinutes / 60} dessas horas, com até ${BOARDING.roundDailyMinutes} minutos por dia. O tempo renova no dia 1º e não acumula.` },
  { q: "E se o tempo de voz acabar?", a: "Todo o resto continua funcionando. Uma consulta em andamento no Modo Escuta vai até o fim." },
  { q: "Serve para a minha especialidade?", a: "Os assistentes se adaptam ao contexto: emergência, UTI, enfermaria ou consultório. O Modo Escuta também reconhece a especialidade pela conversa." },
  { q: "A IA decide por mim?", a: "Não. Ela organiza, escreve e calcula. A revisão e a decisão são sempre suas." },
  { q: "O que vem no plano anual?", a: `Doze meses de Boarding e o ${ANNUAL_BONUS.name} de bônus: ${ANNUAL_BONUS.tagline.toLowerCase()}. ${ANNUAL_BONUS.deliveryDetailed}` },
];

/** Página de vendas. O topo tem uma cópia estática em index.html: ao mudá-lo, rode ops/landing-shell.mjs. */
export default function Lp3() {
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [pastHero, setPastHero] = useState(false);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [subscribeMounted, setSubscribeMounted] = useState(false);
  useReferralCapture();

  // A janela "Assinar agora" fica fora do carregamento inicial; baixa em segundo
  // plano logo depois, para abrir na hora quando o médico tocar no botão.
  useEffect(() => {
    const t = window.setTimeout(() => void importSubscribeNowDialog(), 2500);
    return () => window.clearTimeout(t);
  }, []);

  // Toque em "Assinar agora" no topo instantâneo (antes do app carregar).
  useEffect(() => {
    if (consumeLandingShellAction("subscribe")) {
      if (isBlackActive()) {
        trackCtaClick({ cta: "hero_assinar_agora", section: "lp3", destination: "/black" });
        window.location.assign("/black");
        return;
      }
      trackCtaClick({ cta: "hero_assinar_agora", section: "lp3", destination: "dialog" });
      setSubscribeMounted(true);
      setSubscribeOpen(true);
    }
  }, []);

  const goForm = (label: string) => {
    trackCtaClick({ cta: label, section: "lp3", destination: "#comecar" });
    // Leva ao cartão do cadastro (não ao topo da seção) e já deixa o e-mail pronto para digitar.
    const card = document.getElementById("lead-form");
    (card ?? document.getElementById("comecar"))?.scrollIntoView({ behavior: "smooth", block: "center" });
    document.getElementById("lead-email")?.focus({ preventScroll: true });
  };

  const subscribe = (cta: string, next: "monthly" | "yearly" = "monthly") => {
    // Em novembro, "Assinar agora" leva direto para a oferta Black.
    if (isBlackActive()) {
      trackCtaClick({ cta, section: "lp3", destination: "/black" });
      window.location.assign("/black");
      return;
    }
    trackCtaClick({ cta, section: "lp3", plan: BOARDING_PLAN[next], billing_period: next, destination: "dialog" });
    setCycle(next);
    setSubscribeMounted(true);
    setSubscribeOpen(true);
  };

  // No telefone, o botão do teste volta a aparecer depois que o cadastro do topo sai da tela.
  useEffect(() => {
    const card = document.getElementById("lead-form");
    if (!card || typeof IntersectionObserver === "undefined") return;
    const seen = new IntersectionObserver(([e]) => setPastHero(!e.isIntersecting && e.boundingClientRect.top < 0));
    seen.observe(card);
    return () => seen.disconnect();
  }, []);

  // Em novembro a campanha Black substitui os botões de teste grátis.
  const blackOn = isBlackActive();
  const goBlack = (label: string) => {
    trackCtaClick({ cta: label, section: "lp3", destination: "/black" });
    window.location.href = "/black";
  };

  const trial = blackOn ? "Assinar Black anual" : "Testar 7 dias grátis";
  const goTrial = (label: string) => (blackOn ? goBlack(label) : goForm(label));

  return (
    <div className="glass-scope boarding sales relative min-h-dvh overflow-x-clip">
      <Seo path="/" title="MedStation: menos tempo no teclado, mais tempo na medicina"
        description="Inteligência artificial para médicos: escreve anamnese, lê exames, consulta doses, redige pareceres e organiza a visita. Teste 7 dias grátis, sem cartão." />
      <GlassBackdrop />
      <div className="relative z-10">
        <BlackFridayBanner />
        <header id="sales-header" className="boarding-in flex h-20 items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2.5"><LogoMark className="h-9 w-9 shrink-0" /><Wordmark className="h-[1.35rem]" /></span>
          <div className="flex items-center gap-2">
            <a href="#planos" className="hidden h-11 items-center px-4 font-semibold md:flex">Planos</a>
            <button type="button" data-ms-action="login" onClick={() => { trackCtaClick({ cta: "header_login", section: "lp3", destination: "/auth" }); window.location.href = "/auth"; }} className="glass h-11 rounded-full px-5 font-semibold">Entrar</button>
            <button type="button" data-ms-action="trial" onClick={() => goTrial("header_teste")} className="glass-cta hidden h-11 rounded-full px-5 font-semibold sm:block">{trial}</button>
          </div>
        </header>

        <main>
          <section id="comecar" className="boarding-in grid items-center gap-x-14 gap-y-9 pb-14 pt-3 md:pb-20 lg:min-h-[calc(100svh-6rem)] lg:grid-cols-[minmax(0,1.08fr)_minmax(0,29rem)] lg:pb-14">
            <div>
              <h1 className="text-[2.65rem] leading-[1.02] sm:text-6xl xl:text-[4.1rem]"><span className="block xl:whitespace-nowrap">Menos tempo no teclado.</span> <span className="block xl:whitespace-nowrap">Mais tempo na medicina.</span></h1>
              <p className="mt-5 max-w-[36rem] text-lg leading-relaxed md:text-xl">Tire das suas costas o trabalho burocrático e repetitivo da rotina médica. A MedStation é a inteligência artificial que:</p>
              <ul className="mt-5 grid max-w-[38rem] gap-x-6 gap-y-2.5 text-[1.05rem] font-medium leading-snug sm:grid-cols-2">
                {WHAT.map(([Icon, text]) => <li key={text} className="flex gap-2.5"><Icon className="mt-px h-5 w-5 shrink-0" aria-hidden="true" />{text}</li>)}
              </ul>
              <div className="mt-6 hidden lg:block"><DoctorsStrip /></div>
              <div className="mt-6 hidden flex-wrap items-center gap-x-5 gap-y-3 lg:flex">
                <button type="button" data-ms-action="subscribe" onClick={() => subscribe("hero_assinar_agora")} className="glass inline-flex h-12 items-center rounded-full px-6 font-semibold">{blackOn ? "Assinar Black anual" : "Assinar agora"} <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" /></button>
                <span className="glass-muted">{boardingPrice("monthly")} por mês, com 7 dias de garantia</span>
              </div>
            </div>
            <div className="sales-entry">
              <div className="sales-bot" data-ms-robot=""><Robot scenes={["anda", "acena", "tablet"]} className="h-full w-full" /></div>
              <div className="pass pass-v">
                <div className="pass-body glass-work"><LeadForm source="lp3" className="sales-lead" /></div>
                <div className="pass-stub">
                  <ul className="grid gap-1.5 font-medium">
                    {(blackOn ? [`Black: anual por ${BLACK_PRICE_LABEL}`, "Sem instalar nada", "7 dias de garantia"] : ["Teste de 7 dias sem cartão", "Sem instalar nada", "Cancele quando quiser"]).map((b) => (
                      <li key={b} className="flex items-center gap-2"><Check className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
            <div className="lg:hidden"><DoctorsStrip /></div>
          </section>

          <DeferredSection minHeight={720} prefetch={importTimeQuiz} mountAfterMs={150}>
            <TimeQuiz section="lp3" primary={blackOn ? trial : undefined} onPrimary={() => goTrial("quiz_teste")} />
          </DeferredSection>

          <LineSection />
          <AssistantsSection />
          <DoctorsSection />

          <section className="boarding-in grid items-center gap-8 py-12 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] md:gap-14 md:py-20" aria-labelledby="fundador">
            <img src={founderPhoto.url} alt="Dr. Artur Batista, médico fundador da MedStation" loading="lazy" width={440} height={550} className="aspect-[4/5] w-full max-w-sm rounded-[2rem] object-cover object-top" />
            <div>
              <h2 id="fundador" className="text-4xl leading-[1.05] md:text-5xl">Criada por quem vive o plantão</h2>
              <blockquote className="mt-6 max-w-[34rem] text-2xl font-semibold leading-snug">“A maior parte do tempo do plantonista não é decidindo. É tentando organizar o que já foi decidido.”</blockquote>
              <p className="glass-muted mt-5 max-w-[38rem] text-lg leading-relaxed">Sou médico plantonista, com 5 anos em Medicina de Emergência e Terapia Intensiva. A MedStation nasceu entre a sala vermelha e a UTI, para tirar do caminho o trabalho repetitivo. A decisão continua sendo do médico.</p>
              <p className="mt-5"><strong className="font-semibold">Dr. Artur Batista</strong><span className="glass-muted block">CRM/MA 11788</span></p>
            </div>
          </section>

          <PlanLine onBoard={() => subscribe("planos_boarding")} />

          <section className="boarding-in grid gap-12 pb-12 md:pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16" aria-labelledby="formas">
            <div>
              <h2 id="formas" className="text-3xl md:text-4xl">Duas formas de embarcar</h2>
              <div className="mt-6 space-y-3">
                {([["monthly", "Mensal", "por mês", "Cancele quando quiser."], ["yearly", "Anual", "à vista, no cartão", `${brl(yearly.now / 12)} por mês, 2 meses grátis e ${ANNUAL_BONUS.name} de bônus.`]] as const).map(([c, name, unit, note]) => (
                  <button key={c} type="button" onClick={() => subscribe(`planos_${c}`, c)} className="glass glass-lift flex w-full items-center gap-4 rounded-[1.75rem] p-5 text-left md:p-6">
                    <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{name}</span><span className="glass-muted block leading-snug">{note}</span></span>
                    <span className="shrink-0 text-right"><span className="block text-2xl font-bold tracking-tight">{boardingPrice(c)}</span><span className="glass-muted block text-sm">{unit}</span></span>
                    <ArrowRight className="hidden h-5 w-5 shrink-0 sm:block" aria-hidden="true" />
                  </button>
                ))}
              </div>
              <p className="mt-5 max-w-[34rem] leading-relaxed"><strong className="font-semibold">Garantia de 7 dias.</strong> <span className="glass-muted">Se não servir para a sua rotina, peça o dinheiro de volta em até 7 dias do pagamento.</span></p>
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
            </div>
          </section>

          <section className="boarding-in flex flex-col items-center pb-20 pt-6 text-center md:pb-28">
            <Robot scenes={["acena", "anda"]} className="h-44 w-44 md:h-56 md:w-56" />
            <h2 className="mt-3 max-w-[18ch] text-4xl leading-[1.05] md:text-6xl">{blackOn ? `Um ano inteiro por ${BLACK_PRICE_LABEL}` : "Embarque leve. A papelada é com a gente."}</h2>
            <button type="button" onClick={() => goTrial("cta_final_topo")} className="glass-cta mt-7 inline-flex h-14 items-center gap-2 rounded-full px-8 text-lg font-semibold">{trial} <ArrowRight className="h-5 w-5" aria-hidden="true" /></button>
            <p className="glass-muted mt-3">{blackOn ? "Pagamento único, só até 30 de novembro." : "Sem cartão. Leva menos de um minuto."}</p>
          </section>
        </main>
        <SiteFooter className="pb-28 text-sm md:pb-8" />
      </div>

      {pastHero && (
        <div className="sales-bar md:hidden">
          <button type="button" onClick={() => goTrial("barra_teste")} className="glass-cta flex h-[3.25rem] w-full items-center justify-center gap-2 rounded-full text-lg font-semibold">{trial} <ArrowRight className="h-5 w-5" aria-hidden="true" /></button>
        </div>
      )}
      {pastHero && <div className="hidden md:block"><DeferredIdle delayMs={0}><ConciergeFab /></DeferredIdle></div>}
      {subscribeMounted && <Suspense fallback={null}><SubscribeNowDialog key={cycle} initialCycle={cycle} open={subscribeOpen} onOpenChange={setSubscribeOpen} /></Suspense>}
    </div>
  );
}

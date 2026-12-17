import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowRight, ChevronDown, Loader2 } from "lucide-react";
import { GlassBackdrop } from "@/components/glass/GlassBackdrop";
import { GuestEmailDialog } from "@/components/GuestEmailDialog";
import { AssistantsSection, LineSection, PlanLine } from "@/components/landing/SalesSections";
import { LogoMark } from "@/components/LogoMark";
import { Robot } from "@/components/Robot";
import { Seo } from "@/components/Seo";
import { SiteFooter } from "@/components/SiteFooter";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Wordmark } from "@/components/Wordmark";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { trackCheckoutStarted, trackCtaClick } from "@/lib/analytics";
import { ANNUAL_BONUS } from "@/lib/annualBonus";
import { BOARDING, BOARDING_PLAN, boardingPrice, type BoardingPeriod } from "@/lib/boarding";
import { describeCheckoutError } from "@/lib/checkoutErrors";
import { checkoutTracking } from "@/lib/conversion";
import { ALL_ASSISTANTS } from "@/lib/discoveryPaths";
import { hasPlan } from "@/lib/subscriptionStatus";
import { cn } from "@/lib/utils";

const QUESTIONS = [
  { q: "Quanto tempo de voz eu tenho?", a: `São ${BOARDING.voiceHours} horas por mês, somando Modo Escuta e Round. O Round usa até ${BOARDING.roundMonthlyMinutes / 60} dessas horas, com até ${BOARDING.roundDailyMinutes} minutos por dia. Se o tempo acabar, o resto continua funcionando. Ele renova no dia 1º e não acumula.` },
  { q: "Posso experimentar antes de assinar?", a: "Sim. O teste dura 7 dias e não pede cartão. Se você não assinar, nada é cobrado." },
  { q: "E se eu assinar e não gostar?", a: "Você tem 7 dias corridos, a partir do pagamento, para pedir o dinheiro de volta." },
  { q: "A MedStation decide por mim?", a: "Não. Ela organiza, escreve e calcula. Você revisa, corrige e decide antes de usar qualquer texto." },
];

/** O bilhete: o próprio botão de compra. O canhoto destaca quando a pessoa embarca. */
function Ticket({ busy, onBoard }: { busy: boolean; onBoard: () => void }) {
  return (
    <div className={cn("pass", busy && "pass-torn")}>
      <div className="pass-body">
        <p className="flex items-center gap-2.5"><LogoMark className="h-7 w-7" /><span className="text-2xl font-bold tracking-tight">Boarding</span></p>
        <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3">
          <div><dt>Assistentes</dt><dd>{ALL_ASSISTANTS.length}</dd></div>
          <div><dt>Modos de trabalho</dt><dd>4, mais Studio</dd></div>
          <div><dt>Voz por mês</dt><dd>{BOARDING.voiceHours} horas</dd></div>
          <div><dt>Garantia</dt><dd>7 dias</dd></div>
        </dl>
      </div>
      <div className="pass-stub">
        <p><span className="block text-[1.9rem] font-bold leading-none tracking-tight">{boardingPrice("monthly")}</span><span className="glass-muted text-base">por mês</span></p>
        <button type="button" onClick={onBoard} disabled={busy} className="glass-cta flex h-14 w-full items-center justify-center gap-2 rounded-full px-5 text-lg font-semibold">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Abrindo o pagamento" /> : <>Embarcar <ArrowRight className="h-5 w-5" aria-hidden="true" /></>}
        </button>
      </div>
    </div>
  );
}

export default function Boarding() {
  const [period, setPeriod] = useState<BoardingPeriod>("monthly");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const { toast } = useToast();
  const { isTrial, isLifetime, accessStatus, loading } = useSubscription();

  const pay = async (p: BoardingPeriod, email?: string) => {
    const plan = BOARDING_PLAN[p];
    setBusy(true);
    trackCheckoutStarted({ origin: "boarding_page", plan, billing_period: p, auth_state: email ? "guest" : "authenticated", coupon: null });
    try {
      const { data, error } = await supabase.functions.invoke(email ? "guest-checkout" : "create-checkout", { body: { tracking: checkoutTracking(), plan, ...(email ? { email } : {}) } });
      if (error) throw error;
      if (!data?.url) throw new Error("sem endereço de pagamento");
      window.location.href = data.url;
    } catch (e) {
      toast({ title: "Não consegui abrir o pagamento", description: await describeCheckoutError(e), variant: "destructive" });
      setBusy(false);
    }
  };
  const board = async (p: BoardingPeriod, section: string) => {
    setPeriod(p);
    trackCtaClick({ cta: `boarding_${p}`, section, plan: BOARDING_PLAN[p], billing_period: p, destination: "checkout" });
    setBusy(true);
    const { data } = await supabase.auth.getSession();
    if (data.session) return pay(p);
    setBusy(false);
    setAsking(true);
  };

  // Quem já tem plano nunca vê a venda: vai para a própria assinatura.
  if (!loading && hasPlan({ accessStatus, isLifetime, isTrial })) return <Navigate to="/assinatura" replace />;

  return (
    <div className="glass-scope boarding relative min-h-dvh overflow-x-clip">
      <Seo path={BOARDING.path} title="MedStation Boarding: a porta de entrada" description={`12 assistentes, os modos de trabalho, o Round, o Studio e ${BOARDING.voiceHours} horas de voz por mês em uma assinatura. Teste 7 dias, sem cartão.`} />
      <GlassBackdrop />
      <div className="relative z-10">
        <header className="boarding-in flex h-20 items-center justify-between gap-3">
          <Link to="/" aria-label="MedStation, página inicial" className="flex min-h-11 items-center gap-2.5"><LogoMark className="h-9 w-9" /><Wordmark className="h-[1.35rem]" /></Link>
          <div className="flex items-center gap-2">
            <Link to="/auth" className="glass flex h-11 items-center rounded-full px-5 font-semibold">Entrar</Link>
            <div className="glass hidden rounded-full sm:block [&_button]:h-11 [&_button]:w-11 [&_button]:rounded-full"><ThemeToggle /></div>
          </div>
        </header>

        <main>
          <section className="boarding-in grid items-center gap-x-12 gap-y-2 pb-12 pt-2 md:pb-20 lg:min-h-[calc(100svh-6rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,35rem)] lg:pb-16">
            <div>
              <h1 className="text-[2.6rem] leading-[1.02] sm:text-6xl xl:text-7xl">Embarque leve. A papelada é com a gente.</h1>
              <p className="glass-muted mt-4 max-w-[34rem] text-lg leading-relaxed md:mt-6 md:text-xl">Boarding é a porta de entrada da MedStation: assistentes médicos, modos de trabalho e Studio em uma só assinatura. Você revisa e decide.</p>
              <p className="mt-5 hidden lg:block"><Link to="/auth?aba=teste" className="inline-flex min-h-11 items-center gap-2 text-lg font-semibold underline underline-offset-[6px]">Testar 7 dias, sem cartão</Link></p>
            </div>
            <div>
              <Robot scenes={["anda", "acena", "tablet"]} className="relative z-10 mx-auto -mb-3 h-40 w-40 sm:h-56 sm:w-56 lg:h-72 lg:w-72" />
              <Ticket busy={busy} onBoard={() => void board("monthly", "ticket")} />
              <p className="mt-4 text-center lg:hidden"><Link to="/auth?aba=teste" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-[6px]">Testar 7 dias, sem cartão</Link></p>
            </div>
          </section>

          <LineSection />

          <AssistantsSection />

          <PlanLine busy={busy} onBoard={() => void board("monthly", "planos")} />

          <section className="boarding-in grid gap-10 py-12 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16" aria-labelledby="valor">
            <div>
              <h2 id="valor" className="text-4xl leading-[1.05] md:text-5xl">Embarque no Boarding</h2>
              <div className="mt-7 space-y-3">
                {([["monthly", "Mensal", "por mês", "Cancele quando quiser."], ["yearly", "Anual", "à vista, no cartão", `12 meses, com ${ANNUAL_BONUS.name} de bônus.`]] as const).map(([p, name, unit, note]) => (
                  <button key={p} type="button" disabled={busy} onClick={() => void board(p, "valor")} className="glass glass-lift flex w-full items-center gap-4 rounded-[1.75rem] p-5 text-left md:p-6">
                    <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{name}</span><span className="glass-muted block">{note}</span></span>
                    <span className="text-right"><span className="block text-2xl font-bold tracking-tight">{boardingPrice(p)}</span><span className="glass-muted block text-sm">{unit}</span></span>
                    <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h2 className="text-2xl md:text-3xl">Antes de subir</h2>
              <div className="mt-4">
                {QUESTIONS.map(({ q, a }) => (
                  <details key={q} className="group border-b border-[color:var(--glass-line)]">
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
                    <p className="glass-muted max-w-[38rem] pb-5 text-[1.05rem] leading-relaxed">{a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        </main>
        <SiteFooter className="text-sm" />
      </div>

      <GuestEmailDialog open={asking} onOpenChange={setAsking} loading={busy} planLabel={BOARDING.name}
        priceLabel={`${boardingPrice(period)} ${period === "monthly" ? "por mês" : "à vista"}`} onConfirm={(email) => void pay(period, email)} />
    </div>
  );
}

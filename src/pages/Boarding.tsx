import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowRight, ChevronDown, Circle, Loader2 } from "lucide-react";
import { GlassBackdrop } from "@/components/glass/GlassBackdrop";
import { GuestEmailDialog } from "@/components/GuestEmailDialog";
import { LogoMark } from "@/components/LogoMark";
import { Robot, type RobotScene } from "@/components/Robot";
import { Seo } from "@/components/Seo";
import { SiteFooter } from "@/components/SiteFooter";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Wordmark } from "@/components/Wordmark";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { trackCheckoutStarted, trackCtaClick } from "@/lib/analytics";
import { ANNUAL_BONUS } from "@/lib/annualBonus";
import { BOARDING, BOARDING_PLAN, boardingPrice, PLAN_LINE, type BoardingPeriod } from "@/lib/boarding";
import { describeCheckoutError } from "@/lib/checkoutErrors";
import { checkoutTracking } from "@/lib/conversion";
import { ALL_ASSISTANTS } from "@/lib/discoveryPaths";
import type { GlassTone } from "@/lib/navigation";
import { hasPlan } from "@/lib/subscriptionStatus";
import { cn } from "@/lib/utils";

const STOPS: { title: string; text: string; tone: GlassTone; scenes: RobotScene[] }[] = [
  { title: "Modo Escuta", text: "Você conversa com o paciente. A consulta vira anamnese estruturada para você revisar.", tone: "azul", scenes: ["acena", "pensa"] },
  { title: "Modo Operador", text: "Entregue anotações, exames e documentos soltos. Ele converte e organiza.", tone: "ambar", scenes: ["notebook", "tablet"] },
  { title: "Modo Rotineiro", text: "Mapa de leitos e evolução diária, sem refazer tudo todo dia.", tone: "verde", scenes: ["tablet", "anda"] },
  { title: "Studio", text: "IA livre para o que não cabe nos outros: texto, foto, arquivo e seus próprios assistentes.", tone: "indigo", scenes: ["pensa", "notebook"] },
];

const QUESTIONS = [
  { q: "O que acontece quando os minutos de Round acabam?", a: `O resto da MedStation continua funcionando normalmente. Os ${BOARDING.roundMonthlyMinutes} minutos renovam a cada mês e não acumulam.` },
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
          <div><dt>Modos de trabalho</dt><dd>3, mais Studio</dd></div>
          <div><dt>Round por mês</dt><dd>{BOARDING.roundMonthlyMinutes} min</dd></div>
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

function RoundExample() {
  return (
    <figure className="glass rounded-[2rem] p-5 md:p-7">
      <div className="flex items-center gap-3.5">
        <span className="glass-orb min-w-14 rounded-2xl px-2 py-2 text-2xl font-bold leading-none">07</span>
        <div><p className="text-xl font-semibold leading-tight">Paciente de exemplo</p><p className="glass-muted text-sm">UTI Adulto, pneumonia grave</p></div>
      </div>
      <p className="glass-muted mt-5 text-sm">Meta do dia</p>
      <p className="text-lg font-semibold leading-snug">Testar respiração espontânea</p>
      <p className="mt-4 font-semibold">Pendências</p>
      <ul className="mt-1.5 space-y-2.5">
        {[["Colher hemocultura", "Enfermagem, antes do antibiótico"], ["Gasometria após reduzir a PEEP", "Fisioterapia, hoje"], ["Discutir troca do cateter", "Responsável a definir"]].map(([t, w]) => (
          <li key={t} className="flex gap-3"><Circle className="mt-1 h-[18px] w-[18px] shrink-0" aria-hidden="true" /><span className="leading-snug">{t}<span className="glass-muted block text-sm">{w}</span></span></li>
        ))}
      </ul>
      <figcaption className="glass-muted mt-5 text-sm">Exemplo ilustrativo, sem dados reais.</figcaption>
    </figure>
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
      <Seo path={BOARDING.path} title="MedStation Boarding: a porta de entrada" description={`12 assistentes, os modos de trabalho, o Studio e ${BOARDING.roundMonthlyMinutes} minutos de Round por mês em uma assinatura. Teste 7 dias, sem cartão.`} />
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
              <p className="glass-muted mt-4 max-w-[34rem] text-lg leading-relaxed md:mt-6 md:text-xl">Boarding é a porta de entrada da MedStation: assistentes médicos, modos de trabalho e Round em uma só assinatura. Você revisa e decide.</p>
              <p className="mt-5 hidden lg:block"><Link to="/auth?aba=teste" className="inline-flex min-h-11 items-center gap-2 text-lg font-semibold underline underline-offset-[6px]">Testar 7 dias, sem cartão</Link></p>
            </div>
            <div>
              <Robot scenes={["anda", "acena", "tablet"]} className="relative z-10 mx-auto -mb-3 h-40 w-40 sm:h-56 sm:w-56 lg:h-72 lg:w-72" />
              <Ticket busy={busy} onBoard={() => void board("monthly", "ticket")} />
              <p className="mt-4 text-center lg:hidden"><Link to="/auth?aba=teste" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-[6px]">Testar 7 dias, sem cartão</Link></p>
            </div>
          </section>

          <section className="boarding-in py-12 md:py-20" aria-labelledby="linha">
            <h2 id="linha" className="max-w-[18ch] text-4xl leading-[1.05] md:text-5xl">Uma linha, quatro paradas no seu dia</h2>
            <ol className="boarding-line">
              {STOPS.map((s) => (
                <li key={s.title} data-tone={s.tone}>
                  <Robot tone={s.tone} scenes={s.scenes} className="boarding-bot" />
                  <span className="boarding-dot" aria-hidden="true" />
                  <div><h3 className="text-2xl">{s.title}</h3><p className="glass-muted mt-1.5 text-[1.05rem] leading-relaxed">{s.text}</p></div>
                </li>
              ))}
            </ol>
          </section>

          <section className="boarding-in grid items-center gap-10 py-12 md:py-20 lg:grid-cols-2 lg:gap-16" aria-labelledby="round">
            <div>
              <h2 id="round" className="text-4xl leading-[1.05] md:text-5xl">O round termina com cada leito organizado</h2>
              <p className="glass-muted mt-5 max-w-[36rem] text-lg leading-relaxed">Grave a discussão ou envie o áudio. Cada paciente sai com meta, condutas e pendências, com responsável quando alguém disse quem faz. O que não foi falado aparece como não discutido.</p>
              <dl className="mt-8 flex flex-wrap gap-x-12 gap-y-5">
                <div><dd className="text-5xl font-bold tracking-tight">{BOARDING.roundMonthlyMinutes} min</dd><dt className="glass-muted mt-1">por mês, o mesmo que 5 rounds de 1 hora</dt></div>
                <div><dd className="text-5xl font-bold tracking-tight">{BOARDING.roundDailyMinutes} min</dd><dt className="glass-muted mt-1">por dia, no máximo</dt></div>
              </dl>
            </div>
            <RoundExample />
          </section>

          <section className="boarding-in py-12 md:py-20" aria-labelledby="painel">
            <h2 id="painel" className="text-4xl leading-[1.05] md:text-5xl">Doze assistentes na plataforma</h2>
            <ul className="boarding-board glass-flat">
              {ALL_ASSISTANTS.map((a) => (
                <li key={a.slug}><a.icon className="h-5 w-5 shrink-0" strokeWidth={1.8} aria-hidden="true" /><span className="text-lg font-semibold">{a.title}</span><span className="glass-muted">{a.description}</span></li>
              ))}
            </ul>
          </section>

          <section className="boarding-in py-12 md:py-20" aria-labelledby="planos">
            <h2 id="planos" className="text-4xl leading-[1.05] md:text-5xl">Quatro planos na mesma linha</h2>
            <p className="glass-muted mt-4 max-w-[40rem] text-lg leading-relaxed">Boarding, Express e First trazem a MedStation inteira. O que muda é o tempo de Round.</p>
            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:mt-10 xl:grid-cols-4">
              {PLAN_LINE.map((p, i) => (
                <li key={p.name} className="pass pass-v">
                  <div className="pass-body flex-1">
                    <h3 className="text-3xl">{p.name}</h3>
                    <p className="glass-muted mt-1.5 leading-snug xl:min-h-[2.75rem]">{p.who}</p>
                    <dl className="mt-5 grid grid-cols-2 gap-x-4">
                      <div><dt>Round por mês</dt><dd>{p.month}</dd></div>
                      {p.day && <div><dt>Por dia</dt><dd>{p.day}</dd></div>}
                    </dl>
                  </div>
                  <div className="pass-stub">
                    <p className="min-h-[3.4rem]"><span className="block text-[1.75rem] font-bold leading-none tracking-tight">{p.price ?? "Sob medida"}</span><span className="glass-muted text-base">{p.price ? "por mês" : "valor a definir"}</span></p>
                    {i === 0
                      ? <button type="button" onClick={() => void board("monthly", "planos")} disabled={busy} className="glass-cta flex h-12 w-full items-center justify-center gap-2 rounded-full font-semibold">Embarcar <ArrowRight className="h-5 w-5" aria-hidden="true" /></button>
                      : <p className="glass-in flex h-12 items-center justify-center rounded-full font-semibold">Em breve</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>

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

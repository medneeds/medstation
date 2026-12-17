import { lazy } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { DeferredIdle } from "@/components/DeferredSection";
import { GlassBackdrop } from "@/components/glass/GlassBackdrop";
import { AssistantsSection, LineSection } from "@/components/landing/SalesSections";
import { TimeQuiz } from "@/components/landing/TimeQuiz";
import { LogoMark } from "@/components/LogoMark";
import { Robot, type RobotScene } from "@/components/Robot";
import { Seo } from "@/components/Seo";
import { SiteFooter } from "@/components/SiteFooter";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Wordmark } from "@/components/Wordmark";
import { useReferralCapture } from "@/hooks/useReferralCapture";
import { trackCtaClick } from "@/lib/analytics";
import { boardingPrice } from "@/lib/boarding";
import type { GlassTone } from "@/lib/navigation";

const ConciergeFab = lazy(() => import("@/components/ConciergeFab").then((m) => ({ default: m.ConciergeFab })));
const TRIAL = "/auth?aba=teste";

const PATHS: { id: string; title: string; text: string; to: string; tone: GlassTone; scenes: RobotScene[]; main?: boolean }[] = [
  { id: "dentro", title: "Testar 7 dias", text: "Tudo liberado, sem cartão.", to: TRIAL, tone: "verde", scenes: ["acena", "anda"], main: true },
  { id: "testar", title: "Ver um exemplo", text: "Escolha uma tarefa e veja o resultado.", to: "#quiz", tone: "azul", scenes: ["tablet", "pensa"] },
  { id: "assinar", title: "Assinar agora", text: `${boardingPrice("monthly")} por mês, com 7 dias de garantia.`, to: "/pricing", tone: "ambar", scenes: ["notebook", "tablet"] },
];

/** Porta de entrada para quem chega por link ou indicação: três caminhos e o quiz. */
export default function Comecar() {
  useReferralCapture();
  const track = (cta: string, destination: string) => trackCtaClick({ cta, section: "entrada", destination });
  const trial = (cta: string) => { track(cta, TRIAL); window.location.href = TRIAL; };

  return (
    <div className="glass-scope boarding sales relative min-h-dvh overflow-x-clip">
      <Seo path="/" title="MedStation: por onde começar" description="Teste 7 dias sem cartão, veja um exemplo com a tarefa que mais toma o seu tempo ou assine a MedStation." />
      <GlassBackdrop />
      <div className="relative z-10">
        <header className="boarding-in flex h-20 items-center justify-between gap-3">
          <Link to="/" aria-label="MedStation, página inicial" className="flex min-h-11 items-center gap-2.5"><LogoMark className="h-9 w-9" /><Wordmark className="h-[1.35rem]" /></Link>
          <div className="flex items-center gap-2">
            <Link to="/auth" onClick={() => track("entrar_header", "/auth")} className="glass flex h-11 items-center rounded-full px-5 font-semibold">Entrar</Link>
            <div className="glass hidden rounded-full sm:block [&_button]:h-11 [&_button]:w-11 [&_button]:rounded-full"><ThemeToggle /></div>
          </div>
        </header>
        <main>
          <section className="boarding-in pb-12 pt-4 md:pb-16 md:pt-8">
            <h1 className="max-w-[16ch] text-[2.6rem] leading-[1.02] sm:text-6xl xl:text-7xl">Por onde você quer começar?</h1>
            <p className="glass-muted mt-5 max-w-[38rem] text-lg leading-relaxed md:text-xl">A MedStation tira das suas costas o trabalho burocrático e repetitivo da rotina médica: escreve, lê exames, consulta doses e organiza a visita. Você revisa e decide.</p>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {PATHS.map((p) => (
                <li key={p.id} data-tone={p.tone}>
                  <a href={p.to} onClick={() => track(`entrada_${p.id}`, p.to)} className="glass glass-lift flex h-full items-center gap-4 rounded-[2rem] p-4 md:flex-col md:items-start md:p-6">
                    <Robot tone={p.tone} scenes={p.scenes} className="h-24 w-24 shrink-0 md:h-40 md:w-40" />
                    <span className="min-w-0 flex-1"><span className="block text-2xl font-semibold tracking-tight">{p.title}</span><span className="glass-muted mt-1 block text-[1.05rem] leading-snug">{p.text}</span></span>
                    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full md:w-full ${p.main ? "glass-cta" : "glass-in"}`}><ArrowRight className="h-5 w-5" aria-hidden="true" /></span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
          <TimeQuiz section="entrada" onPrimary={() => trial("entrada_quiz")} />
          <LineSection />
          <AssistantsSection />
          <section className="boarding-in flex flex-col items-center pb-20 pt-6 text-center md:pb-28">
            <h2 className="max-w-[18ch] text-4xl leading-[1.05] md:text-6xl">Embarque leve. A papelada é com a gente.</h2>
            <button type="button" onClick={() => trial("entrada_final")} className="glass-cta mt-7 inline-flex h-14 items-center gap-2 rounded-full px-8 text-lg font-semibold">Testar 7 dias grátis <ArrowRight className="h-5 w-5" aria-hidden="true" /></button>
          </section>
        </main>
        <SiteFooter className="text-sm" />
      </div>
      <div className="hidden md:block"><DeferredIdle delayMs={2500}><ConciergeFab /></DeferredIdle></div>
    </div>
  );
}

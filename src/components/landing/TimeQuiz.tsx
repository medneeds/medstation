import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Eye, Loader2 } from "lucide-react";
import { Robot } from "@/components/Robot";
import { trackCtaClick } from "@/lib/analytics";
import { QUIZ_CASES, type QuizCase } from "@/lib/quizCases";
import { cn } from "@/lib/utils";

const WORK_MS = 1100;
const still = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function Given({ c }: { c: QuizCase }) {
  const [all, setAll] = useState(false);
  return (
    <div className="glass-in rounded-[1.75rem] p-5 md:p-6">
      <h3 className="text-xl">{c.given}</h3>
      {c.image && (
        <figure className="mt-4">
          <img src={c.image.src} alt={c.image.alt} width={900} height={671} className="w-full rounded-2xl" />
          <figcaption className="glass-muted mt-2 text-sm leading-snug">{c.image.credit}</figcaption>
        </figure>
      )}
      {c.raw && <p className={cn("mt-3 text-[1.05rem] leading-relaxed", !all && "quiz-clamp")}>{c.raw}</p>}
      {c.raw && c.raw.length > 180 && !all && <button type="button" onClick={() => setAll(true)} className="mt-1 min-h-11 font-semibold underline underline-offset-4 md:hidden">Ver o texto todo</button>}
    </div>
  );
}

function Got({ c, busy, onPrimary, primary }: { c: QuizCase; busy: boolean; onPrimary: () => void; primary: string }) {
  return (
    <div className="glass rounded-[1.75rem] p-5 md:p-6" aria-live="polite" aria-busy={busy}>
      <h3 className="text-xl">{c.got}</h3>
      {busy ? (
        <p className="glass-muted flex min-h-40 items-center justify-center gap-2.5 text-lg"><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> {c.assistant} está organizando</p>
      ) : (
        <>
          <dl className="mt-4 space-y-4">
            {c.out.map((s, i) => (
              <div key={s.title} className="quiz-in" style={{ animationDelay: `${i * 110}ms` }}>
                <dt className="!text-base font-semibold !text-foreground">{s.title}</dt>
                <dd className="mt-0.5 text-[1.05rem] leading-relaxed">
                  {Array.isArray(s.text) ? <ul className="list-disc space-y-0.5 pl-5">{s.text.map((t) => <li key={t}>{t}</li>)}</ul> : s.text}
                </dd>
              </div>
            ))}
          </dl>
          {c.check && <p className="quiz-in glass-in mt-5 flex gap-2.5 rounded-2xl p-4 leading-snug" style={{ animationDelay: `${c.out.length * 110}ms` }}><Eye className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /><span><strong className="font-semibold">Para você conferir:</strong> {c.check}</span></p>}
          <button type="button" onClick={onPrimary} className="glass-cta mt-5 flex min-h-[3.25rem] w-full items-center justify-center gap-2 rounded-full px-5 text-lg font-semibold">{primary} <ArrowRight className="h-5 w-5" aria-hidden="true" /></button>
        </>
      )}
    </div>
  );
}

/** Quiz de venda: a pessoa diz o que toma o tempo dela e vê essa tarefa resolvida. Conteúdo em lib/quizCases.ts. */
export function TimeQuiz({ section, primary = "Testar com um caso meu", onPrimary }: { section: string; primary?: string; onPrimary: () => void }) {
  const [id, setId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const ask = useRef<HTMLHeadingElement>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const scrollTo = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: still() ? "auto" : "smooth", block: "start" });

  const pick = (next: string) => {
    trackCtaClick({ cta: `quiz_${next}`, section, destination: "quiz" });
    window.clearTimeout(timer.current);
    setId(next);
    setSeen((s) => (s.includes(next) ? s : [...s, next]));
    const quick = still();
    setBusy(!quick);
    if (!quick) timer.current = window.setTimeout(() => setBusy(false), WORK_MS);
    // Empilhado (telefone e tablet), o resultado fica abaixo das opções: leva a pessoa até ele.
    if (window.innerWidth < 1024) window.requestAnimationFrame(() => scrollTo(stage.current));
  };
  const c = QUIZ_CASES.find((q) => q.id === id);

  return (
    <section className="boarding-in py-12 md:py-20" aria-labelledby="quiz">
      <h2 id="quiz" ref={ask} className="max-w-[20ch] scroll-mt-6 text-4xl leading-[1.05] md:text-5xl">O que mais toma o seu tempo?</h2>
      <p className="glass-muted mt-4 max-w-[36rem] text-lg leading-relaxed">Escolha uma tarefa e veja como ela fica com a MedStation.</p>
      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-8">
        <div role="group" aria-label="Tarefas" className="grid grid-cols-2 gap-2.5 lg:sticky lg:top-6 lg:grid-cols-1">
          {QUIZ_CASES.map((q) => (
            <button key={q.id} type="button" aria-pressed={q.id === id} onClick={() => pick(q.id)}
              className={cn("flex min-h-[4.5rem] items-center gap-3 rounded-[1.4rem] px-4 py-3 text-left text-[1.05rem] font-semibold leading-tight lg:min-h-[3.75rem]", q.id === id ? "glass-cta" : "glass glass-lift")}>
              <q.icon className="h-5 w-5 shrink-0" aria-hidden="true" /><span className="min-w-0 flex-1">{q.task}</span>
              {seen.includes(q.id) && q.id !== id && <Check className="h-[18px] w-[18px] shrink-0" aria-label="já vista" />}
            </button>
          ))}
        </div>
        <div ref={stage} className="scroll-mt-4">
          {c ? (
            <>
              <div key={c.id} className="grid items-start gap-4 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)]"><Given c={c} /><Got c={c} busy={busy} onPrimary={onPrimary} primary={primary} /></div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
                <p className="glass-muted text-sm">Exemplo fictício e ilustrativo. A decisão é sempre sua.</p>
                <button type="button" onClick={() => scrollTo(ask.current)} className="min-h-11 font-semibold underline underline-offset-4 lg:hidden">Escolher outra tarefa</button>
              </div>
            </>
          ) : (
            <div className="glass-flat hidden min-h-[28rem] flex-col items-center justify-center rounded-[2rem] p-8 text-center lg:flex">
              <Robot scenes={["pensa", "notebook"]} className="h-52 w-52" />
              <p className="mt-2 max-w-[22ch] text-2xl font-semibold leading-snug">Conte o que pesa na sua rotina. Eu mostro como fica.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

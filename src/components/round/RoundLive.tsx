import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Circle, Loader2, Pause, Play, Square, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { briefings, setTaskDone, type Briefing } from "@/lib/round/data";
import { dismissSuggestion, finishRound, goToBed, micLevel, pauseRound, resumeRound, useRound } from "@/lib/round/engine";
import { countdownSeconds, formatClock } from "@/lib/wardRound";
import { cn } from "@/lib/utils";

function Meter({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let id = 0;
    const loop = () => { if (ref.current) ref.current.style.setProperty("--n", String(paused ? 0 : micLevel())); id = requestAnimationFrame(loop); };
    loop();
    return () => cancelAnimationFrame(id);
  }, [paused]);
  return <span ref={ref} className="round-meter" aria-hidden="true">{[0.5, 0.8, 1, 0.75, 0.45].map((h, i) => <i key={i} style={{ "--h": h } as React.CSSProperties} />)}</span>;
}

/** Condução do round: leito atual em destaque, fala ao vivo e troca em um toque. */
export function RoundLive() {
  const r = useRound();
  const [brief, setBrief] = useState<Record<string, Briefing>>({});
  const [ask, setAsk] = useState(false);
  const ids = r.beds.map((b) => b.admissionId).join();
  useEffect(() => { if (ids) void briefings(ids.split(","), r.sessionId).then(setBrief); }, [ids, r.sessionId]);

  const at = r.beds.findIndex((b) => b.admissionId === r.current);
  const bed = r.beds[at];
  const seen = useMemo(() => new Set(r.marks.map((m) => m.admissionId)), [r.marks]);
  const next = r.beds.slice(at + 1).find((b) => !seen.has(b.admissionId)) ?? r.beds.find((b) => !seen.has(b.admissionId));
  const hint = r.suggestion ? r.beds.find((b) => b.admissionId === r.suggestion) : null;
  const lines = r.captions.filter((c) => c.admissionId === r.current);
  const left = countdownSeconds(r.elapsed, r.max);
  const b = bed ? brief[bed.admissionId] : undefined;

  const endRef = useRef<HTMLDivElement>(null), railRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = endRef.current?.parentElement; if (el) el.scrollTop = el.scrollHeight; }, [lines.length, r.partial, r.current]);
  useEffect(() => { railRef.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [r.current]);
  useEffect(() => { if (!r.suggestion) return; const id = setTimeout(dismissSuggestion, 15000); return () => clearTimeout(id); }, [r.suggestion]);

  const toggle = async () => { if (r.paused) { const e = await resumeRound(); if (e) toast.error(e); } else pauseRound(); };
  const tick = async (taskId: string) => {
    if (!bed || !b) return;
    const task = b.tasks.find((t) => t.id === taskId);
    const tasks = await setTaskDone(b.itemId, taskId, !task?.done);
    if (tasks) setBrief((m) => ({ ...m, [bed.admissionId]: { ...b, tasks } })); else toast.error("Não consegui salvar agora.");
  };

  return (
    <div className="round-live mx-auto w-full max-w-6xl">
      <nav ref={railRef} aria-label="Leitos do round" className="round-rail">
        {r.beds.map((x) => {
          const now = x.admissionId === r.current;
          return (
            <button key={x.admissionId} type="button" onClick={() => goToBed(x.admissionId)} aria-current={now || undefined} aria-label={`Leito ${x.bed}, ${x.name}${now ? ", em discussão" : seen.has(x.admissionId) ? ", já discutido" : ""}`}
              className={cn("flex min-h-12 shrink-0 items-center gap-2.5 rounded-2xl px-2.5 text-left", now ? "glass-cta" : "side-row")}>
              <span className="min-w-8 text-center text-lg font-bold">{x.bed}</span>
              <span className="hidden min-w-0 flex-1 truncate text-sm font-medium lg:block">{x.name}</span>
              {!now && (seen.has(x.admissionId) ? <Check className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" /> : <Circle className="h-3 w-3 shrink-0 opacity-40" aria-hidden="true" />)}
            </button>
          );
        })}
      </nav>

      <section className="round-stage glass rounded-[1.9rem]" aria-live="off">
        {bed && (
          <div className="shrink-0 px-5 pt-5 md:px-7 md:pt-6">
            <div className="flex items-end gap-4">
              <h1 className="text-[3.4rem] font-bold leading-[0.85] tracking-tight md:text-7xl"><span className="glass-muted mb-1.5 block text-sm font-medium tracking-normal">Leito</span>{bed.bed}</h1>
              <div className="min-w-0 flex-1 pb-0.5">
                <p className="truncate text-xl font-semibold md:text-2xl">{bed.name}</p>
                <p className="glass-muted line-clamp-2 text-sm leading-snug md:text-base">{bed.unit}, D{bed.day}{bed.diagnosis ? `, ${bed.diagnosis}` : ""}</p>
              </div>
            </div>
            {b && (b.goal || b.open.length > 0) && (
              <div className="glass-in mt-4 max-h-40 overflow-y-auto rounded-2xl p-3.5 text-[0.95rem]">
                <p className="glass-muted text-sm">Do round de {b.date.split("-").reverse().slice(0, 2).join("/")}{b.goal ? `: ${b.goal}` : ""}</p>
                {b.tasks.filter((t) => b.open.some((o) => o.id === t.id)).map((t) => (
                  <button key={t.id} type="button" role="checkbox" aria-checked={t.done} onClick={() => void tick(t.id)} className="flex min-h-10 w-full items-center gap-2.5 text-left">
                    <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-md", t.done ? "glass-cta" : "ring-2 ring-inset ring-current opacity-60")}>{t.done && <Check className="h-3.5 w-3.5" aria-hidden="true" />}</span>
                    <span className={cn(t.done && "line-through opacity-60")}>{t.text}{t.who ? `, ${t.who}` : ""}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 md:px-7">
          {lines.length === 0 && !r.partial && (
            <p className="glass-muted max-w-[46ch] leading-relaxed">{r.paused ? "Pausado. Nada está sendo gravado." : r.live === "off" ? "Gravando. O texto ao vivo está indisponível agora; a transcrição completa sai quando você encerrar." : "Pode falar. O que for dito deste leito aparece aqui."}</p>
          )}
          <div className="space-y-2.5 text-[1.05rem] leading-relaxed md:text-lg">
            {lines.map((c) => <p key={c.id} className="text-pretty">{c.text}</p>)}
            {r.partial && <p className="opacity-65">{r.partial}</p>}
          </div>
          <div ref={endRef} />
        </div>
        {hint && (
          <div role="status" className="mx-3 mb-3 flex items-center gap-2 rounded-2xl bg-[color:var(--work-warn)] p-2 pl-4 motion-safe:animate-fade-in">
            <span className="min-w-0 flex-1 truncate font-medium">Ouvi "leito {hint.bed}". Mudar?</span>
            <button type="button" onClick={() => goToBed(hint.admissionId)} className="glass-cta h-11 rounded-full px-4 text-sm font-semibold">Ir para {hint.bed}</button>
            <button type="button" onClick={dismissSuggestion} aria-label="Continuar neste leito" className="grid h-11 w-11 place-items-center rounded-full"><X className="h-4 w-4" /></button>
          </div>
        )}
      </section>

      <div className="round-dock round-dock-live">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Meter paused={r.paused} />
          <div className="min-w-0">
            <p className="text-2xl font-bold tabular-nums leading-none">{formatClock(r.elapsed)}</p>
            <p className={cn("mt-1 truncate text-xs", r.message && "font-semibold")} role="status">
              {r.message || (r.paused ? "Pausado" : left !== null ? `Encerra em ${formatClock(left)}` : r.parts.some((p) => p.status === "error") ? <><TriangleAlert className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />Sem conexão, guardando no aparelho</> : r.live === "on" ? "Gravando e transcrevendo" : r.live === "connecting" ? "Gravando" : "Gravando, texto no final")}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => void toggle()} aria-label={r.paused ? "Continuar gravação" : "Pausar gravação"} className="glass grid h-12 w-12 place-items-center rounded-full">{r.paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}</button>
          <button type="button" onClick={() => setAsk(true)} aria-label="Encerrar round" className={cn("flex h-12 items-center justify-center gap-2 rounded-full text-sm font-semibold", next ? "glass w-12 md:w-auto md:px-5" : "glass-cta px-5")}><Square className="h-4 w-4" aria-hidden="true" /><span className={cn(next && "max-md:hidden")}>Encerrar</span></button>
          {next && <button type="button" onClick={() => goToBed(next.admissionId)} className="glass-cta flex h-12 items-center gap-2 whitespace-nowrap rounded-full px-5 font-semibold">Leito {next.bed} <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" /></button>}
        </div>
      </div>

      <AlertDialog open={ask} onOpenChange={setAsk}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-[1.75rem] p-6 sm:rounded-[1.75rem]">
          <AlertDialogHeader className="text-left sm:text-left">
            <AlertDialogTitle className="text-xl">Encerrar o round?</AlertDialogTitle>
            <AlertDialogDescription className="text-base leading-relaxed">{next ? `Ainda não marcados: ${r.beds.filter((x) => !seen.has(x.admissionId)).map((x) => x.bed).join(", ")}. ` : "Todos os leitos passaram. "}Depois de encerrar, a gravação não continua.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-2 gap-2 sm:space-x-0">
            <AlertDialogCancel className="mt-0 h-12 rounded-full px-6">Continuar round</AlertDialogCancel>
            <AlertDialogAction onClick={() => void finishRound()} className="glass-cta h-12 rounded-full px-6">Encerrar e organizar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {r.phase === "starting" && <Loader2 className="sr-only" />}
    </div>
  );
}

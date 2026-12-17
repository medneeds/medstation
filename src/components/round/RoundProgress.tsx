import { Check, Loader2, RotateCcw } from "lucide-react";
import { Robot } from "@/components/Robot";
import { leaveRound, organize, retryParts, useRound } from "@/lib/round/engine";
import { formatClock } from "@/lib/wardRound";
import { cn } from "@/lib/utils";

/** Entre encerrar e ver o resultado: envio, transcrição e organização. */
export function RoundProgress() {
  const r = useRound();
  const done = r.parts.filter((p) => p.status === "done").length;
  const total = Math.max(r.total, r.parts.length);
  const broken = r.parts.filter((p) => p.status === "error").length;
  const stuck = r.phase === "stuck";
  const steps = [
    { label: r.source === "upload" ? "Áudio aberto" : "Gravação encerrada", state: r.phase === "starting" ? "now" : "done" },
    { label: total > 1 ? `Transcrevendo, ${done} de ${total} partes` : "Transcrevendo", state: r.phase === "organizing" || (stuck && !broken) ? "done" : r.phase === "sending" || broken ? "now" : "next" },
    { label: "Organizando por leito", state: r.phase === "organizing" || (stuck && !broken) ? "now" : "next" },
  ];
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-lg flex-col items-center justify-center text-center">
      <Robot tone="verde" scenes={stuck ? ["pensa"] : ["notebook", "pensa", "tablet"]} className="h-40 w-40" />
      <h1 className="mt-3 text-balance text-3xl md:text-4xl">{stuck ? "Falta um passo" : "Organizando seu round"}</h1>
      <p className="glass-muted mt-2 max-w-[42ch] leading-relaxed" role="status">{r.message || `${formatClock(r.elapsed)} de discussão. Você pode usar outras telas enquanto isso, sem fechar a MedStation.`}</p>
      <ol className="glass mt-6 w-full space-y-1 rounded-[1.75rem] p-4 text-left">
        {steps.map((s) => (
          <li key={s.label} className={cn("flex min-h-11 items-center gap-3 px-2", s.state === "next" && "opacity-55", s.state === "now" && "font-semibold")}>
            <span className={cn("grid h-7 w-7 place-items-center rounded-full", s.state === "done" ? "glass-cta" : "glass-in")}>{s.state === "done" ? <Check className="h-4 w-4" /> : s.state === "now" && !stuck ? <Loader2 className="h-4 w-4 animate-spin" /> : null}</span>{s.label}
          </li>
        ))}
      </ol>
      {stuck && (
        <div className="mt-5 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
          <button type="button" onClick={() => void (broken ? retryParts() : organize())} className="glass-cta flex h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold"><RotateCcw className="h-4 w-4" /> Tentar de novo</button>
          {broken > 0 && done > 0 && <button type="button" onClick={() => void organize()} className="glass h-12 rounded-full px-6 font-semibold">Organizar com o que já tenho</button>}
          <button type="button" onClick={() => void leaveRound()} className="side-row h-12 rounded-full px-5 font-semibold">Deixar para depois</button>
        </div>
      )}
    </div>
  );
}

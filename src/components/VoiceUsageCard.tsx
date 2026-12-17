import { Loader2 } from "lucide-react";
import { useVoiceAllowance, voiceTime } from "@/lib/voiceAllowance";
import { cn } from "@/lib/utils";

function Bar({ name, used, limit, note }: { name: string; used: number; limit: number; note?: string }) {
  const part = Math.min(100, (used / limit) * 100), low = part >= 80;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-lg">{name}</h3>
        <p><strong className="font-semibold">{voiceTime(used)}</strong> <span className="glass-muted">de {voiceTime(limit)}</span></p>
      </div>
      <div role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part)} className="mt-2 h-2.5 overflow-hidden rounded-full bg-[color:var(--glass-line)]">
        <div className={cn("h-full rounded-full", low ? "bg-[color:var(--work-warn-ink)]" : "bg-primary")} style={{ width: `${part ? Math.max(2, part) : 0}%` }} />
      </div>
      {note && <p className="glass-muted mt-1.5 text-sm">{note}</p>}
    </div>
  );
}

/** Uso de voz do mês (Modo Escuta e Round), na tela Assinatura. */
export function VoiceUsageCard({ className }: { className?: string }) {
  const { allowance: a, loading } = useVoiceAllowance();
  if (loading) return <div role="status" className={cn("glass flex min-h-32 items-center justify-center gap-2 rounded-[2rem] p-8", className)}><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Conferindo seu tempo de voz...</div>;
  if (!a) return null;
  return (
    <section aria-labelledby="uso-voz" className={cn("glass rounded-[2rem] p-6 md:p-8", className)}>
      <h2 id="uso-voz" className="text-2xl md:text-3xl">Tempo de voz</h2>
      {a.unlimited || !a.limits ? (
        <p className="mt-2 leading-relaxed">Sua conta grava no Modo Escuta e no Round sem limite de horas.</p>
      ) : (
        <>
          <div className="mt-5 space-y-6">
            <Bar name="Modo Escuta e Round" used={a.used.voice} limit={a.limits.voiceMonth} />
            <Bar name="Só o Round" used={a.used.round} limit={a.limits.roundMonth} note={`Até ${voiceTime(a.limits.roundDay)} por dia. Hoje você usou ${voiceTime(a.used.roundToday)}.`} />
          </div>
          <p className="glass-muted mt-6 leading-relaxed">
            {a.renews ? `Tudo renova em ${a.renews.slice(8, 10)}/${a.renews.slice(5, 7)} e não acumula.` : "Vale para todo o período de teste."} Uma gravação em andamento nunca é cortada pelo limite do mês no Modo Escuta.
          </p>
        </>
      )}
    </section>
  );
}

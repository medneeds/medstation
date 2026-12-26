import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Clock, PlayCircle, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { useIsMobile } from "@/hooks/use-mobile";
import { COPILOT_FEATURES } from "../../supabase/functions/copilot-chat/catalog";
import { TUTORIALS, loadSeen, markSeen, posterSrc, tutorialCoverage, videoSrc, watchedEnough, type Tutorial } from "@/lib/tutorials";

const featureName = (id: string) => COPILOT_FEATURES.find(f => f.id === id)?.name ?? id;
const featureRoute = (id: string) => COPILOT_FEATURES.find(f => f.id === id)?.route;
const duration = (s?: number) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : null);

export default function Tutoriais() {
  const navigate = useNavigate();
  const stories = useIsMobile();
  const [seen, setSeen] = useState<string[]>(() => loadSeen());
  const [open, setOpen] = useState<Tutorial | null>(null);
  const published = TUTORIALS.filter(t => t.published);
  const coverage = useMemo(() => tutorialCoverage(), []);
  const seenCount = published.filter(t => seen.includes(t.id)).length;

  return <main className="glass-work mx-auto w-full max-w-5xl space-y-6 px-4 pb-10 pt-4 md:px-6">
    <header>
      <p className="label-mono mb-2">MedStation · Aprenda</p>
      <h1 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">Tutoriais em vídeo</h1>
      <p className="mt-1 text-sm text-muted-foreground">Vídeos de cerca de um minuto, um recurso por vez, com casos fictícios.</p>
    </header>

    <section className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
      <div>
        <p className="text-xs text-muted-foreground">Seus vídeos</p>
        <p className="text-lg font-semibold">{seenCount} de {published.length || TUTORIALS.length} assistidos</p>
        <Progress className="mt-2" value={published.length ? (seenCount / published.length) * 100 : 0} />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">A plataforma em vídeo</p>
        <p className="text-lg font-semibold">{coverage.covered} de {coverage.total} recursos mostrados</p>
        <Progress className="mt-2" value={(coverage.covered / coverage.total) * 100} />
      </div>
    </section>

    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {TUTORIALS.map(t => {
        const done = seen.includes(t.id);
        return <article key={t.id} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <button type="button" disabled={!t.published} onClick={() => setOpen(t)} aria-label={`Assistir: ${t.title}`}
            className="group relative aspect-video w-full bg-muted disabled:cursor-default">
            {t.published && <img src={posterSrc(t)} alt="" loading="lazy" className="h-full w-full object-cover" />}
            <span className="absolute inset-0 grid place-items-center">
              {t.published
                ? <PlayCircle className="h-12 w-12 text-primary drop-shadow transition-transform group-hover:scale-110" />
                : <span className="rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground">Em breve</span>}
            </span>
            {done && <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-2xs font-medium text-primary"><CheckCircle2 className="h-3 w-3" /> Visto</span>}
          </button>
          <div className="flex flex-1 flex-col gap-2 p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-semibold">{t.title}</h2>
              {duration(t.seconds) && <span className="flex items-center gap-1 text-2xs text-muted-foreground"><Clock className="h-3 w-3" />{duration(t.seconds)}</span>}
            </div>
            <p className="text-sm text-muted-foreground">{t.summary}</p>
            <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
              {t.features.map(f => { const r = featureRoute(f); return r
                ? <button key={f} type="button" onClick={() => navigate(r)} className="rounded-full border border-border px-2.5 py-1 text-2xs hover:border-primary/40 hover:text-primary">Abrir {featureName(f)}</button>
                : null; })}
            </div>
          </div>
        </article>;
      })}
    </section>

    {coverage.missing.length > 0 && <section className="space-y-2">
      <h2 className="label-mono">Ainda sem vídeo: conheça direto</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        {coverage.missing.map(f => <button key={f.id} type="button" onClick={() => f.route && navigate(f.route)}
          className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-3 text-left hover:border-primary/40">
          <span className="min-w-0"><span className="block text-sm font-medium">{f.name}</span><span className="block text-xs text-muted-foreground">{f.what}</span></span>
          <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        </button>)}
      </div>
    </section>}

    <Dialog open={!!open} onOpenChange={v => !v && setOpen(null)}>
      <DialogContent className={stories ? "max-w-[min(92vw,420px)] p-2" : "max-w-4xl p-2"}>
        <DialogTitle className="sr-only">{open?.title}</DialogTitle>
        <DialogDescription className="sr-only">{open?.summary}</DialogDescription>
        {open && <video key={`${open.id}-${stories}`} src={videoSrc(open, stories)} poster={stories ? undefined : posterSrc(open)} controls autoPlay playsInline preload="metadata"
          className={stories ? "aspect-[9/16] w-full rounded-lg bg-black" : "aspect-video w-full rounded-lg bg-black"}
          onTimeUpdate={e => { const v = e.currentTarget; if (!seen.includes(open.id) && watchedEnough(v.currentTime, v.duration)) setSeen(markSeen(open.id)); }}
          onEnded={() => setSeen(markSeen(open.id))} />}
      </DialogContent>
    </Dialog>
  </main>;
}

import { useMemo, useRef, useState } from "react";
import { ArrowLeft, FlaskConical, CircleAlert, Check, X, Loader2, Play, Square, RotateCcw, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OPTION_LABELS, PILOT_CASES, PILOT_CATEGORIES, PILOT_MODELS, PILOT_VERSION, type PilotCategory, type PilotModel } from "../../../supabase/functions/studio-chat/pilot";
import type { ClinicalPilotStatus } from "@/lib/clinicalPilotAccess";
import { byCategory, labQueue, loadLastRun, saveLastRun, summarizeLab, type LabResult, type LabRun } from "@/lib/clinicalLab";

const label = (o: string) => OPTION_LABELS[o] ?? o;
const modelLabel = (id: PilotModel) => PILOT_MODELS.find(m => m.id === id)?.label ?? id;
const caseOf = (id: string) => PILOT_CASES.find(c => c.id === id);
const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)}%`);
const num = (x: number, digits: number) => x.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Uma chamada da bateria. Nunca lança: falha vira resultado "falha" e não conta como erro do modelo. */
async function runOne(caseId: string, pilotModel: PilotModel): Promise<LabResult> {
  try {
    const { data, error } = await supabase.functions.invoke("studio-chat", { body: { pilot: true, confirmed: true, caseId, pilotModel } });
    if (error) {
      let body: { error?: unknown; format?: unknown } | null = null;
      try { body = await error.context?.json(); } catch { /* corpo ilegível */ }
      if (body?.format === true) return { caseId, pilotModel, outcome: "formato", message: "Resposta fora do formato pedido." };
      return { caseId, pilotModel, outcome: "falha", message: typeof body?.error === "string" ? body.error : "Modelo indisponível." };
    }
    if (!data || data.caseId !== caseId || data.pilotModel !== pilotModel || typeof data.matches !== "boolean" || !Array.isArray(data.selected)) {
      return { caseId, pilotModel, outcome: "falha", message: "Resultado inválido." };
    }
    return { caseId, pilotModel, outcome: data.matches ? "acerto" : "erro", selected: data.selected, model: data.model, latencyMs: data.latencyMs, costUsd: data.costUsd };
  } catch {
    return { caseId, pilotModel, outcome: "falha", message: "Falha de conexão." };
  }
}

export function ClinicalPilot({ status, onClose }: { status: ClinicalPilotStatus; onClose: () => void }) {
  const ready = PILOT_MODELS.filter(m => status.models[m.id] === "configured").map(m => m.id);
  const [models, setModels] = useState<PilotModel[]>(ready);
  const [category, setCategory] = useState<PilotCategory | "todas">("todas");
  const [confirmed, setConfirmed] = useState(false);
  const [run, setRun] = useState<LabRun | null>(() => loadLastRun());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const stop = useRef(false);
  const busy = progress !== null;
  const queue = useMemo(() => labQueue(models, category), [models, category]);

  const runModels = useMemo(() => (run ? PILOT_MODELS.map(m => m.id).filter(id => run.results.some(r => r.pilotModel === id)) : []), [run]);
  const summary = useMemo(() => (run ? summarizeLab(run.results, runModels) : []), [run, runModels]);
  const categories = useMemo(() => (run ? byCategory(run.results, runModels) : []), [run, runModels]);
  const wrong = run?.results.filter(r => r.outcome !== "acerto") ?? [];

  async function execute(items: { caseId: string; pilotModel: PilotModel }[], base: LabResult[]) {
    if (!confirmed || busy || !items.length) return;
    stop.current = false;
    const results = [...base];
    const startedAt = run && base.length ? run.startedAt : new Date().toISOString();
    setProgress({ done: 0, total: items.length });
    // Um caso por vez; os modelos do caso em paralelo. O MedGemma roda numa CPU e recebe uma chamada por vez.
    const byCase = new Map<string, PilotModel[]>();
    for (const it of items) byCase.set(it.caseId, [...(byCase.get(it.caseId) ?? []), it.pilotModel]);
    let done = 0;
    for (const [caseId, ms] of byCase) {
      if (stop.current) break;
      const got = await Promise.all(ms.map(m => runOne(caseId, m)));
      for (const r of got) {
        const i = results.findIndex(x => x.caseId === r.caseId && x.pilotModel === r.pilotModel);
        if (i >= 0) results[i] = r; else results.push(r);
      }
      done += ms.length;
      const next = { pilotVersion: PILOT_VERSION, startedAt, results: [...results] };
      setRun(next); saveLastRun(next);
      setProgress({ done, total: items.length });
    }
    setProgress(null);
  }

  function download() {
    if (!run) return;
    const blob = new Blob([JSON.stringify(run, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `clinical-lab-${run.startedAt.slice(0, 16).replace(/[:T]/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const failed = run?.results.filter(r => r.outcome === "falha").map(r => ({ caseId: r.caseId, pilotModel: r.pilotModel })) ?? [];

  return <section className="flex min-h-0 flex-col gap-5 pb-6" aria-label="Clinical Lab">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold">Clinical Lab</span>
        <span className="rounded-full border border-primary/40 bg-primary/10 px-1.5 py-px text-[9px] font-semibold tracking-wider text-primary">BETA</span>
      </div>
      <Button variant="ghost" size="sm" className="h-10 md:h-8" onClick={onClose}><ArrowLeft /> Voltar à conversa</Button>
    </div>
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div>
        <p className="label-mono mb-2">MedStation · Studio</p>
        <h1 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">Banco de testes de modelos</h1>
        <p className="mt-1 text-sm text-muted-foreground">Os mesmos casos fictícios, com gabarito fechado, em cada modelo. Mostra quem acerta mais, em quais tipos de erro, quanto demora e quanto custa.</p>
      </div>
      <div className="flex items-start gap-2 rounded-sm border border-warning/30 bg-warning/5 px-3 py-2.5 text-xs leading-relaxed"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" /><span>Pesquisa com {PILOT_CASES.length} casos fictícios fixos. Não há campo para dados de pacientes. Os resultados não orientam decisões clínicas e ficam só neste navegador (a última bateria) e no arquivo que você baixar.</span></div>

      <Card className="grid gap-4 p-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div>
          <p className="label-mono mb-2">Modelos</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {PILOT_MODELS.map(m => {
              const ok = status.models[m.id] === "configured";
              return <label key={m.id} className={`flex items-start gap-2 rounded-sm border border-hairline p-2.5 text-sm ${ok ? "" : "opacity-60"}`}>
                <Checkbox checked={models.includes(m.id)} disabled={!ok || busy} onCheckedChange={v => setModels(old => v === true ? PILOT_MODELS.map(x => x.id).filter(id => id === m.id || old.includes(id)) : old.filter(id => id !== m.id))} />
                <span className="min-w-0"><span className="block font-medium">{m.label}</span><span className="block text-2xs text-muted-foreground">{ok ? m.description : "Não configurado no servidor"}</span></span>
              </label>;
            })}
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div>
            <p className="label-mono mb-2">Casos</p>
            <Select value={category} disabled={busy} onValueChange={v => setCategory(v as PilotCategory | "todas")}>
              <SelectTrigger aria-label="Categoria de casos"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as categorias ({PILOT_CASES.length} casos)</SelectItem>
                {(Object.keys(PILOT_CATEGORIES) as PilotCategory[]).map(c => <SelectItem key={c} value={c}>{PILOT_CATEGORIES[c]} ({PILOT_CASES.filter(x => x.category === c).length})</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <label className="flex items-start gap-2 text-xs leading-relaxed"><Checkbox checked={confirmed} disabled={busy} onCheckedChange={v => setConfirmed(v === true)} /><span>Confirmo que este é um teste fictício, sem aplicação assistencial.</span></label>
          {busy
            ? <Button variant="outline" className="h-11 md:h-9" onClick={() => { stop.current = true; }}><Square /> Parar depois do caso atual</Button>
            : <Button className="h-11 md:h-9" disabled={!confirmed || !queue.length} onClick={() => void execute(queue, [])}><Play /> Rodar bateria ({queue.length} chamadas)</Button>}
          {models.includes("medgemma") && <p className="text-2xs text-muted-foreground">O MedGemma roda numa CPU: se ficou um dia sem uso, a primeira chamada pode falhar enquanto ele carrega. Use "Repetir falhas".</p>}
        </div>
      </Card>

      {progress && <div className="space-y-1.5"><Progress value={(progress.done / progress.total) * 100} /><p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {progress.done} de {progress.total} chamadas</p></div>}

      {run && run.results.length > 0 && <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">Bateria de {new Date(run.startedAt).toLocaleString("pt-BR")} · {run.results.length} resultados</p>
          <div className="flex gap-2">
            {failed.length > 0 && <Button variant="outline" size="sm" disabled={busy || !confirmed} onClick={() => void execute(failed, run.results)}><RotateCcw /> Repetir falhas ({failed.length})</Button>}
            <Button variant="outline" size="sm" disabled={busy} onClick={download}><Download /> Baixar resultados</Button>
          </div>
        </div>

        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr className="border-b border-hairline text-left text-2xs uppercase tracking-wider text-muted-foreground">
              <th className="p-3 font-medium">Modelo</th><th className="p-3 font-medium">Acerto</th><th className="p-3 font-medium">Erros</th><th className="p-3 font-medium">Fora do formato</th><th className="p-3 font-medium">Falhas</th><th className="p-3 font-medium">Tempo médio</th><th className="p-3 font-medium">Custo</th>
            </tr></thead>
            <tbody>{summary.map(s => <tr key={s.pilotModel} className="border-b border-hairline last:border-0">
              <td className="p-3 font-medium">{modelLabel(s.pilotModel)}</td>
              <td className="p-3">{pct(s.taxa)} <span className="text-2xs text-muted-foreground">({s.acertos}/{s.acertos + s.erros + s.formato})</span></td>
              <td className="p-3">{s.erros}</td><td className="p-3">{s.formato}</td><td className="p-3">{s.falhas}</td>
              <td className="p-3">{s.tempoMedioS === null ? "—" : `${num(s.tempoMedioS, 1)} s`}</td>
              <td className="p-3">{s.pilotModel === "medgemma" ? "VPS" : `US$ ${num(s.custoUsd, 4)}`}</td>
            </tr>)}</tbody>
          </table>
        </Card>

        {categories.length > 0 && <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[480px] text-sm">
            <thead><tr className="border-b border-hairline text-left text-2xs uppercase tracking-wider text-muted-foreground"><th className="p-3 font-medium">Tipo de erro testado</th>{runModels.map(m => <th key={m} className="p-3 font-medium">{modelLabel(m)}</th>)}</tr></thead>
            <tbody>{categories.map(row => <tr key={row.category} className="border-b border-hairline last:border-0">
              <td className="p-3">{row.label}</td>
              {runModels.map(m => { const c = row.cells[m]; return <td key={m} className={`p-3 ${c.avaliadas && c.acertos < c.avaliadas ? "text-destructive" : ""}`}>{c.avaliadas ? `${c.acertos}/${c.avaliadas}` : "—"}</td>; })}
            </tr>)}</tbody>
          </table>
        </Card>}

        <div className="space-y-2">
          <p className="label-mono">Respostas que não acertaram ({wrong.length})</p>
          {wrong.length === 0 && <p className="text-sm text-muted-foreground">Todos os modelos acertaram todos os casos desta bateria.</p>}
          {wrong.map(r => { const c = caseOf(r.caseId); if (!c) return null; return <Card key={`${r.caseId}-${r.pilotModel}`} className="space-y-2 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="text-sm font-semibold">{c.title}</p><p className="text-2xs text-muted-foreground">{modelLabel(r.pilotModel)} · {PILOT_CATEGORIES[c.category]}</p></div>
            <p className="text-xs leading-relaxed text-muted-foreground">{c.vignette} <span className="font-medium text-foreground">{c.question}</span></p>
            {r.outcome === "erro" && r.selected
              ? <div className="space-y-1">{c.options.map(o => { const ok = r.selected!.includes(o) === c.expected.includes(o); return <div key={o} className="flex items-start gap-2 text-xs"><span className="mt-0.5">{ok ? <Check className="h-3.5 w-3.5 text-primary" /> : <X className="h-3.5 w-3.5 text-destructive" />}</span><span>{label(o)} <span className="text-muted-foreground">· modelo: {r.selected!.includes(o) ? "marcou" : "não marcou"} · gabarito: {c.expected.includes(o) ? "sim" : "não"}</span></span></div>; })}</div>
              : <p className="text-xs text-destructive">{r.message}</p>}
          </Card>; })}
        </div>
      </>}
    </div>
  </section>;
}

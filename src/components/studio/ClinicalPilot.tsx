import { useEffect, useState } from "react";
import { ArrowLeft, FlaskConical, ShieldCheck, CircleAlert, Check, X, Loader2, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PILOT_CASES, PILOT_VERSION, scorePilot, type PilotModel } from "../../../supabase/functions/studio-clinical-lab/pilot";

type Result = { selected: string[]; expected: string[]; matches: boolean; disposition: string; model: string; pilotVersion: string; caseId: string; latencyMs?: number };
type Status = { baseline: "configured" | "not_configured"; medgemma: "configured" | "not_configured"; pilotVersion: string };
const MODELS: { id: PilotModel; label: string; description: string }[] = [
  { id: "baseline", label: "Gemini", description: "Modelo de controle · conexão direta" },
  { id: "medgemma", label: "MedGemma", description: "Modelo médico experimental" },
];
const LABELS: Record<string,string> = { peso: "Peso", funcao_renal: "Função renal", alergias: "Alergias", dose_documentada: "Dose documentada", cronologia_ventilacao: "Cronologia da ventilação", alergia: "Alergia", temperatura: "Temperatura", pressao_arterial: "Pressão arterial", frequencia_respiratoria: "Frequência respiratória" };
export function ClinicalPilot({ onClose }: { onClose: () => void }) {
  const [caseId, setCaseId] = useState<string>(PILOT_CASES[0].id);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState<PilotModel | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [checking, setChecking] = useState(true);
  const [statusError, setStatusError] = useState("");
  const [errors, setErrors] = useState<Partial<Record<PilotModel,string>>>({});
  const [results, setResults] = useState<Partial<Record<PilotModel, Result>>>({});
  const [warmUntil, setWarmUntil] = useState(0);
  const [warmSeconds, setWarmSeconds] = useState(0);
  const scenario = PILOT_CASES.find(c => c.id === caseId)!;
  async function refresh() {
    setChecking(true); setStatus(null); setStatusError("");
    try {
      const { data, error } = await supabase.functions.invoke("studio-clinical-lab", { body: { pilot: "status" } });
      if (error || data?.pilotVersion !== PILOT_VERSION || !["configured","not_configured"].includes(data?.baseline) || !["configured","not_configured"].includes(data?.medgemma)) throw new Error("Piloto ainda não liberado para esta conta.");
      setStatus(data as Status);
    } catch (e) { setStatusError(e instanceof Error ? e.message : "Não foi possível consultar o piloto."); }
    finally { setChecking(false); }
  }
  useEffect(() => { void refresh(); }, []);
  useEffect(() => {
    if (!warmUntil) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((warmUntil - Date.now()) / 1000));
      setWarmSeconds(remaining);
      if (remaining === 0) setWarmUntil(0);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [warmUntil]);
  async function run(pilotModel: PilotModel) {
    if (!confirmed || busy || checking || !status || status[pilotModel] !== "configured" || (pilotModel === "medgemma" && Date.now() < warmUntil)) return;
    setBusy(pilotModel); setErrors(old => ({ ...old, [pilotModel]: undefined })); setResults(old => ({ ...old, [pilotModel]: undefined }));
    try {
      const { data, error: failure } = await supabase.functions.invoke("studio-clinical-lab", { body: { pilot: true, confirmed: true, caseId, pilotModel } });
      if (failure) {
        let message = "Experimento indisponível. Verifique a liberação do modelo.";
        try {
          const body = await failure.context?.json();
          if (pilotModel === "medgemma" && body?.code === "model_warming" && body?.retryAfterSeconds === 15) {
            setWarmSeconds(15); setWarmUntil(Date.now() + 15000);
            message = "MedGemma está preparando o modelo na VPS. Nenhuma inferência foi emitida.";
          } else if (typeof body?.error === "string") message = body.error;
        } catch { /* generic message */ }
        throw new Error(message);
      }
      const localScore = Array.isArray(data?.selected) ? scorePilot(scenario, JSON.stringify(data.selected)) : null;
      if (!data || data.pilotVersion !== PILOT_VERSION || data.caseId !== caseId || typeof data.model !== "string" || !localScore || data.matches !== localScore.matches || data.disposition !== localScore.disposition || JSON.stringify(data.expected) !== JSON.stringify(localScore.expected)) throw new Error("Resultado inválido.");
      setResults(old => ({ ...old, [pilotModel]: data as Result }));
    } catch (e) { setErrors(old => ({ ...old, [pilotModel]: e instanceof Error ? e.message : "Falha no experimento." })); }
    finally { setBusy(null); }
  }
  const completed = Object.values(results).filter(Boolean).length;
  const blocked = Object.values(results).some(r => r?.disposition === "review_required");
  return <section className="flex min-h-0 flex-col gap-5 pb-6" aria-label="Clinical Lab">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold">Clinical Lab</span>
        <span className="rounded-full border border-primary/40 bg-primary/10 px-1.5 py-px text-[9px] font-semibold tracking-wider text-primary">BETA</span>
      </div>
      <Button variant="ghost" size="sm" onClick={onClose}><ArrowLeft /> Voltar à conversa</Button>
    </div>
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><p className="label-mono mb-2">MedStation · Studio</p><h1 className="font-display text-3xl font-semibold tracking-tight">Laboratório clínico</h1><p className="mt-1 text-sm text-muted-foreground">Avalie respostas reais dos modelos em situações fictícias, com gabarito e latência.</p></div>
        <Button variant="mono" size="sm" disabled={checking || !!busy} onClick={() => void refresh()}><RefreshCw className={checking ? "animate-spin" : ""} /> Atualizar conexão</Button>
      </div>
      <div className="flex items-start gap-2 rounded-sm border border-warning/30 bg-warning/5 px-3 py-2.5 text-xs leading-relaxed"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" /><span>MVP de pesquisa: somente casos fictícios predefinidos. Não utilize dados de pacientes. Erros do modelo são exibidos para avaliação, não para orientar decisões clínicas. Resultados não são salvos no histórico.</span></div>
      {statusError && <p role="alert" className="rounded-sm border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{statusError}</p>}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
        <Card className="flex min-w-0 flex-col gap-4 p-4">
          <div><p className="label-mono mb-2">Caso experimental</p><Select value={caseId} disabled={!!busy} onValueChange={value => { setCaseId(value); setResults({}); setErrors({}); setConfirmed(false); }}><SelectTrigger aria-label="Caso experimental"><SelectValue /></SelectTrigger><SelectContent>{PILOT_CASES.map(c => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2 border-t border-hairline pt-4"><p className="text-sm leading-relaxed">{scenario.vignette}</p><p className="text-sm font-semibold">{scenario.question}</p><div className="space-y-1">{scenario.options.map(o => <div key={o} className="flex items-center gap-2 text-xs text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-primary/70" />{LABELS[o] ?? o}</div>)}</div></div>
          <label className="mt-auto flex items-start gap-2 border-t border-hairline pt-3 text-xs leading-relaxed"><Checkbox checked={confirmed} disabled={!!busy} onCheckedChange={v => setConfirmed(v === true)} /><span>Confirmo que este é um teste fictício, sem aplicação assistencial.</span></label>
        </Card>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {MODELS.map(m => { const r = results[m.id]; const ready = status?.[m.id] === "configured"; const warming = m.id === "medgemma" && warmSeconds > 0; return <Card key={m.id} className="flex min-w-0 flex-col gap-3 p-4">
            <div><h2 className="text-base font-semibold">{m.label}</h2><p className="text-xs text-muted-foreground">{m.description}</p></div>
            <div className="flex items-center gap-1.5 text-2xs text-muted-foreground"><span className={`h-1.5 w-1.5 rounded-full ${ready ? "bg-primary" : "bg-warning"}`} />{checking ? "Consultando configuração" : warming ? "Carregando modelo · sem resultado" : ready ? (r ? "Inferência recebida nesta sessão" : "Configurado · não testado") : status ? "Endpoint pendente" : "Não liberado"}</div>
            {r && <div className="space-y-2 border-t border-hairline pt-3"><p className="text-2xs break-all text-muted-foreground">{r.model}{typeof r.latencyMs === "number" ? ` · ${(r.latencyMs / 1000).toFixed(1)}s` : ""}</p><p className="label-mono">Avaliação</p>{scenario.options.map(o => {const correct = r.selected.includes(o) === r.expected.includes(o);return <div key={o} className="flex items-start gap-2 text-xs"><span className="mt-0.5">{correct ? <Check className="h-3.5 w-3.5 text-primary" /> : <X className="h-3.5 w-3.5 text-destructive" />}</span><span>{LABELS[o] ?? o}<span className="block text-2xs text-muted-foreground">Modelo: {r.selected.includes(o) ? "selecionou" : "não selecionou"} · Gabarito: {r.expected.includes(o) ? "sim" : "não"}</span></span></div>})}<p role="status" className={`rounded-sm border px-2 py-1.5 text-xs font-medium ${r.matches ? "border-primary/30 bg-primary/5 text-primary" : "border-destructive/30 bg-destructive/5 text-destructive"}`}>{r.matches ? "Coincide com o gabarito do caso" : "Diverge do gabarito · revisão necessária"}</p></div>}
            {!r && <p className="flex-1 border-t border-hairline pt-3 text-xs text-muted-foreground">{warming ? `Preparando modelo. Tente novamente em ${warmSeconds}s.` : errors[m.id] || (busy === m.id ? "Executando inferência real..." : "Nenhum resultado nesta sessão.")}</p>}
            <Button className="mt-auto w-full" variant={m.id === "baseline" ? "default" : "outline"} size="sm" disabled={!confirmed || !!busy || checking || !ready || warming} onClick={() => void run(m.id)}>{busy === m.id && <Loader2 className="animate-spin" />} {warming ? `Aguarde ${warmSeconds}s` : r ? "Reexecutar teste" : "Executar teste"}</Button>
          </Card>; })}
        </div>
      </div>
      <Card className="flex items-center gap-3 p-4"><ShieldCheck className="h-6 w-6 shrink-0 text-primary" /><div className="min-w-0 flex-1"><p className="text-sm font-semibold">Controlador de segurança</p><p className="mt-0.5 text-xs text-muted-foreground">{completed ? (blocked ? "Revisão necessária: dados insuficientes ou divergência no gabarito." : "Somente extração; nenhuma conclusão clínica autorizada.") : "Aguardando execução de um caso sintético."}</p></div><span className="label-mono shrink-0">{completed}/2</span></Card>
    </div>
  </section>;
}

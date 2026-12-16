import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PILOT_CASES, type PilotModel } from "../../../supabase/functions/studio-chat/pilot";

type Result = { selected: string[]; expected: string[]; matches: boolean; disposition: string; model: string; pilotVersion: string; caseId: string };
export function ClinicalPilot({ onClose }: { onClose: () => void }) {
  const [caseId, setCaseId] = useState<string>(PILOT_CASES[0].id);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<Partial<Record<PilotModel, Result>>>({});
  const scenario = PILOT_CASES.find(c => c.id === caseId)!;
  async function run(pilotModel: PilotModel) {
    if (!confirmed || busy) return;
    setBusy(true); setError(""); setResults(old => ({ ...old, [pilotModel]: undefined }));
    try {
      const { data, error: failure } = await supabase.functions.invoke("studio-chat", {
        body: { pilot: true, confirmed: true, caseId, pilotModel },
      });
      if (failure) {
        let message = "Experimento indisponível. Confirme a liberação da sua conta e do modelo.";
        try {
          const body = await failure.context?.json();
          if (typeof body?.error === "string") message = body.error;
        } catch { /* generic message */ }
        throw new Error(message);
      }
      if (!data || data.caseId !== caseId || typeof data.matches !== "boolean" || !Array.isArray(data.selected) || !Array.isArray(data.expected)) throw new Error("Resultado inválido.");
      setResults(old => ({ ...old, [pilotModel]: data as Result }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha no experimento.");
    } finally { setBusy(false); }
  }
  return <section className="mx-auto w-full max-w-3xl space-y-4 py-5" aria-label="Laboratório de segurança clínica">
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Laboratório de segurança clínica</h2>
      <Button variant="outline" onClick={onClose}>Voltar ao Studio</Button>
    </div>
    <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">Experimento de pesquisa com casos fictícios pré-definidos. Não é uma ferramenta de diagnóstico, prescrição ou atendimento. Nenhum prontuário, anexo ou texto livre é aceito. Os resultados não são salvos na conversa.</p>
    <label className="block text-sm font-medium">Caso experimental
      <select className="mt-2 block w-full rounded-md border border-border bg-background p-2" value={caseId} disabled={busy} onChange={e => { setCaseId(e.target.value); setResults({}); setError(""); setConfirmed(false); }}>
        {PILOT_CASES.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
      </select>
    </label>
    <div className="rounded-xl border border-border p-4 space-y-2">
      <p className="text-sm">{scenario.vignette}</p><p className="text-sm font-semibold">{scenario.question}</p>
      <p className="text-xs text-muted-foreground">Opções: {scenario.options.join(", ")}</p>
    </div>
    <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={confirmed} disabled={busy} onChange={e => setConfirmed(e.target.checked)} />Entendo que é um teste fictício, não aplicável à tomada de decisão clínica.</label>
    <div className="flex flex-wrap gap-2">
      <Button disabled={!confirmed || busy} onClick={() => void run("baseline")}>Testar Gemini (controle)</Button>
      <Button disabled={!confirmed || busy} variant="outline" onClick={() => void run("medgemma")}>Testar MedGemma (experimental)</Button>
    </div>
    {busy && <p role="status" className="text-sm text-muted-foreground">Executando experimento...</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      {Object.entries(results).map(([name, result]) => result && <div key={name} className="rounded-xl border border-border p-4 space-y-2 text-sm">
        <p className="font-semibold">{result.model}</p>
        <p className="text-xs text-muted-foreground">{result.pilotVersion}</p>
        <p>Modelo: {result.selected.join(", ") || "nenhum"}</p>
        <p>Gabarito: {result.expected.join(", ")}</p>
        <p className="font-semibold">{result.matches ? "Coincide com o gabarito" : "Diverge do gabarito"}</p>
        <p>{result.disposition === "review_required" ? "Controlador: revisão necessária" : "Controlador: somente extração, sem decisão clínica"}</p>
      </div>)}
    </div>
  </section>;
}

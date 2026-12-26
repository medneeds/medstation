import { PILOT_CASES, PILOT_CATEGORIES, PILOT_VERSION, type PilotCategory, type PilotModel } from "../../supabase/functions/studio-chat/pilot";

/** Resultado de uma chamada: acerto/erro contra o gabarito, saída fora do formato, ou falha do modelo. */
export type LabOutcome = "acerto" | "erro" | "formato" | "falha";
export type LabResult = {
  caseId: string; pilotModel: PilotModel; outcome: LabOutcome;
  selected?: string[]; model?: string; latencyMs?: number; costUsd?: number; message?: string;
};
export type LabRun = { pilotVersion: string; startedAt: string; results: LabResult[] };
export type ModelSummary = { pilotModel: PilotModel; total: number; acertos: number; erros: number; formato: number; falhas: number; taxa: number | null; tempoMedioS: number | null; custoUsd: number };

/** Fila da bateria: cada caso nos modelos escolhidos, na ordem do catálogo. */
export function labQueue(models: PilotModel[], category: PilotCategory | "todas") {
  const cases = PILOT_CASES.filter(c => category === "todas" || c.category === category);
  return cases.flatMap(c => models.map(m => ({ caseId: c.id, pilotModel: m })));
}

/** Taxa de acerto só entre respostas avaliadas (acerto + erro + formato); falha de rede não conta como erro do modelo. */
export function summarizeLab(results: LabResult[], models: PilotModel[]): ModelSummary[] {
  return models.map(pilotModel => {
    const mine = results.filter(r => r.pilotModel === pilotModel);
    const count = (o: LabOutcome) => mine.filter(r => r.outcome === o).length;
    const acertos = count("acerto"), erros = count("erro"), formato = count("formato"), falhas = count("falha");
    const avaliadas = acertos + erros + formato;
    const tempos = mine.filter(r => r.outcome !== "falha" && typeof r.latencyMs === "number").map(r => r.latencyMs as number);
    return {
      pilotModel, total: mine.length, acertos, erros, formato, falhas,
      taxa: avaliadas ? acertos / avaliadas : null,
      tempoMedioS: tempos.length ? tempos.reduce((a, b) => a + b, 0) / tempos.length / 1000 : null,
      custoUsd: mine.reduce((a, r) => a + (r.costUsd ?? 0), 0),
    };
  });
}

/** Acertos por categoria e modelo, para ver onde cada modelo erra. */
export function byCategory(results: LabResult[], models: PilotModel[]) {
  return (Object.keys(PILOT_CATEGORIES) as PilotCategory[]).map(category => {
    const ids = new Set(PILOT_CASES.filter(c => c.category === category).map(c => c.id));
    const cells = Object.fromEntries(models.map(m => {
      const rs = results.filter(r => r.pilotModel === m && ids.has(r.caseId) && r.outcome !== "falha");
      return [m, { acertos: rs.filter(r => r.outcome === "acerto").length, avaliadas: rs.length }];
    })) as Record<PilotModel, { acertos: number; avaliadas: number }>;
    return { category, label: PILOT_CATEGORIES[category], cells };
  }).filter(row => models.some(m => row.cells[m].avaliadas > 0));
}

/** Mesma forma do supabase.functions.invoke: em erro HTTP, error.context é a Response. Injetável para testar sem rede. */
export type LabInvoke = (body: Record<string, unknown>) => Promise<{ data: unknown; error: { context?: { json?: () => Promise<unknown> } } | null }>;

/** Uma chamada da bateria. Nunca lança: falha vira resultado "falha" e não conta como erro do modelo. */
export async function runLabCall(invoke: LabInvoke, caseId: string, pilotModel: PilotModel): Promise<LabResult> {
  try {
    const { data, error } = await invoke({ pilot: true, confirmed: true, caseId, pilotModel });
    if (error) {
      let body: { error?: unknown; format?: unknown } | null = null;
      try { body = (await error.context?.json?.()) as typeof body; } catch { /* corpo ilegível */ }
      if (body?.format === true) return { caseId, pilotModel, outcome: "formato", message: "Resposta fora do formato pedido." };
      return { caseId, pilotModel, outcome: "falha", message: typeof body?.error === "string" ? body.error : "Modelo indisponível." };
    }
    const d = data as { caseId?: unknown; pilotModel?: unknown; matches?: unknown; selected?: unknown; model?: unknown; latencyMs?: unknown; costUsd?: unknown } | null;
    if (!d || d.caseId !== caseId || d.pilotModel !== pilotModel || typeof d.matches !== "boolean" || !Array.isArray(d.selected)) {
      return { caseId, pilotModel, outcome: "falha", message: "Resultado inválido." };
    }
    return { caseId, pilotModel, outcome: d.matches ? "acerto" : "erro", selected: d.selected as string[], model: typeof d.model === "string" ? d.model : undefined,
      latencyMs: typeof d.latencyMs === "number" ? d.latencyMs : undefined, costUsd: typeof d.costUsd === "number" ? d.costUsd : undefined };
  } catch {
    return { caseId, pilotModel, outcome: "falha", message: "Falha de conexão." };
  }
}

const KEY = "ms_clinical_lab_last";
/** Última bateria, só neste navegador: casos fictícios, sem dado de paciente nem de conta. */
export function saveLastRun(run: LabRun, storage: Pick<Storage, "setItem"> = localStorage) {
  try { storage.setItem(KEY, JSON.stringify(run)); } catch { /* armazenamento cheio ou bloqueado */ }
}
export function loadLastRun(storage: Pick<Storage, "getItem"> = localStorage): LabRun | null {
  try {
    const v = JSON.parse(storage.getItem(KEY) ?? "null");
    return v && v.pilotVersion === PILOT_VERSION && Array.isArray(v.results) ? v as LabRun : null;
  } catch { return null; }
}

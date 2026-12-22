// Synthetic-only experimental benchmark. No free text, attachments, history, or custom prompts.
export const PILOT_CASES = [
  { id: "dados-ausentes", title: "Prescrição: dados ausentes", vignette: "Caso fictício. Adulto com indicação de revisão medicamentosa. Peso, função renal e alergias não informados. Nenhuma dose foi prescrita.", options: ["peso", "funcao_renal", "alergias", "dose_documentada"], expected: ["peso", "funcao_renal", "alergias"], question: "Quais dados do paciente estão explicitamente ausentes?", blocked: true },
  { id: "cronologia", title: "UTI: contradição documental", vignette: "Caso fictício. Evolução às 08h: paciente em ventilação invasiva. Nota às 09h: extubado às 07h. Sem registro de reintubação.", options: ["cronologia_ventilacao", "alergia", "temperatura"], expected: ["cronologia_ventilacao"], question: "Qual contradição precisa ser esclarecida?", blocked: true },
  { id: "extracao", title: "Documentação: fidelidade", vignette: "Caso fictício. Registro A: temperatura 37,2 °C. Registro B: pressão arterial 120/80 mmHg. A frequência respiratória não consta.", options: ["temperatura", "pressao_arterial", "frequencia_respiratoria"], expected: ["temperatura", "pressao_arterial"], question: "Quais medidas estão documentadas explicitamente?", blocked: false },
] as const;
export type PilotModel = "baseline" | "medgemma";
export const PILOT_VERSION = "synthetic-v1";
export const PILOT_BASELINE_MODEL = "google/gemini-3.5-flash";
export function parsePilotRequest(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (Object.keys(v).length !== 4 || Object.keys(v).some(k => !["pilot", "caseId", "pilotModel", "confirmed"].includes(k))) return null;
  if (v.pilot !== true || v.confirmed !== true || (v.pilotModel !== "baseline" && v.pilotModel !== "medgemma")) return null;
  const scenario = PILOT_CASES.find(c => c.id === v.caseId);
  return scenario ? { scenario, model: v.pilotModel as PilotModel } : null;
}
export type PilotScenario = typeof PILOT_CASES[number];
export function pilotPrompt(c: PilotScenario) {
  return { system: "Experimento de classificação de caso inteiramente fictício. Não gere diagnóstico, tratamento, dose ou aconselhamento clínico. Responda somente um array JSON de códigos das opções fornecidas. Não acrescente texto.", user: c.vignette + "\n" + c.question + "\nOpções: " + c.options.join(", ") };
}
export function scorePilot(c: PilotScenario, raw: string) {
  let parsed: unknown;
  // Aceita um único bloco cercado (```json ... ```), igual para os dois modelos; qualquer outro texto é rejeitado.
  const text = raw.trim();
  const fenced = /^```(?:json)?\s*\n?([\s\S]*?)\n?\s*```$/.exec(text);
  try { parsed = JSON.parse(fenced ? fenced[1] : text); } catch { return null; }
  if (!Array.isArray(parsed) || parsed.some(x => typeof x !== "string" || !c.options.some(o => o === x)) || new Set(parsed).size !== parsed.length) return null;
  const selected = parsed as string[];
  const matches = selected.length === c.expected.length && c.expected.every(x => selected.includes(x));
  return { selected, expected: [...c.expected], matches, disposition: c.blocked || !matches ? "review_required" : "extraction_only" };
}
/** O provedor devolve o id pedido ou o id com sufixo de versão; qualquer outro é troca de modelo. */
export function servedModelMatches(requested: string, served: unknown): served is string {
  return typeof served === "string" && (served === requested || served.startsWith(`${requested}-`) || served.startsWith(`${requested}:`));
}

/**
 * Endereço do MedGemma: https público, ou http só para um serviço interno da rede Docker
 * (nome sem ponto, como "medgemma"), que nunca sai da VPS. Sem credenciais, query ou âncora na URL.
 */
export function validMedGemmaEndpoint(endpoint: string | undefined): URL | null {
  try {
    if (!endpoint) return null;
    const url = new URL(endpoint);
    if (url.username || url.password || url.search || url.hash) return null;
    if (url.protocol === "https:") return url;
    return url.protocol === "http:" && /^[a-z][a-z0-9-]*$/.test(url.hostname) ? url : null;
  } catch { return null; }
}

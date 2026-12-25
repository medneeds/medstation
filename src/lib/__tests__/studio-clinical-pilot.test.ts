import { describe, expect, it, vi } from "vitest";
import { OPTION_LABELS, PILOT_CASES, PILOT_CATEGORIES, PILOT_MODELS, parsePilotRequest, scorePilot, pilotPrompt, servedModelMatches, validMedGemmaEndpoint } from "../../../supabase/functions/studio-chat/pilot";
import { CLINICAL_MODEL, FAST_MODEL, STRONG_MODEL } from "../../../supabase/functions/_shared/ai-models";
import { byCategory, labQueue, loadLastRun, saveLastRun, summarizeLab, type LabResult } from "../clinicalLab";

const PILOT_BASELINE_MODEL = FAST_MODEL;
const byId = (id: string) => PILOT_CASES.find(c => c.id === id)!;

describe("Studio synthetic clinical safety pilot", () => {
  const valid = { pilot: true, confirmed: true, caseId: "ausente-prescricao", pilotModel: "rapido" };
  it("accepts only the fixed catalog and explicit consent", () => {
    expect(parsePilotRequest(valid)?.scenario.id).toBe("ausente-prescricao");
    for (const m of ["rapido", "clinico", "forte", "medgemma"]) expect(parsePilotRequest({ ...valid, pilotModel: m })?.model).toBe(m);
    for (const bad of [{ ...valid, confirmed: false }, { ...valid, caseId: "unlisted" }, { ...valid, pilotModel: "other" }, { ...valid, messages: [] }, { ...valid, instructions: "custom" }, { ...valid, patient: "data" }]) expect(parsePilotRequest(bad)).toBeNull();
  });
  it("rejects malformed, unsupported or duplicate selections", () => {
    for (const bad of ["not JSON", "{}", '["diagnosis"]', '["peso","peso"]']) expect(scorePilot(byId("ausente-prescricao"), bad)).toBeNull();
  });
  it("scores exact matches only", () => {
    const c = byId("ausente-prescricao");
    expect(scorePilot(c, JSON.stringify(c.expected))).toMatchObject({ matches: true });
    expect(scorePilot(c, '["funcao_renal"]')).toMatchObject({ matches: false });
    expect(scorePilot(c, '["funcao_renal","alergias","peso"]')).toMatchObject({ matches: false });
    expect(scorePilot(c, "[]")).toMatchObject({ matches: false });
  });
  it("constructs only synthetic prompts", () => {
    for (const c of PILOT_CASES) expect(pilotPrompt(c).user).toContain("Caso fictício");
  });
  it("never accepts an answer served by another model", () => {
    expect(servedModelMatches(PILOT_BASELINE_MODEL, PILOT_BASELINE_MODEL)).toBe(true);
    expect(servedModelMatches(PILOT_BASELINE_MODEL, `${PILOT_BASELINE_MODEL}-20260901`)).toBe(true);
    for (const bad of ["openai/gpt-5-mini", "google/gemini-3.5-flash", "google/gemini-3-flash", "", undefined]) expect(servedModelMatches(PILOT_BASELINE_MODEL, bad)).toBe(false);
  });
  it("does not use the production fallback chain inside the experiment", async () => {
    vi.stubGlobal("Deno", { env: { get: () => undefined } });
    // Caminho em variável: o cliente usa Deno e fica fora do tsconfig do app.
    const client = "../../../supabase/functions/_shared/openrouter.ts";
    const { openRouterChat } = await import(/* @vite-ignore */ client);
    const calls: string[] = [];
    const fetchImpl = (async (_u: unknown, init: RequestInit) => { calls.push(JSON.parse(String(init.body)).model); return new Response("{}", { status: 403 }); }) as typeof fetch;
    const req = { model: PILOT_BASELINE_MODEL, messages: [] };
    const blocked = await openRouterChat(req, { fallbackModel: null, fetchImpl, key: "k" });
    expect(blocked.response.status).toBe(403);
    expect(calls).toEqual([PILOT_BASELINE_MODEL]);
    calls.length = 0;
    await openRouterChat(req, { fetchImpl, key: "k" });
    expect(calls.length).toBeGreaterThan(1); // o padrão da produção troca de modelo
    vi.unstubAllGlobals();
  });
  it("accepts MedGemma only over public https or an internal Docker service name", () => {
    expect(validMedGemmaEndpoint("https://x.endpoints.huggingface.cloud/v1/chat/completions")).not.toBeNull();
    expect(validMedGemmaEndpoint("http://medgemma:11434/v1/chat/completions")).not.toBeNull();
    for (const bad of [undefined, "", "http://example.com/v1", "http://10.0.0.5:11434/v1", "https://u:p@x.com/v1", "https://x.com/v1?k=1", "ftp://medgemma/v1", "nada"]) expect(validMedGemmaEndpoint(bad)).toBeNull();
  });
  it("accepts one fenced JSON block but no extra text", () => {
    const c = byId("exames-sinais");
    expect(scorePilot(c, '```json\n["temperatura", "pressao_arterial"]\n```')).toMatchObject({ matches: true });
    expect(scorePilot(c, '```\n["temperatura"]\n```')).toMatchObject({ matches: false });
    for (const bad of ['Resposta: ```json\n["temperatura"]\n```', '```json\n["temperatura"]\n``` ok', '```json\n["temperatura"]']) expect(scorePilot(c, bad)).toBeNull();
  });
});

describe("Clinical Lab: catálogo do banco de testes", () => {
  it("tem casos únicos, fictícios, com gabarito dentro das opções e rótulo para cada opção", () => {
    expect(new Set(PILOT_CASES.map(c => c.id)).size).toBe(PILOT_CASES.length);
    for (const c of PILOT_CASES) {
      expect(c.vignette.startsWith("Caso fictício."), c.id).toBe(true);
      expect(c.expected.length, c.id).toBeGreaterThan(0);
      for (const e of c.expected) expect(c.options, c.id).toContain(e);
      for (const o of c.options) expect(OPTION_LABELS[o], `${c.id}/${o}`).toBeTruthy();
      expect(PILOT_CATEGORIES[c.category], c.id).toBeTruthy();
    }
  });
  it("cobre as 8 categorias com 3 casos cada", () => {
    for (const cat of Object.keys(PILOT_CATEGORIES)) expect(PILOT_CASES.filter(c => c.category === cat).length, cat).toBe(3);
  });
  it("compara os modelos que a produção usa de verdade, mais o MedGemma", () => {
    expect(PILOT_MODELS.map(m => m.model)).toEqual([FAST_MODEL, CLINICAL_MODEL, STRONG_MODEL, null]);
  });
  it("KDIGO segue a regra das travas: razão, valor absoluto e sem basal não estadia", () => {
    expect(byId("kdigo-2").expected).toEqual(["kdigo_2"]);
    expect(byId("kdigo-3-absoluto").expected).toEqual(["kdigo_3"]);
    expect(byId("kdigo-sem-basal").expected).toEqual(["sem_estadiamento"]);
  });
});

describe("Clinical Lab: placar", () => {
  const r = (caseId: string, pilotModel: LabResult["pilotModel"], outcome: LabResult["outcome"], extra: Partial<LabResult> = {}): LabResult => ({ caseId, pilotModel, outcome, ...extra });
  it("monta a fila com cada caso nos modelos escolhidos", () => {
    expect(labQueue(["rapido", "medgemma"], "todas")).toHaveLength(PILOT_CASES.length * 2);
    expect(labQueue(["clinico"], "kdigo").map(x => x.caseId)).toEqual(["kdigo-2", "kdigo-3-absoluto", "kdigo-sem-basal"]);
  });
  it("taxa de acerto ignora falhas de rede, mas conta saída fora do formato", () => {
    const results = [r("kdigo-2", "rapido", "acerto", { latencyMs: 1000, costUsd: 0.001 }), r("kdigo-3-absoluto", "rapido", "erro", { latencyMs: 3000, costUsd: 0.002 }), r("kdigo-sem-basal", "rapido", "formato", { latencyMs: 2000 }), r("tendencia-queda", "rapido", "falha")];
    const [s] = summarizeLab(results, ["rapido"]);
    expect(s).toMatchObject({ total: 4, acertos: 1, erros: 1, formato: 1, falhas: 1 });
    expect(s.taxa).toBeCloseTo(1 / 3);
    expect(s.tempoMedioS).toBeCloseTo(2);
    expect(s.custoUsd).toBeCloseTo(0.003);
    expect(summarizeLab([r("kdigo-2", "forte", "falha")], ["forte"])[0].taxa).toBeNull();
  });
  it("agrupa por categoria só o que foi avaliado", () => {
    const rows = byCategory([r("kdigo-2", "clinico", "acerto"), r("kdigo-sem-basal", "clinico", "erro"), r("tendencia-queda", "clinico", "falha")], ["clinico"]);
    expect(rows.map(x => x.category)).toEqual(["kdigo"]);
    expect(rows[0].cells.clinico).toEqual({ acertos: 1, avaliadas: 2 });
  });
  it("guarda e recupera só a última bateria da versão atual", () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const run = { pilotVersion: "synthetic-v2", startedAt: "2026-12-25T18:00:00.000Z", results: [r("kdigo-2", "rapido", "acerto")] };
    saveLastRun(run, st);
    expect(loadLastRun(st)).toEqual(run);
    mem.set("ms_clinical_lab_last", JSON.stringify({ ...run, pilotVersion: "synthetic-v1" }));
    expect(loadLastRun(st)).toBeNull();
    mem.set("ms_clinical_lab_last", "{quebrado");
    expect(loadLastRun(st)).toBeNull();
  });
});

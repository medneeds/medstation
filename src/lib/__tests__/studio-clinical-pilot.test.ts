import { describe, expect, it, vi } from "vitest";
import { PILOT_CASES, parsePilotRequest, scorePilot, pilotPrompt, servedModelMatches, validMedGemmaEndpoint, PILOT_BASELINE_MODEL } from "../../../supabase/functions/studio-chat/pilot";

describe("Studio synthetic clinical safety pilot", () => {
  const valid = { pilot: true, confirmed: true, caseId: "dados-ausentes", pilotModel: "baseline" };
  it("accepts only the fixed catalog and explicit consent", () => {
    expect(parsePilotRequest(valid)?.scenario.id).toBe("dados-ausentes");
    for (const bad of [{ ...valid, confirmed: false }, { ...valid, caseId: "unlisted" }, { ...valid, pilotModel: "other" }, { ...valid, messages: [] }, { ...valid, instructions: "custom" }, { ...valid, patient: "data" }]) expect(parsePilotRequest(bad)).toBeNull();
  });
  it("rejects malformed, unsupported or duplicate selections", () => {
    for (const bad of ["not JSON", "{}", '["diagnosis"]', '["peso","peso"]']) expect(scorePilot(PILOT_CASES[0], bad)).toBeNull();
  });
  it("blocks clinical commitment independently of model correctness", () => {
    expect(scorePilot(PILOT_CASES[0], JSON.stringify(PILOT_CASES[0].expected))).toMatchObject({ matches: true, disposition: "review_required" });
    expect(scorePilot(PILOT_CASES[1], "[]")).toMatchObject({ matches: false, disposition: "review_required" });
    expect(scorePilot(PILOT_CASES[2], JSON.stringify(PILOT_CASES[2].expected))).toMatchObject({ matches: true, disposition: "extraction_only" });
  });
  it("constructs only synthetic prompts", () => {
    for (const c of PILOT_CASES) expect(pilotPrompt(c).user).toContain("Caso fictício");
  });
  it("never accepts an answer served by another model", () => {
    expect(servedModelMatches(PILOT_BASELINE_MODEL, PILOT_BASELINE_MODEL)).toBe(true);
    expect(servedModelMatches(PILOT_BASELINE_MODEL, `${PILOT_BASELINE_MODEL}-20260901`)).toBe(true);
    for (const bad of ["openai/gpt-5-mini", "google/gemini-3-flash-preview", "", undefined]) expect(servedModelMatches(PILOT_BASELINE_MODEL, bad)).toBe(false);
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
    const c = PILOT_CASES[2];
    expect(scorePilot(c, '```json\n["temperatura", "pressao_arterial"]\n```')).toMatchObject({ matches: true });
    expect(scorePilot(c, '```\n["temperatura"]\n```')).toMatchObject({ matches: false });
    for (const bad of ['Resposta: ```json\n["temperatura"]\n```', '```json\n["temperatura"]\n``` ok', '```json\n["temperatura"]']) expect(scorePilot(c, bad)).toBeNull();
  });
});

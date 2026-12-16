import { describe, expect, it } from "vitest";
import { PILOT_CASES, parsePilotRequest, scorePilot, pilotPrompt, pilotAccessAllowed, validMedGemmaEndpoint, medGemmaResponseText } from "../../../supabase/functions/studio-clinical-lab/pilot";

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
});

describe("Pilot fail-closed controls", () => {
  it.each([undefined, "false", "1", "TRUE", ""])("denies all users if disabled (%s)", flag => {
    expect(pilotAccessAllowed(flag, "admin", "admin-id", "admin-id")).toBe(false);
  });
  it("requires exact allowlist IDs, not substrings or request claims", () => {
    expect(pilotAccessAllowed("true", "admin", "admin-id", undefined)).toBe(false);
    expect(pilotAccessAllowed("true", "admin", "admin-id", "admin-id")).toBe(true);
    expect(pilotAccessAllowed("true", "paid_active", "pilot-id", " other, pilot-id ")).toBe(true);
    expect(pilotAccessAllowed("true", "paid_active", "pilot", "pilot-id")).toBe(false);
    expect(pilotAccessAllowed("true", "paid_active", "other", undefined)).toBe(false);
    expect(pilotAccessAllowed("true", "admin", "", undefined)).toBe(false);
  });
  it.each([undefined, "", "not-url", "http://example.test", "file:///etc/passwd", "https://u:p@example.test", "https://example.test?token=x", "https://example.test#frag", "https://ai.gateway.lovable.dev/v1/chat/completions", "https://lovable.app.", "https://sub.lovable.so"])("rejects unsafe endpoint %s", endpoint => {
    expect(validMedGemmaEndpoint(endpoint)).toBeNull();
  });
  it("accepts the configured HTTPS route", () => {
    expect(validMedGemmaEndpoint("https://models.example.test/v1/chat/completions")?.pathname).toBe("/v1/chat/completions");
  });
  const validResponse = { model: "medgemma-approved", choices: [{ finish_reason: "stop", message: { content: '["peso"]' } }] };
  it("accepts exactly a complete response from the approved model ID", () => {
    expect(medGemmaResponseText(validResponse, "medgemma-approved")).toBe('["peso"]');
  });
  it.each([
    null, {}, { ...validResponse, model: "gemini" }, { ...validResponse, model: undefined },
    { ...validResponse, choices: [] }, { ...validResponse, choices: [null] },
    { ...validResponse, choices: [...validResponse.choices, ...validResponse.choices] },
    { ...validResponse, choices: [{ finish_reason: "length", message: { content: '["peso"]' } }] },
    { ...validResponse, choices: [{ finish_reason: "tool_calls", message: { content: '["peso"]' } }] },
    { ...validResponse, choices: [{ finish_reason: "stop", message: { content: { text: "x" } } }] },
  ])("rejects missing, mislabeled, truncated or ambiguous provider output %#", response => {
    expect(medGemmaResponseText(response, "medgemma-approved")).toBeNull();
  });
  it("does not confuse an authenticated user with a member of the pilot", () => {
    for (const status of ["paid_active", "trial_active", "courtesy_active", "none"]) {
      expect(pilotAccessAllowed("true", status, "user-id", "different-user-id")).toBe(false);
    }
  });
});

import { createHandler } from "../../../supabase/functions/studio-clinical-lab/handler";
describe("Independent Clinical Lab HTTP boundary (mock transport, no network)", () => {
  const base = {
    STUDIO_PILOT_ENABLED: "true", STUDIO_PILOT_USER_IDS: "tester",
    SUPABASE_URL: "https://auth.example.test", SUPABASE_ANON_KEY: "test-anon",
    STUDIO_MEDGEMMA_ENDPOINT: "https://models.example.test/v1/chat/completions",
    STUDIO_MEDGEMMA_TOKEN: "test-secret", STUDIO_MEDGEMMA_MODEL: "medgemma-test",
  };
  const valid = { pilot: true, confirmed: true, caseId: "dados-ausentes", pilotModel: "medgemma" };
  function harness(overrides: Record<string,string|undefined> = {}, modelReply: unknown = { model: "medgemma-test", choices: [{ finish_reason: "stop", message: { content: '["peso","funcao_renal","alergias"]' } }] }, identity = "tester", modelStatus = 200) {
    const env: Record<string,string|undefined> = { ...base, ...overrides };
    const calls: { url: string; body?: string; authorization?: string|null }[] = [];
    const fakeFetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, body: typeof init?.body === "string" ? init.body : undefined, authorization: new Headers(init?.headers).get("Authorization") });
      if (url.startsWith("https://auth.example.test/")) return Response.json({ id: identity });
      return Response.json(modelReply, { status: modelStatus });
    }) as typeof fetch;
    const handler = createHandler(key => env[key], fakeFetch);
    const post = (body: unknown, token = "Bearer fake-token") => handler(new Request("https://lab.example.test", { method: "POST", headers: token ? { Authorization: token } : {}, body: JSON.stringify(body) }));
    return { post, calls };
  }
  it("disabled flag makes zero transport calls", async () => {
    const h = harness({ STUDIO_PILOT_ENABLED: "false" });
    expect((await h.post(valid)).status).toBe(403); expect(h.calls).toHaveLength(0);
  });
  it("anonymous request rejected before auth backend", async () => {
    const h = harness();
    expect((await h.post(valid, "")).status).toBe(401); expect(h.calls).toHaveLength(0);
  });
  it("unapproved identity never reaches model", async () => {
    const h = harness({}, undefined, "other");
    expect((await h.post(valid)).status).toBe(403); expect(h.calls).toHaveLength(1);
  });
  it("status checks configuration without inference or secret disclosure", async () => {
    const h = harness();
    const response = await h.post({ pilot: "status" });
    expect(response.status).toBe(200); expect(await response.json()).toMatchObject({ baseline: "not_configured", medgemma: "configured" }); expect(h.calls).toHaveLength(1);
  });
  it("rejects free text even from an approved user", async () => {
    const h = harness(); expect((await h.post({ ...valid, messages: ["private"] })).status).toBe(400); expect(h.calls).toHaveLength(1);
  });
  it("refuses a missing model endpoint without using a fallback", async () => {
    const h = harness({ STUDIO_MEDGEMMA_ENDPOINT: undefined }); expect((await h.post(valid)).status).toBe(503); expect(h.calls).toHaveLength(1);
  });
  it("blocks any configured legacy gateway URL", async () => {
    const h = harness({ STUDIO_MEDGEMMA_ENDPOINT: "https://ai.gateway.lovable.dev/v1" }); expect((await h.post(valid)).status).toBe(503); expect(h.calls).toHaveLength(1);
  });
  it("sends only the synthetic catalog to the approved provider and applies review gate", async () => {
    const h = harness(); const response = await h.post(valid);
    expect(await response.json()).toMatchObject({ model: "medgemma-test", matches: true, disposition: "review_required" }); expect(response.status).toBe(200);
    expect(h.calls).toHaveLength(2); expect(h.calls[1].url).toBe(base.STUDIO_MEDGEMMA_ENDPOINT);
    const payload = JSON.parse(h.calls[1].body!);
    expect(payload.messages[1].content).toContain("Caso fictício");
    expect(h.calls[1].body).not.toContain("tester");
    expect(h.calls[1].body).not.toContain("fake-token");
    expect(h.calls[1].authorization).toBe("Bearer test-secret");
  });
  it("rejects a substituted model", async () => {
    const h = harness({}, { model: "unexpected", choices: [{ finish_reason: "stop", message: { content: "[]" } }] }); expect((await h.post(valid)).status).toBe(502); expect(h.calls).toHaveLength(2);
  });
  it("blocks a non-catalog model output", async () => {
    const h = harness({}, { model: "medgemma-test", choices: [{ finish_reason: "stop", message: { content: '["invented"]' } }] }); expect((await h.post(valid)).status).toBe(422);
  });
  it("reports an explicit warm-up response without treating it as inference, leaking provider text, or falling back", async () => {
    const h = harness({}, { error: { code: "model_warming", message: "provider detail" }, retry_after: 15 }, "tester", 503);
    const response = await h.post(valid);
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body).toMatchObject({ code: "model_warming", retryAfterSeconds: 15 });
    expect(body.error).not.toContain("provider detail");
    expect(body.model).toBeUndefined();
    expect(h.calls).toHaveLength(2);
  });
  it("reports a busy MedGemma without substitution", async () => {
    const h = harness({}, { error: "opaque" }, "tester", 429);
    const response = await h.post(valid);
    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ code: "model_busy" });
    expect(h.calls).toHaveLength(2);
  });
  it("does not trust a malformed warm-up response or expose upstream details", async () => {
    const h = harness({}, { error: { code: "model_warming", message: "secret detail" }, retry_after: 9999 }, "tester", 503);
    const response = await h.post(valid);
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("secret detail");
    expect(h.calls).toHaveLength(2);
  });
});

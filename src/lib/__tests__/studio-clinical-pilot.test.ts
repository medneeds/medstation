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

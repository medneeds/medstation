import { describe, expect, it } from "vitest";
import { PILOT_CASES, parsePilotRequest, scorePilot, pilotPrompt } from "../../../supabase/functions/studio-chat/pilot";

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

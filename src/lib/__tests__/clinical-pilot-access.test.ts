import { describe, expect, it } from "vitest";
import { isClinicalPilotStatus } from "../clinicalPilotAccess";
import { PILOT_VERSION } from "../../../supabase/functions/studio-clinical-lab/pilot";

describe("Clinical Lab visibility is fail-closed", () => {
  it("recognizes a legitimate status even if the model is not configured yet", () => {
    expect(isClinicalPilotStatus({ pilotVersion: PILOT_VERSION, baseline: "not_configured", medgemma: "configured" })).toBe(true);
    expect(isClinicalPilotStatus({ pilotVersion: PILOT_VERSION, baseline: "not_configured", medgemma: "not_configured" })).toBe(true);
  });
  it("rejects permission errors, mock shapes, absent or stale statuses and unknown states", () => {
    for (const invalid of [null, undefined, [], {}, true, { error: "Conta não liberada" }, { pilotVersion: "old", baseline: "configured", medgemma: "configured" }, { pilotVersion: PILOT_VERSION, baseline: "configured" }, { pilotVersion: PILOT_VERSION, medgemma: "ready", baseline: "not_configured" }]) {
      expect(isClinicalPilotStatus(invalid)).toBe(false);
    }
  });
});

import { describe, expect, it } from "vitest";
import { isClinicalPilotStatus } from "../clinicalPilotAccess";
import { PILOT_VERSION } from "../../../supabase/functions/studio-chat/pilot";

describe("Clinical Lab só aparece para quem está liberado", () => {
  it("aceita o status legítimo mesmo com o modelo ainda sem endpoint", () => {
    expect(isClinicalPilotStatus({ pilotVersion: PILOT_VERSION, baseline: "configured", medgemma: "not_configured" })).toBe(true);
  });
  it("recusa erro de permissão, formatos estranhos e versões antigas", () => {
    for (const invalid of [null, undefined, [], {}, true, { error: "Piloto indisponível para esta conta." }, { pilotVersion: "old", baseline: "configured", medgemma: "configured" }, { pilotVersion: PILOT_VERSION, baseline: "configured" }, { pilotVersion: PILOT_VERSION, medgemma: "ready", baseline: "configured" }]) {
      expect(isClinicalPilotStatus(invalid)).toBe(false);
    }
  });
});

import { describe, expect, it } from "vitest";
import { isClinicalPilotStatus } from "../clinicalPilotAccess";
import { PILOT_VERSION } from "../../../supabase/functions/studio-chat/pilot";

const models = { rapido: "configured", clinico: "configured", forte: "configured", medgemma: "not_configured" };

describe("Clinical Lab só aparece para quem está liberado", () => {
  it("aceita o status legítimo mesmo com o MedGemma ainda sem endpoint", () => {
    expect(isClinicalPilotStatus({ pilotVersion: PILOT_VERSION, models })).toBe(true);
  });
  it("recusa erro de permissão, formatos estranhos e versões antigas", () => {
    for (const invalid of [null, undefined, [], {}, true, { error: "Piloto indisponível para esta conta." },
      { pilotVersion: "synthetic-v1", baseline: "configured", medgemma: "configured" },
      { pilotVersion: "old", models },
      { pilotVersion: PILOT_VERSION, models: { ...models, forte: undefined } },
      { pilotVersion: PILOT_VERSION, models: { ...models, medgemma: "ready" } },
      { pilotVersion: PILOT_VERSION, models: [] }]) {
      expect(isClinicalPilotStatus(invalid)).toBe(false);
    }
  });
});

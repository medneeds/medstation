import { PILOT_VERSION } from "../../supabase/functions/studio-chat/pilot";

type ProviderState = "configured" | "not_configured";
export type ClinicalPilotStatus = { baseline: ProviderState; medgemma: ProviderState; pilotVersion: string };
const isProviderState = (x: unknown): x is ProviderState => x === "configured" || x === "not_configured";

/** Só o status devolvido pela studio-chat (que confere login, piloto ligado e liberação) mostra o Clinical Lab.
 * Não diz nada sobre o modelo estar respondendo. */
export function isClinicalPilotStatus(value: unknown): value is ClinicalPilotStatus {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return v.pilotVersion === PILOT_VERSION && isProviderState(v.baseline) && isProviderState(v.medgemma);
}

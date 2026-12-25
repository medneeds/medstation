import { PILOT_MODEL_IDS, PILOT_VERSION, type PilotModel } from "../../supabase/functions/studio-chat/pilot";

type ProviderState = "configured" | "not_configured";
export type ClinicalPilotStatus = { pilotVersion: string; models: Record<PilotModel, ProviderState> };
const isProviderState = (x: unknown): x is ProviderState => x === "configured" || x === "not_configured";

/** Só o status devolvido pela studio-chat (que confere login, piloto ligado e liberação) mostra o Clinical Lab.
 * Não diz nada sobre o modelo estar respondendo. */
export function isClinicalPilotStatus(value: unknown): value is ClinicalPilotStatus {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  if (v.pilotVersion !== PILOT_VERSION || !v.models || typeof v.models !== "object" || Array.isArray(v.models)) return false;
  const models = v.models as Record<string, unknown>;
  return PILOT_MODEL_IDS.every(id => isProviderState(models[id]));
}

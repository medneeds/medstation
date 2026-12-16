import { PILOT_VERSION } from "../../supabase/functions/studio-clinical-lab/pilot";

type ProviderState = "configured" | "not_configured";
export type ClinicalPilotStatus = { baseline: ProviderState; medgemma: ProviderState; pilotVersion: string };
const isProviderState = (x: unknown): x is ProviderState => x === "configured" || x === "not_configured";

/** Only the status returned by the authenticated, allowlisted Edge Function grants UI visibility.
 * It says nothing about provider reachability or clinical validity. */
export function isClinicalPilotStatus(value: unknown): value is ClinicalPilotStatus {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return v.pilotVersion === PILOT_VERSION && isProviderState(v.baseline) && isProviderState(v.medgemma);
}

import { parsePilotRequest, pilotPrompt, scorePilot, PILOT_VERSION, pilotAccessAllowed, validMedGemmaEndpoint, medGemmaResponseText, type PilotModel } from "./pilot.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });

export function createHandler(env: (name: string) => string | undefined, request: typeof fetch = fetch) {
function provider(which: PilotModel) {
  const prefix = which === "baseline" ? "STUDIO_BASELINE" : "STUDIO_MEDGEMMA";
  const endpoint = validMedGemmaEndpoint(env(prefix + "_ENDPOINT"));
  const token = env(prefix + "_TOKEN")?.trim();
  const model = env(prefix + "_MODEL")?.trim();
  return endpoint && token && model ? { endpoint, token, model } : null;
}

// Separate from regular Studio, payment services and all legacy AI gateways.
// Supabase ingress JWT verification stays enabled; auth.getUser is also verified here.
return async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
  if (env("STUDIO_PILOT_ENABLED") !== "true") return json({ error: "Piloto indisponível." }, 403);
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) return json({ error: "Não autorizado." }, 401);
    const supabaseUrl = env("SUPABASE_URL");
    const publishable = env("SUPABASE_PUBLISHABLE_KEY") || env("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !publishable) return json({ error: "Autenticação indisponível." }, 503);
    const auth = await request(new URL("/auth/v1/user", supabaseUrl), {
      headers: { Authorization: authorization, apikey: publishable },
      signal: AbortSignal.timeout(10000), redirect: "error",
    });
    if (!auth.ok) return json({ error: "Não autorizado." }, 401);
    const identity = await auth.json();
    if (typeof identity?.id !== "string") return json({ error: "Não autorizado." }, 401);
    if (!pilotAccessAllowed(env("STUDIO_PILOT_ENABLED"), "authenticated", identity.id, env("STUDIO_PILOT_USER_IDS"))) return json({ error: "Conta não liberada para o piloto." }, 403);
    const rawBody = await req.text();
    if (rawBody.length > 4096) return json({ error: "Requisição experimental inválida." }, 413);
    let body: unknown;
    try { body = JSON.parse(rawBody); } catch { return json({ error: "Requisição experimental inválida." }, 400); }
    if (body && typeof body === "object" && (body as { pilot?: unknown }).pilot === "status" && Object.keys(body).length === 1) {
      return json({ baseline: provider("baseline") ? "configured" : "not_configured", medgemma: provider("medgemma") ? "configured" : "not_configured", pilotVersion: PILOT_VERSION });
    }
    const pilot = parsePilotRequest(body);
    if (!pilot) return json({ error: "Use somente casos fictícios do catálogo." }, 400);
    const config = provider(pilot.model);
    if (!config) return json({ error: "Provedor experimental não configurado." }, 503);
    const prompt = pilotPrompt(pilot.scenario);
    const started = performance.now();
    const result = await request(config.endpoint, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(45000),
      headers: { Authorization: "Bearer " + config.token, "Content-Type": "application/json" },
      body: JSON.stringify({ model: config.model, messages: [{ role: "system", content: prompt.system }, { role: "user", content: prompt.user }], temperature: 0, max_tokens: 512 }),
    });
    if (!result.ok) {
      // Cold starts are an explicit non-result; never widen the inference budget or substitute a model.
      if (pilot.model === "medgemma" && result.status === 503) {
        try {
          const state = await result.json();
          if (state?.error?.code === "model_warming" && state?.retry_after === 15) {
            return json({ error: "MedGemma está sendo carregado. Aguarde 15 segundos e tente novamente.", code: "model_warming", retryAfterSeconds: 15 }, 503);
          }
        } catch { /* fail closed; don't surface provider contents */ }
      }
      if (pilot.model === "medgemma" && result.status === 429) {
        return json({ error: "MedGemma está ocupado. Aguarde e tente novamente.", code: "model_busy" }, 429);
      }
      return json({ error: "Provedor indisponível. Nenhum modelo substituto foi usado." }, 502);
    }
    const verified = medGemmaResponseText(await result.json(), config.model);
    if (verified === null) return json({ error: "Identidade ou resposta completa do modelo não confirmada." }, 502);
    const score = scorePilot(pilot.scenario, verified);
    if (!score) return json({ error: "Saída fora do formato experimental; resultado bloqueado." }, 422);
    return json({ ...score, pilotVersion: PILOT_VERSION, model: config.model, caseId: pilot.scenario.id, latencyMs: Math.round(performance.now() - started) });
  } catch {
    return json({ error: "Falha no experimento. Nenhum resultado clínico foi emitido." }, 502);
  }
};
}

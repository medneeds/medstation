import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { attachImagesToLastUser, CHAT_IMAGE_RULES, parseChatImages } from "../_shared/chat-images.ts";
import { completionText, MissingOpenRouterKeyError, openRouterChat, OpenRouterError, openRouterText } from "../_shared/openrouter.ts";
import { logAIUsage } from "../_shared/ai-logger.ts";
import { accessDeniedResponse, requirePlatformAccess } from "../_shared/access-control.ts";
import { fitStudioHistory, isStudioModel, MAX_STUDIO_CHARS, MAX_STUDIO_MESSAGES, MAX_STUDIO_SYSTEM_CHARS, STUDIO_MODELS } from "./models.ts";
import { parsePilotRequest, pilotPrompt, scorePilot, servedModelMatches, validMedGemmaEndpoint, PILOT_MODELS, PILOT_VERSION } from "./pilot.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const BASE = `Você é a IA do MedStation Studio, usada por médicos brasileiros. Responda em português do Brasil, de forma clara e direta.
Não invente dados clínicos, exames, doses ou referências. Se faltar informação, diga o que falta.
Não use títulos com # nem negrito/itálico com asteriscos; use títulos em MAIÚSCULAS, linhas em branco e marcadores.`;

type Msg = { role: "user" | "assistant"; content: string };

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { user, access } = await requirePlatformAccess(req);
    const body = await req.json().catch(() => null);
    if (body && Object.prototype.hasOwnProperty.call(body, "pilot")) {
      const approved = (Deno.env.get("STUDIO_PILOT_USER_IDS") ?? "").split(",").map(x => x.trim()).filter(Boolean);
      if (Deno.env.get("STUDIO_PILOT_ENABLED") !== "true" || (access.status !== "admin" && !approved.includes(user.id))) {
        return json({ error: "Piloto indisponível para esta conta." }, 403);
      }
      const medgemmaReady = Boolean(Deno.env.get("STUDIO_MEDGEMMA_TOKEN") && Deno.env.get("STUDIO_MEDGEMMA_MODEL") && validMedGemmaEndpoint(Deno.env.get("STUDIO_MEDGEMMA_ENDPOINT")));
      if (body.pilot === "status" && Object.keys(body).length === 1) {
        const models = Object.fromEntries(PILOT_MODELS.map(m => [m.id, m.id === "medgemma" && !medgemmaReady ? "not_configured" : "configured"]));
        return json({ pilotVersion: PILOT_VERSION, models });
      }
      const pilot = parsePilotRequest(body);
      if (!pilot) return json({ error: "Requisição experimental inválida. Use somente casos fictícios do catálogo." }, 400);
      const prompt = pilotPrompt(pilot.scenario);
      const messages = [{ role: "system" as const, content: prompt.system }, { role: "user" as const, content: prompt.user }];
      const started = performance.now();
      const spec = PILOT_MODELS.find(m => m.id === pilot.model)!;
      let raw = "";
      let modelId = "";
      let costUsd = 0;
      const log = (status: string, model: string, u?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; cost?: number }) =>
        void logAIUsage({ userId: user.id, assistant: "studio-lab", functionName: "studio-chat", model, inputTokens: u?.prompt_tokens, outputTokens: u?.completion_tokens, totalTokens: u?.total_tokens, costUsdOverride: spec.model ? u?.cost : 0, latencyMs: Math.round(performance.now() - started), status, metadata: { caseId: pilot.scenario.id, pilotVersion: PILOT_VERSION } });
      try {
        if (spec.model === null) {
          const endpoint = Deno.env.get("STUDIO_MEDGEMMA_ENDPOINT");
          const token = Deno.env.get("STUDIO_MEDGEMMA_TOKEN");
          const model = Deno.env.get("STUDIO_MEDGEMMA_MODEL");
          if (!medgemmaReady || !endpoint || !token || !model) return json({ error: "MedGemma ainda não está configurado." }, 503);
          const url = validMedGemmaEndpoint(endpoint)!;
          modelId = model;
          // Endpoint compatível com OpenAI aprovado para o MedGemma. Só o caso fictício fixo é enviado,
          // nunca id de conta ou histórico.
          const resp = await fetch(url, {
            method: "POST", redirect: "error", signal: AbortSignal.timeout(45000),
            headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ model, messages, temperature: 0, max_tokens: 256 }),
          });
          if (!resp.ok) { log("error", model); return json({ error: "MedGemma indisponível. Nenhum modelo substituto foi usado." }, 502); }
          const data = await resp.json();
          // Recusa modelo servido com outro nome.
          if (data.model !== model) { log("error", model); return json({ error: "Identidade do modelo não confirmada." }, 502); }
          raw = data.choices?.[0]?.message?.content ?? "";
          log("ok", model, data.usage);
        } else {
          // Experimento: sem cadeia de reserva. Se o modelo falhar, o resultado é bloqueado
          // em vez de vir de outro modelo com o rótulo errado.
          const { response } = await openRouterChat(
            { model: spec.model, messages, temperature: 0, max_tokens: 2000 },
            { fallbackModel: null, label: "studio-lab" },
          );
          if (!response.ok) { log("error", spec.model); return json({ error: "Modelo indisponível. Nenhum modelo substituto foi usado." }, 502); }
          const data = await response.json();
          if (!servedModelMatches(spec.model, data.model)) { log("error", spec.model); return json({ error: "Identidade do modelo não confirmada." }, 502); }
          modelId = data.model;
          raw = completionText(data);
          costUsd = typeof data.usage?.cost === "number" ? data.usage.cost : 0;
          log("ok", modelId, data.usage);
        }
        const score = typeof raw === "string" ? scorePilot(pilot.scenario, raw) : null;
        if (!score) return json({ error: "Saída fora do formato experimental; resultado bloqueado.", format: true }, 422);
        return json({ ...score, pilotVersion: PILOT_VERSION, model: modelId, pilotModel: pilot.model, caseId: pilot.scenario.id, latencyMs: Math.round(performance.now() - started), costUsd });
      } catch {
        return json({ error: "Falha no experimento. Nenhum resultado clínico foi emitido." }, 502);
      }
    }
    const model = body?.model;
    if (!isStudioModel(model)) return json({ error: "Modelo inválido" }, 400);
    const raw = Array.isArray(body?.messages) ? body.messages : [];
    const recent: Msg[] = raw
      .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string" && m.content.trim())
      .slice(-MAX_STUDIO_MESSAGES)
      .map((m: any) => ({ role: m.role, content: String(m.content).slice(0, MAX_STUDIO_CHARS * 2) }));
    const messages = fitStudioHistory(recent);
    if (!messages.length || messages[messages.length - 1].role !== "user") return json({ error: "Mensagem vazia" }, 400);
    if (messages[messages.length - 1].content.length > MAX_STUDIO_CHARS) return json({ error: "Mensagem muito longa" }, 400);
    const images = parseChatImages(body?.images);
    if (images === null) return json({ error: "Imagem inválida. Envie até 6 fotos JPEG, PNG ou WebP." }, 400);
    const custom = typeof body?.instructions === "string" ? body.instructions.slice(0, MAX_STUDIO_SYSTEM_CHARS).trim() : "";
    const system = custom ? `${BASE}\n\nINSTRUÇÕES DO ASSISTENTE PERSONALIZADO DO MÉDICO:\n${custom}` : BASE;

    const surface = STUDIO_MODELS.find((m) => m.id === model)!.surface;
    // Todos os modelos do Studio vão pelo OpenRouter (chat/completions). Se o escolhido
    // falhar por saldo/limite, o cliente tenta uma vez o modelo rápido.
    const started = Date.now();
    const { text, model: answered, usage } = await openRouterText(
      // Fotos vão direto para o modelo (todos os do Studio são multimodais), na última mensagem.
      { model, messages: [{ role: "system", content: images.length ? `${system}\n\n${CHAT_IMAGE_RULES}` : system }, ...attachImagesToLastUser(messages, images)], max_tokens: 16000 },
      { label: "studio-chat" },
    );
    const u = usage as { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; cost?: number } | undefined;
    void logAIUsage({ userId: user.id, assistant: "studio", functionName: "studio-chat", model: answered, inputTokens: u?.prompt_tokens, outputTokens: u?.completion_tokens, totalTokens: u?.total_tokens, costUsdOverride: u?.cost, latencyMs: Date.now() - started, status: "ok" });
    if (!text.trim()) return json({ error: "A IA não devolveu resposta. Tente de novo." }, 502);
    return json({ text, model, surface });
  } catch (error) {
    if (error instanceof Error && error.message === "ACCESS_REQUIRED") {
      return accessDeniedResponse((error as Error & { access?: any }).access);
    }
    if (error instanceof Error && error.message === "UNAUTHENTICATED") return json({ error: "Não autorizado" }, 401);
    if (error instanceof OpenRouterError) {
      console.error("studio-chat IA", error.status);
      if (error.status === 429) return json({ error: "Muitas mensagens seguidas. Aguarde alguns segundos." }, 429);
      if (error.status === 402) return json({ error: "Studio indisponível no momento." }, 402);
      return json({ error: "Não foi possível responder agora. Tente de novo." }, 502);
    }
    if (error instanceof MissingOpenRouterKeyError) {
      console.error("studio-chat: OPENROUTER_API_KEY ausente");
      return json({ error: "Studio indisponível no momento." }, 503);
    }
    console.error("studio-chat", error);
    return json({ error: "Não foi possível responder agora. Tente de novo." }, 500);
  }
});

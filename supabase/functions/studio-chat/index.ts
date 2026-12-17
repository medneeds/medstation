import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { MissingOpenRouterKeyError, OpenRouterError, openRouterText } from "../_shared/openrouter.ts";
import { logAIUsage } from "../_shared/ai-logger.ts";
import { accessDeniedResponse, requirePlatformAccess } from "../_shared/access-control.ts";
import { fitStudioHistory, isStudioModel, MAX_STUDIO_CHARS, MAX_STUDIO_MESSAGES, MAX_STUDIO_SYSTEM_CHARS, STUDIO_MODELS } from "./models.ts";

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
    const { user } = await requirePlatformAccess(req);
    const body = await req.json().catch(() => null);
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
    const custom = typeof body?.instructions === "string" ? body.instructions.slice(0, MAX_STUDIO_SYSTEM_CHARS).trim() : "";
    const system = custom ? `${BASE}\n\nINSTRUÇÕES DO ASSISTENTE PERSONALIZADO DO MÉDICO:\n${custom}` : BASE;

    const surface = STUDIO_MODELS.find((m) => m.id === model)!.surface;
    // Todos os modelos do Studio vão pelo OpenRouter (chat/completions). Se o escolhido
    // falhar por saldo/limite, o cliente tenta uma vez o modelo rápido.
    const started = Date.now();
    const { text, model: answered, usage } = await openRouterText(
      { model, messages: [{ role: "system", content: system }, ...messages], max_tokens: 16000 },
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

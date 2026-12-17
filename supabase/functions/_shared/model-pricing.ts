// Preços por 1M tokens (USD), conferidos em 16/12/2026. O custo real devolvido pelo OpenRouter (usage.cost)
// tem prioridade; esta tabela só vale quando ele não vem.
// Preços aproximados por 1M tokens (USD) para modelos de texto,
// e por minuto (USD) para modelos de fala. Ajuste conforme provider.
// Fonte: preços públicos OpenRouter + OpenAI/ElevenLabs (atualizar quando mudar).

export type Provider = "openrouter" | "openai" | "elevenlabs" | "unknown";

export interface ModelPrice {
  input: number;      // USD por 1M tokens de entrada  (chat/embed)
  output: number;     // USD por 1M tokens de saída    (chat)
  perMinute?: number; // USD por minuto de áudio       (STT)
  provider: Provider;
}

export const MODEL_PRICING: Record<string, ModelPrice> = {
  // Google Gemini via OpenRouter
  "google/gemini-3.6-flash":         { input: 0.075, output: 0.30, provider: "openrouter" },
  "google/gemini-3.7-flash":         { input: 0.075, output: 0.30, provider: "openrouter" },
  "google/gemini-3.1-pro-preview":   { input: 1.25,  output: 5.0,  provider: "openrouter" },
  "google/gemini-3-flash-preview":   { input: 0.50,  output: 3.0,  provider: "openrouter" },
  "google/gemini-2.5-flash-lite":    { input: 0.04,  output: 0.15, provider: "openrouter" },
  // OpenAI via OpenRouter (texto)
  "openai/gpt-6-astra":              { input: 10.0,  output: 50.0, provider: "openrouter" },
  "openai/gpt-6.2-sol":              { input: 2.0,   output: 10.0, provider: "openrouter" },
  "openai/gpt-5-nano":               { input: 0.05,  output: 0.40, provider: "openrouter" },
  "openai/gpt-5-mini":               { input: 0.25,  output: 2.0,  provider: "openrouter" },
  "openai/gpt-5":                    { input: 1.25,  output: 10.0, provider: "openrouter" },
  // OpenAI direto (STT — cobrado por minuto)
  "openai/whisper-1":                { input: 0, output: 0, perMinute: 0.006, provider: "openai" },
  // Transcrição pela IA da plataforma (estimativa por minuto)
  "openai/gpt-transcribe":           { input: 0, output: 0, perMinute: 0.006, provider: "openrouter" },
  // ElevenLabs direto (STT — cobrado por minuto; US$0.20/hora gravado e US$0.22/hora ao vivo)
  "elevenlabs/scribe_v2":            { input: 0, output: 0, perMinute: 0.2 / 60, provider: "elevenlabs" },
  "elevenlabs/scribe_v2_realtime":   { input: 0, output: 0, perMinute: 0.22 / 60, provider: "elevenlabs" },
  // Fallback
  "unknown":                         { input: 0, output: 0, provider: "unknown" },
};

/** Custo de chamada de texto (tokens). */
export function estimateCostUSD(
  model: string | null | undefined,
  input: number,
  output: number,
): number {
  const p = (model && MODEL_PRICING[model]) || MODEL_PRICING["unknown"];
  return ((input || 0) * p.input + (output || 0) * p.output) / 1_000_000;
}

/** Custo de STT (por minuto de áudio). */
export function estimateSTTCostUSD(
  model: string | null | undefined,
  seconds: number,
): number {
  const p = (model && MODEL_PRICING[model]) || MODEL_PRICING["unknown"];
  const perMin = p.perMinute ?? 0;
  return (Math.max(0, seconds) / 60) * perMin;
}

/** Deriva o provider a partir do id do modelo quando não informado explicitamente. */
export function providerFromModel(model: string | null | undefined): Provider {
  if (!model) return "unknown";
  if (MODEL_PRICING[model]) return MODEL_PRICING[model].provider;
  if (model.startsWith("openai/whisper")) return "openai";
  if (model.startsWith("elevenlabs/")) return "elevenlabs";
  if (model.startsWith("openai/") || model.startsWith("google/") || model.startsWith("anthropic/")) {
    return "openrouter";
  }
  return "unknown";
}

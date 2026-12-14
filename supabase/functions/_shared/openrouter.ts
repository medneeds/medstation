// Cliente único de IA da MedStation: OpenRouter (chat/completions), sem gateway de terceiros.
//
// Por que existe: o modelo forte (Mediscuss, evolução de UTI, PSF, Modo Escuta, Round,
// Studio, corretor) recebia 402 do OpenRouter quando o saldo não cobria o teto de
// resposta do modelo. Aqui toda chamada:
//   1) limita max_tokens (o OpenRouter reserva saldo pelo teto pedido);
//   2) se o modelo pedido falhar por saldo, limite ou instabilidade, tenta uma vez
//      o modelo de reserva, para o médico não ficar sem resposta.

export const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
import { FAST_MODEL, STRONG_MODEL } from "./ai-models.ts";
export { FAST_MODEL, STRONG_MODEL };

/** Teto padrão de resposta. Cobre notas e discussões longas sem reservar o máximo do modelo. */
export const DEFAULT_MAX_TOKENS = 12000;

/** Respostas que justificam tentar o modelo de reserva (saldo, limite, instabilidade). */
export const FALLBACK_STATUSES: ReadonlySet<number> = new Set([402, 408, 429, 500, 502, 503, 504]);

export type ChatMessage = { role: "system" | "user" | "assistant"; content: unknown };

export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  stream?: boolean;
  max_tokens?: number;
  temperature?: number;
  [key: string]: unknown;
}

export interface OpenRouterResult {
  response: Response;
  /** Modelo que de fato respondeu (o pedido ou o de reserva). */
  model: string;
  fellBack: boolean;
  /** Status da primeira tentativa quando houve troca de modelo. */
  firstStatus?: number;
}

export class MissingOpenRouterKeyError extends Error {
  constructor() {
    super("OPENROUTER_API_KEY não configurada");
  }
}

export function openRouterKey(): string {
  const key = Deno.env.get("OPENROUTER_API_KEY");
  if (!key) throw new MissingOpenRouterKeyError();
  return key;
}

/** Modelo de reserva padrão: o forte cai para o rápido; o rápido não tem reserva. */
export function defaultFallback(model: string): string | undefined {
  return model === FAST_MODEL ? undefined : FAST_MODEL;
}

export function shouldFallback(status: number): boolean {
  return FALLBACK_STATUSES.has(status);
}

/** Monta o corpo enviado ao OpenRouter, sempre com teto de resposta. */
export function buildBody(req: ChatRequest, model: string): Record<string, unknown> {
  const body: Record<string, unknown> = { ...req, model, max_tokens: req.max_tokens ?? DEFAULT_MAX_TOKENS };
  if (req.stream) body.stream_options = { include_usage: true, ...(req.stream_options as object ?? {}) };
  for (const k of Object.keys(body)) if (body[k] === undefined) delete body[k];
  return body;
}

function headers(key: string): HeadersInit {
  return {
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    "HTTP-Referer": "https://medstation-ai.com.br",
    "X-Title": "MedStation",
  };
}

async function post(key: string, body: Record<string, unknown>, fetchImpl: typeof fetch): Promise<Response> {
  try {
    return await fetchImpl(OPENROUTER_CHAT_URL, { method: "POST", headers: headers(key), body: JSON.stringify(body) });
  } catch (err) {
    console.error("[openrouter] falha de rede:", err instanceof Error ? err.message : err);
    return new Response(JSON.stringify({ error: "network" }), { status: 503 });
  }
}

/**
 * Chama o OpenRouter. Se o modelo pedido falhar com status de FALLBACK_STATUSES,
 * tenta uma vez o modelo de reserva (por padrão o rápido). Devolve a Response crua
 * (stream SSE no formato chat/completions quando stream=true).
 */
export async function openRouterChat(
  req: ChatRequest,
  opts: { fallbackModel?: string | null; label?: string; fetchImpl?: typeof fetch; key?: string } = {},
): Promise<OpenRouterResult> {
  const key = opts.key ?? openRouterKey();
  const fetchImpl = opts.fetchImpl ?? fetch;
  const label = opts.label ?? "openrouter";
  const fallback = opts.fallbackModel === null ? undefined : (opts.fallbackModel ?? defaultFallback(req.model));

  const first = await post(key, buildBody(req, req.model), fetchImpl);
  if (first.ok || !fallback || fallback === req.model || !shouldFallback(first.status)) {
    if (!first.ok) console.error(`[${label}] ${req.model} falhou: ${first.status} ${(await first.clone().text()).slice(0, 300)}`);
    return { response: first, model: req.model, fellBack: false };
  }

  const detail = (await first.text()).slice(0, 300);
  console.warn(`[${label}] ${req.model} falhou (${first.status}: ${detail}); usando ${fallback}`);
  const second = await post(key, buildBody(req, fallback), fetchImpl);
  if (!second.ok) console.error(`[${label}] reserva ${fallback} também falhou: ${second.status} ${(await second.clone().text()).slice(0, 300)}`);
  return { response: second, model: fallback, fellBack: true, firstStatus: first.status };
}

/** Texto da primeira escolha de uma resposta chat/completions não-stream. */
export function completionText(json: unknown): string {
  const c = (json as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]?.message?.content;
  if (typeof c === "string") return c;
  if (Array.isArray(c)) return c.map((p) => (typeof p?.text === "string" ? p.text : "")).join("");
  return "";
}

/** Atalho não-stream: devolve o texto ou lança OpenRouterError com o status final. */
export class OpenRouterError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function openRouterText(
  req: ChatRequest,
  opts: Parameters<typeof openRouterChat>[1] = {},
): Promise<{ text: string; model: string; fellBack: boolean; usage?: unknown }> {
  const { response, model, fellBack } = await openRouterChat({ ...req, stream: false }, opts);
  if (!response.ok) throw new OpenRouterError(response.status, `IA ${response.status}`);
  const json = await response.json();
  return { text: completionText(json), model, fellBack, usage: (json as { usage?: unknown }).usage };
}

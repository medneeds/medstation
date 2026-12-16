// Cliente único de IA da MedStation: OpenRouter (chat/completions), sem gateway de terceiros.
//
// Por que existe: o modelo forte (Mediscuss, evolução de UTI, PSF, Modo Escuta, Round,
// Studio, corretor) recebia 402 do OpenRouter quando o saldo não cobria o teto de
// resposta do modelo. Aqui toda chamada:
//   1) limita max_tokens (o OpenRouter reserva saldo pelo teto pedido);
//   2) se o modelo pedido falhar por saldo, limite ou instabilidade, tenta uma vez
//      o modelo de reserva, para o médico não ficar sem resposta.

export const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
import { BACKUP_MODEL, CLINICAL_MODEL, FAST_MODEL, STRONG_MODEL } from "./ai-models.ts";
export { BACKUP_MODEL, CLINICAL_MODEL, FAST_MODEL, STRONG_MODEL };

/** Teto padrão de resposta. Cobre notas e discussões longas sem reservar o máximo do modelo. */
export const DEFAULT_MAX_TOKENS = 12000;

/** Respostas que justificam tentar o modelo de reserva (saldo, limite, instabilidade). */
// 403/404 entram porque o provedor pode recusar a conta (ex.: Google bloqueou a chave em 15/12/2026)
// ou retirar o modelo; nesses casos o pedido em si está certo e outro modelo resolve.
export const FALLBACK_STATUSES: ReadonlySet<number> = new Set([402, 403, 404, 408, 429, 500, 502, 503, 504]);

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

function backupModel(): string {
  return Deno.env.get("AI_BACKUP_MODEL") || BACKUP_MODEL;
}

/** Cadeia de reserva padrão: texto clínico (forte e Sol) cobre um ao outro antes do rápido; os demais caem para o rápido e, depois, para outro provedor. */
export function defaultFallbacks(model: string): string[] {
  const peers = model === STRONG_MODEL ? [CLINICAL_MODEL] : model === CLINICAL_MODEL ? [STRONG_MODEL] : [];
  return [...peers, FAST_MODEL, backupModel()].filter((m, i, a) => m !== model && a.indexOf(m) === i);
}

/** Primeiro modelo de reserva (compatibilidade). */
export function defaultFallback(model: string): string | undefined {
  return defaultFallbacks(model)[0];
}

export function shouldFallback(status: number): boolean {
  return FALLBACK_STATUSES.has(status);
}

/** Monta o corpo enviado ao OpenRouter, sempre com teto de resposta. */
export function buildBody(req: ChatRequest, model: string): Record<string, unknown> {
  const body: Record<string, unknown> = { ...req, model, max_tokens: req.max_tokens ?? DEFAULT_MAX_TOKENS };
  // A reserva (gpt-5-mini) raciocina antes de responder; no esforço mínimo ela responde
  // no tempo de um modelo rápido, sem estourar o limite das funções.
  if (model !== req.model && model.startsWith("openai/gpt-5")) body.reasoning = { effort: "minimal" };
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

let creditRefused: (label: string, model: string) => void = () => {};
/** Avisa quando o OpenRouter recusa por saldo (402), mesmo que a reserva responda. */
export function onCreditRefused(fn: (label: string, model: string) => void) { creditRefused = fn; }

// Quem respondeu cada Response: as funções recebem só a Response crua, e sem isto o
// registro de uso gravaria o modelo pedido mesmo quando a reserva respondeu.
const servedBy = new WeakMap<Response, { model: string; requested: string; firstStatus?: number }>();

/** Modelo que de fato respondeu; sem rastro (chamada fora deste cliente), o pedido. */
export function servedModel(response: Response, requested: string): string {
  return servedBy.get(response)?.model ?? requested;
}

/** Metadados da troca para ai_usage_logs (mesmas chaves do agent-chat); vazio se não houve troca. */
export function fallbackMetadata(response: Response): { fallback_from?: string; first_status?: number } {
  const t = servedBy.get(response);
  return t && t.model !== t.requested ? { fallback_from: t.requested, first_status: t.firstStatus } : {};
}

/**
 * Chama o OpenRouter. Se o modelo pedido falhar com status de FALLBACK_STATUSES,
 * tenta uma vez o modelo de reserva (por padrão o rápido). Devolve a Response crua
 * (stream SSE no formato chat/completions quando stream=true).
 */
export async function openRouterChat(
  req: ChatRequest,
  opts: { fallbackModel?: string | null; fallbackModels?: string[]; label?: string; fetchImpl?: typeof fetch; key?: string } = {},
): Promise<OpenRouterResult> {
  const key = opts.key ?? openRouterKey();
  const fetchImpl = opts.fetchImpl ?? fetch;
  const label = opts.label ?? "openrouter";
  const chain = opts.fallbackModel === null
    ? []
    : (opts.fallbackModels ?? (opts.fallbackModel ? [opts.fallbackModel, ...defaultFallbacks(req.model)] : defaultFallbacks(req.model)))
      .filter((m, i, a) => m !== req.model && a.indexOf(m) === i);

  let model = req.model;
  let res = await post(key, buildBody(req, model), fetchImpl);
  if (res.status === 402) creditRefused(label, model);
  let firstStatus: number | undefined;
  for (const next of chain) {
    if (res.ok || !shouldFallback(res.status)) break;
    const detail = (await res.text()).slice(0, 300);
    firstStatus ??= res.status;
    console.warn(`[${label}] ${model} falhou (${res.status}: ${detail}); usando ${next}`);
    model = next;
    res = await post(key, buildBody(req, model), fetchImpl);
  }
  if (!res.ok) console.error(`[${label}] ${model} falhou: ${res.status} ${(await res.clone().text()).slice(0, 300)}`);
  servedBy.set(res, { model, requested: req.model, firstStatus });
  return { response: res, model, fellBack: model !== req.model, firstStatus };
}

/**
 * Substituto de fetch(OPENROUTER_CHAT_URL, init) para as funções antigas: lê o corpo
 * JSON, aplica teto e a cadeia de reserva, e devolve a Response final.
 */
export async function openRouterFetch(init: RequestInit & { label?: string }): Promise<Response> {
  const body = JSON.parse(String(init.body ?? "{}")) as ChatRequest;
  const { response } = await openRouterChat(body, { label: init.label ?? "openrouter-fetch" });
  return response;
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

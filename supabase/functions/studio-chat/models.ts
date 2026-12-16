// Modelos oferecidos no MedStation Studio (Beta). Espelhado em src/lib/studio.ts (um teste mantém iguais).
export type StudioSurface = "responses" | "chat-completions" | "messages";

export const STUDIO_MODELS = [
  { id: "openai/gpt-6-astra", label: "GPT (OpenAI)", surface: "responses" },
  { id: "anthropic/claude-sonnet-5", label: "Claude (Anthropic)", surface: "messages" },
  { id: "google/gemini-3.5-flash", label: "Gemini (Google)", surface: "chat-completions" },
] as const satisfies ReadonlyArray<{ id: string; label: string; surface: StudioSurface }>;

export type StudioModelId = (typeof STUDIO_MODELS)[number]["id"];
export const DEFAULT_STUDIO_MODEL: StudioModelId = "openai/gpt-6-astra";
export const MAX_STUDIO_MESSAGES = 40;
/** Mensagem do médico: cabe um prompt inteiro da Prompteca (40.000) e os dados do caso. */
export const MAX_STUDIO_CHARS = 50000;
/** Histórico enviado à IA por pergunta; o excedente sai do começo da conversa. */
export const MAX_STUDIO_HISTORY_CHARS = 200000;
/** Instruções de um assistente próprio (cabe um prompt longo trazido do ChatGPT). */
export const MAX_STUDIO_INSTRUCTIONS = 40000;
/** Campo "instructions" aceito pelo servidor: as instruções + o roteiro do criador de assistentes. */
export const MAX_STUDIO_SYSTEM_CHARS = MAX_STUDIO_INSTRUCTIONS + 6000;

/** Mantém as mensagens mais recentes que cabem no limite, começando por uma do médico; a última sempre fica, inteira. */
export function fitStudioHistory<T extends { role: string; content: string }>(messages: T[], max = MAX_STUDIO_HISTORY_CHARS): T[] {
  let total = 0;
  let start = messages.length;
  while (start > 0) {
    total += messages[start - 1].content.length;
    if (total > max && start < messages.length) break;
    start--;
  }
  while (start < messages.length - 1 && messages[start].role !== "user") start++;
  return messages.slice(start);
}

export function isStudioModel(id: unknown): id is StudioModelId {
  return typeof id === "string" && STUDIO_MODELS.some((m) => m.id === id);
}

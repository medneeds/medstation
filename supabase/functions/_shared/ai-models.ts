// Modelos de texto da MedStation (ids do OpenRouter). Sem imports nem Deno:
// usado pelas funções e pelos testes do frontend.
export const FAST_MODEL = "google/gemini-3-flash-preview";
export const STRONG_MODEL = "openai/gpt-6-astra";
/** Reserva de outro provedor, para quando o Google (Gemini) falhar ou recusar a conta. */
export const BACKUP_MODEL = "openai/gpt-5-mini";

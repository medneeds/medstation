// Modelos de texto da MedStation (ids do OpenRouter). Sem imports nem Deno:
// usado pelas funções e pelos testes do frontend.
export const FAST_MODEL = "google/gemini-3-flash-preview";
export const STRONG_MODEL = "openai/gpt-6-astra";
/**
 * Texto clínico do Mediscuss e do Modo Escuta, e primeira reserva da IA forte (Artur, 17/12/2026).
 * Na comparação com casos fictícios (ops/compare-ia) foi tão fiel quanto a forte, por cerca de 1/6 do custo;
 * o modelo rápido, como reserva, distorceu alergia e passou dose alta de dipirona.
 */
export const CLINICAL_MODEL = "openai/gpt-6.2-sol";
/** Reserva de outro provedor, para quando o Google (Gemini) falhar ou recusar a conta. */
export const BACKUP_MODEL = "openai/gpt-5-mini";

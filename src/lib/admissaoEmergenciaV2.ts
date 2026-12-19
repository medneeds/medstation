// Admissão Emergência 2.0: o alerta de dados pobres chega depois do documento, separado pelo
// marcador abaixo, e o app mostra como uma segunda mensagem (fora do texto copiado).
// Espelha supabase/functions/_shared/admissao-emergencia-v2.ts (um teste mantém os dois iguais).
export const DATA_ALERT_MARKER = "[[ALERTA_DADOS]]";
export const ADMISSAO_EMERGENCIA_V2_TEMPLATE = "emergencia_admissao_v2";

export function splitDataAlert(text: string): { document: string; alert: string } {
  const i = text.indexOf(DATA_ALERT_MARKER);
  if (i < 0) return { document: text.trim(), alert: "" };
  return { document: text.slice(0, i).trim(), alert: text.slice(i + DATA_ALERT_MARKER.length).trim() };
}

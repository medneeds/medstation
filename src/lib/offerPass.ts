// Black reaberta por link individual: espelho do slug do servidor
// (supabase/functions/_shared/one-time-purchase.ts) — um teste mantém os dois iguais.
export const BLACK_REOPEN_PLAN_SLUG = "black_reaberta_2026";

const pad = (n: number) => String(n).padStart(2, "0");

/** Milissegundos restantes em horas/minutos/segundos com dois dígitos (nunca negativo). */
export function splitCountdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    done: total === 0,
    hours: pad(Math.floor(total / 3600)),
    minutes: pad(Math.floor((total % 3600) / 60)),
    seconds: pad(total % 60),
  };
}

const SITE = "https://medstation-ai.com.br";

export function offerPassUrl(token: string): string {
  return `${SITE}/oferta/${token}`;
}

/** Mensagem pronta para WhatsApp/e-mail; o prazo citado é o mesmo do link. */
export function offerPassMessage(url: string): string {
  return `Oi! Aqui é o Artur, da MedStation. A Black acabou, mas reabri a condição só para você: o plano anual por R$ 399,90 (pagamento único no cartão), válido por 24 horas a partir de agora. Depois disso o link deixa de funcionar e o anual volta para R$ 999,90. Seu link pessoal: ${url}`;
}

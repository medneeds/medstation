// Recuperador de vendas: assinatura cuja renovação falhou (Stripe `past_due`).
// Regra pura (sem rede, sem imports): quem recebe qual e-mail, e quando o acesso entra em stand-by.
// Usada por payment-recovery-run (envio) e access-control (bloqueio). Testável no vitest.
//
// O aviso do dia 0 sai do stripe-webhook (modelo payment-failed), uma única vez por fatura. Depois:
//   check_in  dia 2   "aconteceu alguma coisa com o pagamento?"
//   warning   dia 5   avisa a DATA em que a conta entra em stand-by
//   standby   dia 7+  avisa que as ferramentas pausaram
//   last_call dia 14+ último e-mail, antes de o Stripe cancelar (~dia 18 a 21)

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const PAYMENT_RECOVERY_FLAG = "payment_recovery_auto";

/** Aviso do dia 0, reservado pelo webhook na mesma tabela; não faz parte da sequência agendada. */
export const FIRST_NOTICE_STEP = "first_notice";

export type PaymentRecoveryStep = "check_in" | "warning" | "standby" | "last_call";

export const CHECK_IN_DAYS = 2;
/** Dois dias antes do stand-by: quem está de plantão precisa de tempo para ver o e-mail. */
export const WARNING_DAYS = 5;
export const STANDBY_DAYS = 7;
export const LAST_CALL_DAYS = 14;
/** Aviso que sai do dia 6 em diante (quem já estava atrasado ao ligar): 48 h até o stand-by. */
export const LATE_WARNING_DAYS = 6;
export const LATE_WARNING_NOTICE_HOURS = 48;
/** Distância mínima entre o e-mail de stand-by e o último. */
export const LAST_CALL_GAP_DAYS = 5;

/** Janela de envio, no fuso de Fortaleza (UTC-3, sem horário de verão). */
export const SEND_FROM_HOUR = 8;
export const SEND_TO_HOUR = 20;

export type SentStep = { step: string; outcome: string; sentAt: string };

const ms = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
};

export function insideSendWindow(now: number): boolean {
  const hour = new Date(now - 3 * HOUR).getUTCHours();
  return hour >= SEND_FROM_HOUR && hour < SEND_TO_HOUR;
}

/** Só valem os envios deste episódio de atraso (um atraso antigo, já pago, não conta). */
function sentInEpisode(sent: SentStep[], step: PaymentRecoveryStep, since: number): number | null {
  for (const row of sent) {
    const at = ms(row.sentAt);
    if (row.step === step && row.outcome === "sent" && at !== null && at >= since) return at;
  }
  return null;
}

/** Data de stand-by que o e-mail de aviso promete, se ele sair agora. */
export function promisedStandbyAt(pastDueSince: string, warningAt: number): number {
  const since = ms(pastDueSince) ?? warningAt;
  if (warningAt < since + LATE_WARNING_DAYS * DAY) return since + STANDBY_DAYS * DAY;
  return warningAt + LATE_WARNING_NOTICE_HOURS * HOUR;
}

/**
 * Momento em que o acesso entra em stand-by, ou null se não entra.
 * Sem aviso ENTREGUE ao envio, não há stand-by: ninguém é bloqueado de surpresa.
 */
export function standbyStartsAt(pastDueSince: string | null, sent: SentStep[]): number | null {
  const since = ms(pastDueSince);
  if (since === null || !pastDueSince) return null;
  const warnedAt = sentInEpisode(sent, "warning", since);
  return warnedAt === null ? null : promisedStandbyAt(pastDueSince, warnedAt);
}

export function isInStandby(pastDueSince: string | null, sent: SentStep[], now: number): boolean {
  const at = standbyStartsAt(pastDueSince, sent);
  return at !== null && now >= at;
}

/** Próximo e-mail devido agora (null = nenhum). Nunca repete etapa e nunca pula o aviso. */
export function paymentRecoveryStepDue(input: {
  pastDueSince: string | null;
  sent: SentStep[];
  now: number;
}): PaymentRecoveryStep | null {
  const { pastDueSince, sent, now } = input;
  const since = ms(pastDueSince);
  if (since === null || now < since || !insideSendWindow(now)) return null;

  // Qualquer tentativa (enviada, bloqueada ou em andamento) conta como feita.
  const tried = new Set(sent.filter((r) => (ms(r.sentAt) ?? 0) >= since).map((r) => r.step));
  const days = (now - since) / DAY;

  if (!tried.has("warning")) {
    if (days >= WARNING_DAYS) return "warning";
    return days >= CHECK_IN_DAYS && !tried.has("check_in") ? "check_in" : null;
  }
  if (!isInStandby(pastDueSince, sent, now)) return null;
  if (!tried.has("standby")) return "standby";
  const standbySent = sentInEpisode(sent, "standby", since);
  if (
    standbySent !== null && !tried.has("last_call") && days >= LAST_CALL_DAYS &&
    now - standbySent >= LAST_CALL_GAP_DAYS * DAY
  ) return "last_call";
  return null;
}

/**
 * O aviso do dia 0 só sai na primeira tentativa de cobrança. O Stripe repete `invoice.payment_failed`
 * a cada nova tentativa, dias depois, e a chave contra repetição do Resend só vale 24 h.
 */
export function isFirstPaymentAttempt(attemptCount: unknown): boolean {
  return typeof attemptCount !== "number" || attemptCount <= 1;
}

/** Link de pagamento do Stripe (não exige login). Qualquer outro endereço cai na página da conta. */
export function safePayUrl(hostedInvoiceUrl: string | null | undefined, fallback: string): string {
  return hostedInvoiceUrl && /^https:\/\/invoice\.stripe\.com\//.test(hostedInvoiceUrl) ? hostedInvoiceUrl : fallback;
}

/** "Maria Clara Souza" -> "Maria"; "dr. joão lima" -> "João". */
export function firstName(fullName: string | null | undefined): string | undefined {
  const word = (fullName ?? "").trim().split(/\s+/).find((w) => !/^(dr|dra|doutor|doutora)\.?$/i.test(w));
  if (!word || word.includes("@")) return undefined;
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

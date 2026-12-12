// Link individual e temporário da Black reaberta (Artur, 12/12/2026).
//
// O admin gera um link para UM e-mail; ele vale 24 horas a partir da criação.
// Durante esse prazo, quem abre o link compra o anual pelo preço da Black
// (R$ 399,90, sem o bônus Arsenal Med). Vencido, revogado ou com outro
// e-mail, o checkout recusa: o cronômetro da página é o mesmo prazo que o
// servidor cobra, então a escassez é verdadeira (CDC art. 37).
//
// Regras puras e sem import: testáveis no Vitest e usadas pelas funções
// offer-pass, admin-offer-pass e guest-checkout.

/** Validade padrão de um link, em horas. */
export const OFFER_PASS_DEFAULT_HOURS = 24;
/** Teto de validade aceito pelo painel. */
export const OFFER_PASS_MAX_HOURS = 72;

export type OfferPassRow = {
  token: string;
  email: string;
  expires_at: string;
  revoked_at?: string | null;
  used_at?: string | null;
};

export type OfferPassStatus = "valid" | "expired" | "revoked" | "used";

const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;

/** 24 bytes aleatórios em base64url (32 caracteres): impossível de adivinhar. */
export function generateOfferPassToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function isOfferPassTokenShape(token: unknown): token is string {
  return typeof token === "string" && TOKEN_RE.test(token);
}

export function normalizeOfferEmail(email: unknown): string | null {
  if (typeof email !== "string") return null;
  const clean = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) ? clean : null;
}

/** Horas pedidas no painel, presas entre 1 e o teto. */
export function clampOfferHours(hours: unknown): number {
  const n = typeof hours === "number" ? hours : Number(hours);
  if (!Number.isFinite(n)) return OFFER_PASS_DEFAULT_HOURS;
  return Math.min(OFFER_PASS_MAX_HOURS, Math.max(1, Math.round(n)));
}

export function offerPassExpiry(now: number, hours: number = OFFER_PASS_DEFAULT_HOURS): string {
  return new Date(now + clampOfferHours(hours) * 3_600_000).toISOString();
}

export function offerPassStatus(row: OfferPassRow, now: number = Date.now()): OfferPassStatus {
  if (row.revoked_at) return "revoked";
  if (row.used_at) return "used";
  if (now >= Date.parse(row.expires_at)) return "expired";
  return "valid";
}

/** "artur@gmail.com" → "ar***@gmail.com": a página mostra para quem é sem expor o e-mail inteiro. */
export function maskOfferEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return "***";
  const head = user.slice(0, Math.min(2, Math.max(1, user.length - 1)));
  return `${head}***@${domain}`;
}

/**
 * Validade da sessão do Stripe: acompanha o prazo do link, dentro dos limites
 * do Stripe (mínimo de 30 minutos, e no máximo as 3 h usadas nos outros
 * checkouts). Retorna segundos Unix.
 */
export function checkoutExpiresAtForPass(expiresAtIso: string, now: number = Date.now()): number {
  const min = now + 31 * 60_000;
  const max = now + 3 * 3_600_000;
  const target = Math.min(max, Math.max(min, Date.parse(expiresAtIso)));
  return Math.floor(target / 1000);
}

/** Mensagem do checkout para cada motivo de recusa. */
export function offerPassRefusal(status: OfferPassStatus | "not_found" | "email_mismatch"): string {
  switch (status) {
    case "expired":
      return "Este link da Black já expirou. Os planos atuais estão na página inicial.";
    case "revoked":
    case "used":
      return "Este link da Black não está mais disponível.";
    case "email_mismatch":
      return "Este link foi gerado para outro e-mail.";
    default:
      return "Link da oferta inválido.";
  }
}

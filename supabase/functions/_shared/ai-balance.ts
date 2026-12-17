/** Abaixo disto (US$) o aviso sai. Dá alguns dias de folga no ritmo de uso de dez/2026. */
export const LOW_BALANCE_USD = 10;

export interface BalanceAlert { kind: "low" | "refused"; balance?: string; refused: number }

/** Decide se avisa. Sem permissão para ver o saldo, vale o sinal de pedido recusado por falta de crédito. */
export function balanceAlert(balance: number | null, refused: number): BalanceAlert | null {
  const shown = balance === null ? undefined : `US$ ${Math.max(0, balance).toFixed(2).replace(".", ",")}`;
  if (refused > 0) return { kind: "refused", balance: shown, refused };
  if (balance !== null && balance < LOW_BALANCE_USD) return { kind: "low", balance: shown, refused };
  return null;
}

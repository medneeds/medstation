/** Uma conversa do médico: só o assistente e a data do último uso. Nunca o conteúdo. */
export interface AssistantUse { agent_type: string; updated_at: string }

export const RANK_WINDOW_DAYS = 120;
const HALF_LIFE_DAYS = 30;
const DAY = 86_400_000;

/**
 * Assistentes do mais usado ao menos usado. Cada conversa vale 1 e perde metade do valor a cada 30 dias,
 * para a ordem acompanhar a rotina atual e não o que era usado meses atrás.
 */
export function rankAssistants(uses: AssistantUse[], now = Date.now()): string[] {
  const score = new Map<string, number>();
  for (const { agent_type, updated_at } of uses) {
    const age = Math.max(0, now - new Date(updated_at).getTime()) / DAY;
    if (!Number.isFinite(age) || age > RANK_WINDOW_DAYS) continue;
    score.set(agent_type, (score.get(agent_type) ?? 0) + 0.5 ** (age / HALF_LIFE_DAYS));
  }
  return [...score].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** Reordena a lista pelo ranking; quem ainda não foi usado fica depois, na ordem original. */
export function sortByRank<T extends { url: string }>(items: T[], rank: string[]): T[] {
  const pos = (item: T) => { const i = rank.indexOf(item.url.slice(1)); return i < 0 ? rank.length : i; };
  return [...items].sort((a, b) => pos(a) - pos(b));
}

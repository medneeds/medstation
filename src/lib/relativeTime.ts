/** "agora", "há 5 min", "há 2 h", "ontem", "há 3 dias" ou a data curta. */
export function relativeTime(iso: string, now = Date.now()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const min = Math.max(0, Math.floor((now - t) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const day = (ms: number) => { const d = new Date(ms); return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000); };
  const days = day(now) - day(t);
  if (days === 0) return `há ${Math.floor(min / 60)} h`;
  if (days === 1) return "ontem";
  if (days < 7) return `há ${days} dias`;
  return new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** Saudação pela hora local. */
export const greeting = (hour = new Date().getHours()): string => (hour >= 5 && hour < 12 ? "Bom dia" : hour >= 12 && hour < 18 ? "Boa tarde" : "Boa noite");

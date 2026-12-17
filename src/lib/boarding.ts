import { brl, DISPLAY_PRICING, type PlanSlug } from "@/lib/subscription-tiers";

/** MedStation Boarding: a porta de entrada. Preço sai sempre da tabela vigente; aqui fica só o que o plano promete. */
export const BOARDING = {
  name: "MedStation Boarding",
  path: "/boarding",
  roundMonthlyMinutes: 300,
  roundDailyMinutes: 60,
} as const;

export type BoardingPeriod = "monthly" | "yearly";
export const BOARDING_PLAN: Record<BoardingPeriod, PlanSlug> = { monthly: "pro_completo", yearly: "pro_completo_yearly" };
export const boardingPrice = (p: BoardingPeriod) => brl(DISPLAY_PRICING.bundle[p].now);

/** A linha completa. Só o Boarding está à venda; os outros aparecem como "Em breve", sem botão de compra. */
export const PLAN_LINE: { name: string; price: string | null; who: string; month: string; day: string | null }[] = [
  { name: "Boarding", price: boardingPrice("monthly"), who: "Para quem faz round de vez em quando", month: `${BOARDING.roundMonthlyMinutes} min`, day: `${BOARDING.roundDailyMinutes} min` },
  { name: "Express", price: "R$ 199,90", who: "Para quem passa visita todo dia útil", month: "1.200 min", day: "120 min" },
  { name: "First", price: "R$ 349,90", who: "Para quem cobre mais de um setor ou hospital", month: "2.400 min", day: "180 min" },
  { name: "Hub", price: null, who: "Para equipes e hospitais", month: "A definir", day: null },
];

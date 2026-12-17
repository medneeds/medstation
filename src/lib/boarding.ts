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
export const PLAN_LINE: { name: string; price: string | null; who: string; voice: string; round: string | null; day: string | null; signature: boolean }[] = [
  { name: "Boarding", price: boardingPrice("monthly"), who: "Para quem faz round de vez em quando", voice: "10 h", round: "5 h", day: "60 min", signature: false },
  { name: "Express", price: "R$ 199,90", who: "Para quem passa visita todo dia útil", voice: "30 h", round: "20 h", day: "120 min", signature: true },
  { name: "First", price: "R$ 349,90", who: "Para quem cobre mais de um setor ou hospital", voice: "60 h", round: "40 h", day: "180 min", signature: true },
  { name: "Hub", price: null, who: "Para equipes e hospitais", voice: "A definir", round: null, day: null, signature: false },
];

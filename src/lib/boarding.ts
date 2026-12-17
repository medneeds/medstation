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

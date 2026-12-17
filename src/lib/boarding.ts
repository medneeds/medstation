import { brl, DISPLAY_PRICING, type PlanSlug } from "@/lib/subscription-tiers";

/** MedStation Boarding: a porta de entrada. Preço sai sempre da tabela vigente; aqui fica só o que o plano promete. */
export const BOARDING = {
  name: "MedStation Boarding",
  path: "/boarding",
  voiceHours: 10,
  roundMonthlyMinutes: 300,
  roundDailyMinutes: 60,
} as const;

export type BoardingPeriod = "monthly" | "yearly";
export const BOARDING_PLAN: Record<BoardingPeriod, PlanSlug> = { monthly: "pro_completo", yearly: "pro_completo_yearly" };
export const boardingPrice = (p: BoardingPeriod) => brl(DISPLAY_PRICING.bundle[p].now);

/**
 * Os próximos da linha, ainda sem venda. Round não aparece como diferença entre planos (decisão do Artur, 17/12/2026):
 * o Boarding é a plataforma inteira. Os limites de Round por plano ficam em docs/linha-de-planos.md e voice-plan.ts.
 */
export const NEXT_PLANS: { name: string; price: string | null; who: string; voice: string | null; signature: boolean }[] = [
  { name: "Express", price: "R$ 199,90", who: "Para quem atende falando quase todos os dias.", voice: "30 horas", signature: true },
  { name: "First", price: "R$ 349,90", who: "Para quem usa voz o dia inteiro, em mais de um serviço.", voice: "60 horas", signature: true },
  { name: "Hub", price: null, who: "Para equipes e hospitais.", voice: null, signature: false },
];

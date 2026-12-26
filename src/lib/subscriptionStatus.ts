import type { AccessStatus } from "@/contexts/SubscriptionContext";

export interface SubscriptionFacts {
  accessStatus: AccessStatus;
  isLifetime: boolean;
  isAnnual: boolean;
  isTrial: boolean;
  subscriptionEnd: string | null;
  trialEndsAt: string | null;
  /** "recurring": renova sozinha. "one_time": pagamento único com data de fim. */
  billingKind: "recurring" | "one_time" | null;
  cancelsAtEnd: boolean;
}

export interface SubscriptionView {
  kind: "vitalicia" | "ativa" | "pendente" | "teste" | "sem" | "erro";
  label: string;
  title: string;
  text: string;
  action: "portal" | "planos" | null;
}

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }) : null);
const ALL = "A plataforma inteira está liberada: assistentes, modos, Prompteca e Studio.";

/** Quem já tem acesso garantido (pago, vitalício, cortesia ou equipe) não vê tela de venda. */
export const hasPlan = (s: Pick<SubscriptionFacts, "accessStatus" | "isLifetime" | "isTrial">): boolean =>
  s.isLifetime || (!s.isTrial && ["admin", "paid_active", "past_due", "standby", "courtesy_active"].includes(s.accessStatus));

export function describeSubscription(s: SubscriptionFacts): SubscriptionView {
  if (s.isLifetime) return { kind: "vitalicia", label: "Assinatura ativa", title: "MedStation Vitalícia", text: `${ALL} Sem cobranças e sem data para acabar.`, action: null };
  const end = day(s.subscriptionEnd);

  if (s.accessStatus === "paid_active") {
    const when = !end ? "" : s.billingKind === "recurring" && !s.cancelsAtEnd ? ` Renova em ${end}.` : ` Vale até ${end}, sem nova cobrança.`;
    // Sem saber o tipo de cobrança, mostra só a data, sem prometer renovação nem fim.
    const text = s.billingKind ? when : end ? ` Período atual até ${end}.` : "";
    return { kind: "ativa", label: "Assinatura ativa", title: s.isAnnual ? "MedStation Anual" : s.billingKind === "one_time" ? "MedStation 30 dias" : "MedStation Mensal", text: `${ALL}${text}`, action: s.billingKind === "one_time" ? null : "portal" };
  }
  if (s.accessStatus === "past_due") {
    return { kind: "pendente", label: "Pagamento pendente", title: s.isAnnual ? "MedStation Anual" : "MedStation Mensal", text: "Seu acesso continua liberado, mas a última cobrança não passou. Atualize o cartão para não perder o plano.", action: "portal" };
  }
  if (s.accessStatus === "standby") {
    return { kind: "pendente", label: "Em stand-by", title: "Sua MedStation está em stand-by", text: "A última renovação não foi confirmada e as ferramentas estão pausadas. Seus registros continuam disponíveis para consulta. Regularize o pagamento para reativar.", action: "portal" };
  }
  if (s.accessStatus === "admin") return { kind: "ativa", label: "Acesso ativo", title: "Equipe MedStation", text: `${ALL} Sem cobranças.`, action: null };
  if (s.isTrial || s.accessStatus === "trial_active") {
    const until = day(s.trialEndsAt ?? s.subscriptionEnd);
    return { kind: "teste", label: "Teste ativo", title: "Você está no período de teste", text: `${ALL}${until ? ` O teste vai até ${until}.` : ""}`, action: "planos" };
  }
  if (s.accessStatus === "courtesy_active") {
    const until = day(s.trialEndsAt);
    return { kind: "ativa", label: "Acesso ativo", title: "Acesso cortesia", text: `${ALL}${until ? ` Vale até ${until}.` : ""} Sem cobranças.`, action: null };
  }
  if (s.accessStatus === "verification_error") return { kind: "erro", label: "Não foi possível conferir", title: "Sua assinatura não mudou", text: "Não consegui consultar a situação agora. Toque em atualizar em alguns instantes.", action: null };
  return { kind: "sem", label: "Sem assinatura", title: s.accessStatus === "trial_expired" ? "Seu teste terminou" : "Nenhum plano ativo", text: "Sua conta e seus registros continuam guardados. Assine para voltar a usar tudo.", action: "planos" };
}

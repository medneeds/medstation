import { useEffect } from "react";
import { AnnualBonusCard } from "@/components/AnnualBonusCard";
import { SubscriptionCard } from "@/components/SubscriptionCard";
import { VoiceUsageCard } from "@/components/VoiceUsageCard";
import { useSubscription } from "@/contexts/SubscriptionContext";

/** Minha assinatura: confere a situação no momento em que abre e mostra só o que vale para esta conta. */
export default function Assinatura() {
  const { checkSubscription, isAnnual, accessActive, loading } = useSubscription();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void checkSubscription(); }, []);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <h1 className="text-4xl md:text-5xl">Assinatura</h1>
      <SubscriptionCard />
      {!loading && accessActive && <VoiceUsageCard />}
      {!loading && isAnnual && <AnnualBonusCard variant="member" />}
    </div>
  );
}

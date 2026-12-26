import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

type AvailableUpgrade = "consultorio_upgrade" | "agents_upgrade" | null;
export type AccessStatus =
  | "admin"
  | "paid_active"
  | "past_due"
  | "standby"
  | "courtesy_active"
  | "trial_active"
  | "trial_expired"
  | "verification_error"
  | "none";

type TrialSource = "signup" | "migration" | "legacy" | null;

interface SubscriptionContextType {
  /** Legacy compatibility: use accessActive for new access-control code. */
  subscribed: boolean;
  accessActive: boolean;
  accessStatus: AccessStatus;
  isPaidSubscriber: boolean;
  productId: string | null;
  productIds: string[];
  subscriptionEnd: string | null;
  hasAgents: boolean;
  hasConsultorio: boolean;
  availableUpgrade: AvailableUpgrade;
  isTrial: boolean;
  trialSource: TrialSource;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  /** Assinatura anual (recorrente) ou compra anual à vista — habilita o bônus. */
  isAnnual: boolean;
  /** Assinatura vitalícia: sem cobrança e sem data de fim. */
  isLifetime: boolean;
  billingKind: "recurring" | "one_time" | null;
  /** Cancelada, mas paga até o fim do período. */
  cancelsAtEnd: boolean;
  loading: boolean;
  checkSubscription: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const [subscribed, setSubscribed] = useState(false);
  const [accessActive, setAccessActive] = useState(false);
  const [accessStatus, setAccessStatus] = useState<AccessStatus>("none");
  const [isPaidSubscriber, setIsPaidSubscriber] = useState(false);
  const [productId, setProductId] = useState<string | null>(null);
  const [productIds, setProductIds] = useState<string[]>([]);
  const [subscriptionEnd, setSubscriptionEnd] = useState<string | null>(null);
  const [hasAgents, setHasAgents] = useState(false);
  const [hasConsultorio, setHasConsultorio] = useState(false);
  const [availableUpgrade, setAvailableUpgrade] = useState<AvailableUpgrade>(null);
  const [isTrial, setIsTrial] = useState(false);
  const [trialSource, setTrialSource] = useState<TrialSource>(null);
  const [trialStartedAt, setTrialStartedAt] = useState<string | null>(null);
  const [trialEndsAt, setTrialEndsAt] = useState<string | null>(null);
  const [isAnnual, setIsAnnual] = useState(false);
  const [isLifetime, setIsLifetime] = useState(false);
  const [billingKind, setBillingKind] = useState<"recurring" | "one_time" | null>(null);
  const [cancelsAtEnd, setCancelsAtEnd] = useState(false);
  const [loading, setLoading] = useState(true);

  const reset = () => {
    setSubscribed(false);
    setAccessActive(false);
    setAccessStatus("none");
    setIsPaidSubscriber(false);
    setProductId(null);
    setProductIds([]);
    setSubscriptionEnd(null);
    setHasAgents(false);
    setHasConsultorio(false);
    setAvailableUpgrade(null);
    setIsTrial(false);
    setTrialSource(null);
    setTrialStartedAt(null);
    setTrialEndsAt(null);
    setIsAnnual(false);
    setIsLifetime(false);
    setBillingKind(null);
    setCancelsAtEnd(false);
  };

  const checkSubscription = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        reset();
        setLoading(false);
        return;
      }

      const { data, error } = await supabase.functions.invoke("check-subscription");
      if (error) throw error;

      setSubscribed(data?.subscribed === true);
      setAccessActive(data?.access_active === true || data?.subscribed === true);
      setAccessStatus((data?.access_status as AccessStatus) || "none");
      setIsPaidSubscriber(data?.is_paid_subscriber === true);
      setProductId(data?.product_id || null);
      setProductIds(data?.product_ids || []);
      setSubscriptionEnd(data?.subscription_end || null);
      setHasAgents(data?.has_agents === true);
      setHasConsultorio(data?.has_consultorio === true);
      setAvailableUpgrade((data?.available_upgrade as AvailableUpgrade) || null);
      setIsTrial(data?.trial === true);
      setTrialSource((data?.trial_source as TrialSource) || null);
      setTrialStartedAt(data?.trial_started_at || null);
      setTrialEndsAt(data?.trial_ends_at || null);
      setIsAnnual(data?.annual === true);
      setIsLifetime(data?.lifetime === true);
      setBillingKind(data?.billing_kind === "recurring" || data?.billing_kind === "one_time" ? data.billing_kind : null);
      setCancelsAtEnd(data?.cancels_at_end === true);
    } catch (error) {
      console.error("[SubscriptionContext] Error checking subscription:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkSubscription();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // TOKEN_REFRESHED ocorre a cada renovação de token; revalidar a assinatura
      // nesse evento gerava chamadas em rajada e rate limit (429).
      if (event === "TOKEN_REFRESHED") return;
      if (session) {
        checkSubscription();
      } else {
        reset();
        setLoading(false);
      }
    });
    // Revalidação periódica mais espaçada (5 min) para não saturar a API de auth.
    const interval = setInterval(checkSubscription, 300000);
    return () => {
      subscription.unsubscribe();
      clearInterval(interval);
    };
  }, []);

  return (
    <SubscriptionContext.Provider value={{
      subscribed,
      accessActive,
      accessStatus,
      isPaidSubscriber,
      productId,
      productIds,
      subscriptionEnd,
      hasAgents,
      hasConsultorio,
      availableUpgrade,
      isTrial,
      trialSource,
      trialStartedAt,
      trialEndsAt,
      isAnnual,
      isLifetime,
      billingKind,
      cancelsAtEnd,
      loading,
      checkSubscription,
    }}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const context = useContext(SubscriptionContext);
  if (context === undefined) {
    throw new Error("useSubscription must be used within a SubscriptionProvider");
  }
  return context;
}

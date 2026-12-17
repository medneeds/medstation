import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, CalendarClock, CreditCard, ExternalLink, Infinity as InfinityIcon, Loader2, RefreshCw, TriangleAlert, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { supabase } from "@/integrations/supabase/client";
import { describeSubscription } from "@/lib/subscriptionStatus";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = { vitalicia: InfinityIcon, ativa: BadgeCheck, pendente: TriangleAlert, teste: CalendarClock, sem: CreditCard, erro: RefreshCw };

/** Situação da assinatura, a mesma em Assinatura e no Perfil. Quem já assina vê o plano e a gestão, nunca a venda. */
export function SubscriptionCard({ className }: { className?: string }) {
  const sub = useSubscription();
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  if (sub.loading) {
    return (
      <div className={cn("glass flex min-h-44 items-center justify-center gap-2 rounded-[2rem] p-8", className)} role="status">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Conferindo sua assinatura...
      </div>
    );
  }

  const s = describeSubscription(sub);
  const Icon = ICONS[s.kind];

  const openPortal = async () => {
    setOpening(true);
    // A aba abre já no clique; depois da espera o navegador do celular bloquearia.
    const tab = window.open("", "_blank");
    try {
      const { data, error } = await supabase.functions.invoke("customer-portal");
      if (error || !data?.url) throw error ?? new Error("sem endereço");
      if (tab) tab.location.href = data.url; else window.location.href = data.url;
    } catch {
      tab?.close();
      toast.error("Não consegui abrir a página de pagamento. Tente de novo em instantes ou fale com o suporte.");
    } finally {
      setOpening(false);
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    await sub.checkSubscription();
    setRefreshing(false);
  };

  return (
    <section aria-label="Situação da assinatura" className={cn("glass rounded-[2rem] p-6 md:p-8", className)}>
      <div className="flex items-start gap-4 md:gap-5">
        <span className="glass-orb h-14 w-14 rounded-[1.1rem] md:h-16 md:w-16"><Icon className="h-7 w-7" strokeWidth={1.8} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <p className="glass-muted text-sm font-medium">{s.label}</p>
          <h2 className="mt-0.5 text-2xl leading-tight md:text-3xl">{s.title}</h2>
          <p className="mt-2 max-w-[52ch] leading-relaxed">{s.text}</p>
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
        {s.action === "portal" && (
          <Button onClick={openPortal} disabled={opening} className="glass-cta h-12 rounded-full px-6 font-semibold">
            {opening ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ExternalLink className="h-4 w-4" aria-hidden="true" />}
            {s.kind === "pendente" ? "Regularizar pagamento" : "Gerenciar pagamento"}
          </Button>
        )}
        {s.action === "planos" && (
          <Button onClick={() => navigate("/pricing")} className="glass-cta h-12 rounded-full px-6 font-semibold">Ver planos</Button>
        )}
        <button type="button" onClick={refresh} disabled={refreshing} className="glass flex h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold">
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} aria-hidden="true" /> Atualizar situação
        </button>
      </div>
    </section>
  );
}

import { useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ArrowRight, Gift, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { trackCheckoutStarted } from "@/lib/analytics";
import { useToast } from "@/hooks/use-toast";
import { DISPLAY_PRICING, HAS_LAUNCH_DISCOUNT, brl } from "@/lib/subscription-tiers";
import { ANNUAL_BONUS } from "@/lib/annualBonus";
import { FormLegalNotice } from "@/components/legal/FormLegalNotice";
import { checkoutTracking } from "@/lib/conversion";

type Cycle = "monthly" | "yearly";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialCycle?: Cycle;
}

export function SubscribeNowDialog({ open, onOpenChange, initialCycle = "yearly" }: Props) {
  const [cycle, setCycle] = useState<Cycle>(initialCycle);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const monthly = DISPLAY_PRICING.bundle.monthly.now;
  const yearly = DISPLAY_PRICING.bundle.yearly.now;
  const saving = monthly * 12 - yearly;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      toast({ variant: "destructive", title: "E-mail inválido", description: "Confira o e-mail e tente de novo." });
      return;
    }
    setLoading(true);
    const plan = cycle === "yearly" ? "pro_completo_yearly" : "pro_completo";
    trackCheckoutStarted({
      origin: "lp3_hero_dialog",
      product: "pro_completo",
      plan,
      billing_period: cycle,
      price_brl: cycle === "yearly" ? yearly : monthly,
      auth_state: "guest",
    });
    try {
      const { data, error } = await supabase.functions.invoke("guest-checkout", {
        body: { tracking: checkoutTracking(), email: clean, product: "pro_completo", billingPeriod: cycle, plan },
      });
      if (error) throw error;
      if (!data?.url) throw new Error("Não foi possível abrir o pagamento.");
      window.location.href = data.url;
    } catch (err: any) {
      toast({ variant: "destructive", title: "Não deu certo", description: err?.message || "Tente novamente em instantes." });
      setLoading(false);
    }
  };

  const option = (c: Cycle) => (
    <button key={c} type="button" onClick={() => setCycle(c)} aria-pressed={cycle === c}
      className={`rounded-[1.25rem] p-4 text-left ${cycle === c ? "glass-cta" : "glass-in"}`}>
      <span className="block font-semibold">{c === "yearly" ? "Anual" : "Mensal"}</span>
      <span className="mt-1 block whitespace-nowrap text-2xl font-bold tracking-tight">{brl(c === "yearly" ? yearly : monthly)}</span>
      <span className="mt-1 block text-sm leading-snug">{c === "yearly" ? `À vista no cartão, economia de ${brl(saving)}` : "Por mês, cancele quando quiser"}</span>
      {HAS_LAUNCH_DISCOUNT && <span className="mt-1 block text-sm">Preço de lançamento</span>}
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-scope glass-work sales-dialog max-h-[92dvh] gap-0 overflow-y-auto rounded-[2rem] border-0 p-6 sm:max-w-md md:p-7">
        <DialogTitle className="pr-8 text-3xl leading-tight">Embarque no Boarding</DialogTitle>
        <DialogDescription className="glass-muted mt-1.5 text-base leading-relaxed">Assistentes, modos, Studio e 10 horas de voz por mês.</DialogDescription>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">{option("monthly")}{option("yearly")}</div>
          {cycle === "yearly"
            ? <p className="flex gap-2.5 leading-snug"><Gift className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /><span><strong className="font-semibold">{ANNUAL_BONUS.name} de bônus.</strong> {ANNUAL_BONUS.tagline}, vendido por {ANNUAL_BONUS.valueLabel}.</span></p>
            : <button type="button" onClick={() => setCycle("yearly")} className="min-h-11 text-left font-medium underline underline-offset-4">No anual, 2 meses saem de graça e vem o {ANNUAL_BONUS.name}</button>}
          <div>
            <label htmlFor="sub-email" className="font-medium">Seu e-mail</label>
            <Input id="sub-email" type="email" autoComplete="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={loading} className="mt-1.5 h-12 rounded-full px-5 text-base" autoFocus />
            <p className="glass-muted mt-2 text-sm">Seu acesso é criado com este e-mail logo após o pagamento.</p>
          </div>
          <button type="submit" disabled={loading} className="glass-cta flex h-14 w-full items-center justify-center gap-2 rounded-full text-lg font-semibold disabled:opacity-70">
            {loading ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Abrindo o pagamento</> : <>Ir para o pagamento <ArrowRight className="h-5 w-5" aria-hidden="true" /></>}
          </button>
          <p className="flex items-center justify-center gap-2 text-center font-medium"><ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" /> 7 dias para pedir o dinheiro de volta</p>
          <FormLegalNotice mentionsReminder />
        </form>
      </DialogContent>
    </Dialog>
  );
}

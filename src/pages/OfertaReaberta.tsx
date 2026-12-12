// Black MedStation reaberta por link individual (Artur, 12/12/2026).
// Página curta de propósito: oferta, cronômetro e um botão. O prazo vem do
// servidor (offer-pass) e é o mesmo que o guest-checkout cobra: quando o
// cronômetro zera, o pagamento é recusado — a escassez é real (CDC art. 37).
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, Clock, Loader2, Lock, ShieldCheck } from "lucide-react";
import { Seo } from "@/components/Seo";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { SiteFooter } from "@/components/SiteFooter";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { campaignUtm, trackCheckoutStarted, trackCtaClick } from "@/lib/analytics";
import { checkoutTracking } from "@/lib/conversion";
import { friendlyCheckoutError } from "@/lib/blackCheckout";
import { brl } from "@/lib/subscription-tiers";
import { BLACK_REOPEN_PLAN_SLUG, splitCountdown } from "@/lib/offerPass";

type PassInfo = {
  status: "valid" | "expired" | "revoked" | "used" | "not_found" | "error";
  expiresAt?: string;
  serverNow: string;
  email?: string;
  amountCents?: number;
  regularCents?: number;
};

const benefits = [
  "Os 12 assistentes clínicos e os 3 modos, todos liberados por 12 meses",
  "Modo Escuta: a consulta vira anamnese enquanto você atende",
  "Pagamento único no cartão, sem renovação automática",
];

function TimeBox({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex min-w-[4.5rem] flex-col items-center rounded-xl border border-offer-gold/40 bg-offer-gold/10 px-3 py-3">
      <span className="font-mono text-4xl font-bold tabular-nums text-offer-gold md:text-5xl">{value}</span>
      <span className="mt-1 text-[11px] uppercase tracking-wider text-offer-muted">{label}</span>
    </div>
  );
}

export default function OfertaReaberta() {
  const { token = "" } = useParams();
  const { toast } = useToast();
  const [info, setInfo] = useState<PassInfo | null>(null);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    supabase.functions
      .invoke("offer-pass", { body: { token } })
      .then(({ data, error }) => {
        if (!alive) return;
        const payload = (data ?? { status: "error", serverNow: new Date().toISOString() }) as PassInfo;
        if (error && !data) payload.status = "error";
        // Relógio do servidor: o cronômetro não depende da hora do celular.
        setOffset(Date.parse(payload.serverNow) - Date.now());
        setInfo(payload);
      });
    return () => {
      alive = false;
    };
  }, [token]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const remainingMs = info?.expiresAt ? Date.parse(info.expiresAt) - (now + offset) : 0;
  const t = useMemo(() => splitCountdown(remainingMs), [remainingMs]);
  const status = info?.status === "valid" && remainingMs <= 0 ? "expired" : info?.status;
  const price = (info?.amountCents ?? 39990) / 100;
  const regular = (info?.regularCents ?? 99990) / 100;
  const off = Math.round((1 - price / regular) * 100);

  const pay = async () => {
    if (loading || status !== "valid") return;
    setLoading(true);
    trackCtaClick({ cta: "black_reaberta_pay", section: "oferta_reaberta", destination: "checkout" });
    trackCheckoutStarted({
      origin: "black_reaberta",
      product: "pro_completo",
      plan: BLACK_REOPEN_PLAN_SLUG,
      billing_period: "yearly",
      price_brl: price,
      auth_state: "guest",
    });
    try {
      const { data, error } = await supabase.functions.invoke("guest-checkout", {
        body: {
          plan: BLACK_REOPEN_PLAN_SLUG,
          billingPeriod: "yearly",
          product: "pro_completo",
          offerPass: token,
          tracking: checkoutTracking(),
          utm: campaignUtm(),
        },
      });
      if (error) {
        let message = error.message;
        try {
          const body = await (error as { context?: Response }).context?.json();
          if (body?.error) message = body.error;
        } catch {
          /* mantém a mensagem */
        }
        throw new Error(message);
      }
      if (!data?.url) throw new Error("Não foi possível abrir o pagamento.");
      window.location.href = data.url;
    } catch (err) {
      toast({ variant: "destructive", title: "Não deu certo", description: friendlyCheckoutError((err as Error)?.message) });
      setLoading(false);
    }
  };

  return (
    <div className="dark flex min-h-screen flex-col bg-offer text-offer-foreground">
      <Seo
        title="Black MedStation reaberta — link pessoal"
        description="Oferta pessoal e temporária do plano anual da MedStation."
        path={`/oferta/${token}`}
        noIndex
      />
      <header className="mx-auto flex w-full max-w-xl items-center justify-between px-5 pt-6">
        <Logo size="sm" />
        <span className="flex items-center gap-1.5 text-xs text-offer-muted">
          <Lock className="h-3.5 w-3.5" /> Link pessoal
        </span>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-5 py-10">
        {!info && (
          <div className="flex justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-offer-gold" />
          </div>
        )}

        {info && status === "valid" && (
          <section className="text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-offer-hot/50 bg-offer-hot/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-offer-hot">
              <span className="h-2 w-2 animate-pulse rounded-full bg-offer-hot" /> Black reaberta só para você
            </p>
            <h1 className="mt-5 text-3xl font-bold leading-tight md:text-4xl">
              A Black acabou. Para você, ela volta por algumas horas.
            </h1>
            <p className="mt-3 text-offer-muted">
              Link gerado para <span className="font-medium text-offer-foreground">{info.email}</span>. Quando o tempo
              zerar, o preço volta para {brl(regular)} e este link deixa de funcionar.
            </p>

            <div className="mt-8 flex justify-center gap-2.5" role="timer" aria-label="Tempo restante da oferta">
              <TimeBox value={t.hours} label="horas" />
              <TimeBox value={t.minutes} label="min" />
              <TimeBox value={t.seconds} label="seg" />
            </div>

            <div className="mt-8 rounded-2xl border border-offer-border bg-black/20 p-6">
              <p className="text-sm text-offer-muted">
                Plano anual: de <span className="line-through">{brl(regular)}</span> por
              </p>
              <p className="mt-1 text-5xl font-bold tracking-tight md:text-6xl">{brl(price)}</p>
              <p className="mt-1 text-sm font-semibold text-offer-accent">{off}% off · pagamento único</p>

              <ul className="mt-6 space-y-2.5 text-left text-sm">
                {benefits.map((b) => (
                  <li key={b} className="flex gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-offer-accent" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>

              <Button
                onClick={pay}
                disabled={loading}
                className="mt-7 h-14 w-full animate-cta-pulse bg-offer-gold text-base font-semibold text-offer-gold-foreground hover:bg-offer-gold/90"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : `Garantir meus 12 meses por ${brl(price)}`}
              </Button>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-offer-muted">
                <ShieldCheck className="h-3.5 w-3.5" /> Garantia incondicional de 7 dias · cartão de crédito
              </p>
            </div>
            <p className="mt-6 text-xs text-offer-muted">
              {/* "De" = preço do anual cobrado hoje, nunca um preço futuro. */}
              Preço regular do plano anual hoje: {brl(regular)}. Oferta pessoal, intransferível e válida só até o fim do
              cronômetro. Não inclui o e-book Arsenal Med.
            </p>
          </section>
        )}

        {info && status !== "valid" && (
          <section className="py-16 text-center">
            <Clock className="mx-auto h-10 w-10 text-offer-muted" />
            <h1 className="mt-5 text-2xl font-bold">
              {status === "expired" ? "Este link expirou" : "Este link não está disponível"}
            </h1>
            <p className="mt-3 text-offer-muted">
              {status === "expired"
                ? "O prazo da Black reaberta terminou. Os planos atuais continuam disponíveis."
                : "Confira se o endereço foi copiado inteiro ou fale com a gente."}
            </p>
            <Button asChild className="mt-8 h-12 bg-offer-gold text-offer-gold-foreground hover:bg-offer-gold/90">
              <Link to="/pricing">Ver planos atuais</Link>
            </Button>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

import { ReactNode, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CalendarClock, CheckCircle2, CreditCard, Crown, LockKeyhole, Settings2, Sparkles } from "lucide-react";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { trackCtaClick, trackLifecycleEvent } from "@/lib/analytics";
import { BLACK_OFFER, blackStatus } from "@/lib/pricingSchedule";
import { brl } from "@/lib/subscription-tiers";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { isStandbyReadablePath } from "@/lib/standbyAccess";
import { hasSeenWelcomeTour } from "@/pages/WelcomeTour";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function formatDate(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export function TrialWelcomeDialog() {
  const { isTrial, trialSource, trialStartedAt, trialEndsAt, loading } = useSubscription();
  const [open, setOpen] = useState(false);

  const storageKey = useMemo(() => {
    if (!trialStartedAt) return null;
    return `medstation:trial-welcome:${trialStartedAt}`;
  }, [trialStartedAt]);

  useEffect(() => {
    if (loading || !isTrial || trialSource !== "signup" || !storageKey) return;

    // Acquisition/lifecycle events reflect the actual entitlement state and must
    // not depend on whether the user has completed the optional welcome tour.
    try {
      const pendingGoogleSignup = localStorage.getItem("ms_google_signup_pending");
      if (pendingGoogleSignup) {
        const pending = JSON.parse(pendingGoogleSignup) as { source?: string; destination?: string };
        trackLifecycleEvent("signup_completed", {
          source: pending.source ?? "oauth",
          auth_method: "google",
          destination: pending.destination ?? "/dashboard",
          trial_started_at: trialStartedAt,
        }, `google:${trialStartedAt ?? "signup"}`);
        localStorage.removeItem("ms_google_signup_pending");
      }
    } catch {
      /* acquisition attribution is best-effort */
    }

    trackLifecycleEvent("trial_started", {
      trial_source: trialSource,
      trial_started_at: trialStartedAt,
      trial_ends_at: trialEndsAt,
    }, trialStartedAt ?? undefined);
    trackLifecycleEvent("first_login", {
      trial_source: trialSource,
      trial_started_at: trialStartedAt,
    }, trialStartedAt ?? undefined);

    // The welcome dialog itself remains sequenced after /welcome-tour so the
    // first-run UX stays calm and we do not show two introductions at once.
    if (!hasSeenWelcomeTour()) return;

    try {
      if (localStorage.getItem(storageKey) !== "seen") {
        setOpen(true);
        trackLifecycleEvent("trial_welcome_viewed", {
          trial_source: trialSource,
          trial_ends_at: trialEndsAt,
        }, trialStartedAt ?? undefined);
      }
    } catch {
      setOpen(true);
    }
  }, [isTrial, loading, storageKey, trialSource, trialStartedAt, trialEndsAt]);

  const close = () => {
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, "seen");
      } catch {
        /* localStorage is best-effort only */
      }
    }
    setOpen(false);
  };

  if (!isTrial || trialSource !== "signup") return null;

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-left">
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="h-5 w-5" />
          </div>
          <DialogTitle className="font-display text-2xl">Seus 7 dias começaram.</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            Toda a MedStation está liberada durante o teste: Documentação, Decisão e Fluxo. Sem cartão de crédito.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <CalendarClock className="h-4 w-4 text-primary" />
            Acesso completo até {formatDate(trialEndsAt) ?? "o fim do período de teste"}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
            Você decide se quer assinar quando o teste terminar.
          </div>
        </div>

        <Button className="w-full" onClick={close}>Começar a usar</Button>
      </DialogContent>
    </Dialog>
  );
}

const ALWAYS_ACCESSIBLE_PATHS = new Set(["/settings", "/assinatura", "/pricing", "/precos", "/planos"]);

/** Renovação em aberto: as ferramentas pausam, os registros do médico continuam abertos. */
function StandbyCard() {
  const [opening, setOpening] = useState(false);

  const openPortal = async () => {
    setOpening(true);
    trackCtaClick({ cta: "standby_reactivate", section: "paywall", destination: "stripe_portal" });
    const { data, error } = await supabase.functions.invoke("customer-portal");
    if (error || !data?.url) {
      setOpening(false);
      toast.error("Não conseguimos abrir a página de pagamento. Tente de novo em instantes.");
      return;
    }
    window.location.href = data.url;
  };

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl items-center justify-center py-8">
      <Card className="w-full border-primary/20">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <CreditCard className="h-6 w-6" />
          </div>
          <CardTitle className="font-display text-2xl">Sua MedStation está em stand-by</CardTitle>
          <CardDescription className="mx-auto max-w-lg leading-relaxed">
            A última renovação não foi confirmada. Atualize o pagamento e as ferramentas voltam na sua conta.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl bg-muted/45 p-4 text-sm text-muted-foreground">
            Nada foi apagado. Seus pacientes, prescrições e documentos continuam disponíveis para consulta.
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button size="lg" onClick={openPortal} disabled={opening}>
              {opening ? "Abrindo..." : "Regularizar pagamento"}
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/patients">Ver meus pacientes</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function AccessContentGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { accessActive, accessStatus, trialEndsAt, loading } = useSubscription();
  const alwaysAccessible = ALWAYS_ACCESSIBLE_PATHS.has(pathname)
    || (accessStatus === "standby" && isStandbyReadablePath(pathname));

  useEffect(() => {
    if (loading || accessActive || alwaysAccessible) return;
    const dedupe = `${accessStatus}:${trialEndsAt ?? "none"}`;
    if (accessStatus === "trial_expired") {
      trackLifecycleEvent("trial_expired", {
        access_status: accessStatus,
        trial_ends_at: trialEndsAt,
      }, dedupe);
    }
    trackLifecycleEvent("paywall_viewed", {
      access_status: accessStatus,
      trial_ends_at: trialEndsAt,
      blocked_path: pathname,
    });
  }, [loading, accessActive, accessStatus, trialEndsAt, pathname, alwaysAccessible]);

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Verificando seu acesso...</div>;
  }

  if (accessActive || alwaysAccessible) return <>{children}</>;

  if (accessStatus === "verification_error") {
    return (
      <div className="py-16 text-center text-sm text-muted-foreground">
        Não conseguimos confirmar seu acesso agora. Atualize a página em instantes — nada foi alterado na sua conta.
      </div>
    );
  }

  if (accessStatus === "standby") return <StandbyCard />;

  const expired = accessStatus === "trial_expired";

  // Em novembro, quem está sem acesso entra, vê a conta e recebe só a Black.
  if (blackStatus() === "active") {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-2xl items-center justify-center py-8">
        <Card className="w-full overflow-hidden border-2 border-offer-gold bg-offer text-offer-foreground">
          <CardHeader className="text-center">
            <span className="mx-auto inline-flex items-center gap-2 rounded-full border border-offer-gold/40 bg-offer-gold/10 px-3 py-1 font-mono text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-offer-gold">
              Black MedStation · só até 30/11
            </span>
            <CardTitle className="mt-3 font-display text-2xl md:text-3xl">
              {expired ? "Seu teste terminou. Volte com a Black." : "Volte a usar a MedStation com a Black."}
            </CardTitle>
            <CardDescription className="mx-auto max-w-lg leading-relaxed text-offer-muted">
              Um ano inteiro por <span className="font-semibold text-offer-gold">{brl(BLACK_OFFER.amountCents / 100)}</span>, pagamento
              único no cartão, sem renovação automática e com garantia de 7 dias. Sua conta e seus dados continuam
              preservados.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl bg-offer-foreground/5 p-4 text-sm text-offer-muted">
              Com a Black, os assistentes, o Modo Escuta, o Modo Rotineiro, voz, OCR e geração de documentos voltam a funcionar
              na sua conta assim que o pagamento é confirmado.
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                asChild
                size="lg"
                className="bg-offer-gold text-offer-gold-foreground hover:bg-offer-gold/90"
                onClick={() => trackCtaClick({ cta: "black_paywall", section: "paywall", destination: "/black" })}
              >
                <Link to={`/black?utm_source=app&utm_medium=paywall&utm_campaign=${BLACK_OFFER.slug}`}>
                  <Crown className="mr-2 h-4 w-4" />
                  Garantir a Black
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-offer-border bg-transparent text-offer-foreground hover:bg-offer-foreground/10">
                <Link to="/settings">
                  <Settings2 className="mr-2 h-4 w-4" />
                  Minha conta
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl items-center justify-center py-8">
      <Card className="w-full border-primary/20">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <LockKeyhole className="h-6 w-6" />
          </div>
          <CardTitle className="font-display text-2xl">
            {expired ? "Seu teste de 7 dias terminou" : "Assine para continuar usando a MedStation"}
          </CardTitle>
          <CardDescription className="mx-auto max-w-lg leading-relaxed">
            {expired
              ? `Seu período gratuito terminou${trialEndsAt ? ` em ${formatDate(trialEndsAt)}` : ""}. Sua conta permanece ativa e seus dados continuam preservados.`
              : "Sua conta está ativa, mas é necessário ter um acesso válido para usar as ferramentas da plataforma."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl bg-muted/45 p-4 text-sm text-muted-foreground">
            Ao assinar, os assistentes, o Modo Escuta, o Modo Rotineiro, voz, OCR e geração de documentos são liberados novamente na sua conta.
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button asChild size="lg">
              <Link to="/pricing">
                <Crown className="mr-2 h-4 w-4" />
                Assinar MedStation
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/settings">
                <Settings2 className="mr-2 h-4 w-4" />
                Minha conta
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

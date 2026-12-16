import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { MailCheck, RefreshCw, ArrowLeft, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AuthScene } from "@/components/glass/AuthScene";
import { useToast } from "@/hooks/use-toast";

const RESEND_COOLDOWN = 45;

export default function ConfirmarEmail() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();

  const email = useMemo(() => {
    const fromState = (location.state as { email?: string } | null)?.email;
    return fromState || params.get("email") || "";
  }, [location.state, params]);

  // Tira o e-mail da barra de endereço (fica só no state da navegação): URLs vão
  // para histórico, logs e ferramentas de medição.
  useEffect(() => {
    if (!params.get("email") || !email) return;
    navigate(location.pathname, { replace: true, state: { ...(location.state as object | null), email } });
  }, [email, location.pathname, location.state, navigate, params]);

  const [seconds, setSeconds] = useState(RESEND_COOLDOWN);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const handleResend = async () => {
    if (!email) {
      navigate("/auth", { replace: true });
      return;
    }
    setSending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth?confirmed=1` },
      });
      if (error) throw error;
      toast({ title: "E-mail reenviado", description: "Confira sua caixa de entrada e o spam." });
      setSeconds(RESEND_COOLDOWN);
    } catch (err: any) {
      toast({ variant: "destructive", title: "Não foi possível reenviar", description: err.message });
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthScene scene={false}>
      <div className="glass space-y-6 rounded-[2.1rem] p-6 text-center sm:p-8">
        <div className="glass-orb mx-auto h-16 w-16 rounded-[1.2rem]">
          <MailCheck className="h-7 w-7" />
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl">
            Confirme seu e-mail
          </h1>
          <p className="glass-muted leading-relaxed">
            Enviamos um link de confirmação
            {email ? (
              <>
                {" "}para <span className="font-semibold [overflow-wrap:anywhere]">{email}</span>
              </>
            ) : null}
            . Abra o e-mail e clique no link para ativar sua conta. Depois você volta para a tela de entrada.
          </p>
        </div>

        <div className="glass-in space-y-3 rounded-3xl p-5 text-left">
          <div className="flex items-start gap-3 text-[0.95rem]">
            <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0" />
            <span>
              Enquanto o e-mail não é confirmado, o acesso fica bloqueado por segurança. Por isso o login ainda não funciona.
            </span>
          </div>
          <div className="flex items-start gap-3 text-[0.95rem]">
            <RefreshCw className="h-4 w-4 mt-0.5 shrink-0" />
            <span>Não chegou? Confira a caixa de spam ou reenvie o link abaixo.</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button
            onClick={handleResend}
            disabled={sending || seconds > 0}
            className="glass-cta h-[3.25rem] rounded-full px-6"
          >
            {sending
              ? "Reenviando..."
              : seconds > 0
                ? `Reenviar em ${seconds}s`
                : "Reenviar link de confirmação"}
          </Button>
          <Button asChild variant="ghost" className="glass-in h-[3.25rem] rounded-full px-6">
            <Link to="/auth">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Ir para o login
            </Link>
          </Button>
        </div>
      </div>
    </AuthScene>
  );
}

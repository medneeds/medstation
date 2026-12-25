import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { trackLifecycleEvent } from "@/lib/analytics";
import { markFreshLogin } from "@/lib/deviceGuard";

interface GoogleAuthButtonProps {
  label?: string;
  /** Path to send the user to after a successful sign-in. Defaults to /dashboard or location.state.from */
  redirectTo?: string;
  /** Hide the divider rendered below the button */
  hideDivider?: boolean;
  /** Mark this OAuth action as acquisition/signup instead of ordinary sign-in. */
  trackAsSignup?: boolean;
  /** Acquisition surface, such as lp3. */
  source?: string;
  /** Computador compartilhado marcado na tela de login. */
  sharedComputer?: boolean;
  /** Inicia o login ao montar (toque feito no topo instantâneo da landing). */
  autoStart?: boolean;
  /** Visual de vidro da tela de acesso. */
  glass?: boolean;
  /** Linha curta logo abaixo do botão (ex.: o que o Google dispensa). */
  hint?: string;
}

export function GoogleAuthButton({
  label = "Continuar com Google",
  redirectTo,
  hideDivider = false,
  trackAsSignup = false,
  source = "auth",
  sharedComputer = false,
  autoStart = false,
  glass = false,
  hint,
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const resolveDestination = () => {
    if (redirectTo) return redirectTo;
    const fromState = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
    return fromState && fromState !== "/auth" ? fromState : "/dashboard";
  };

  const handleGoogle = async () => {
    if (loading) return;
    setLoading(true);

    const destination = resolveDestination();
    const redirectUri = `${window.location.origin}${destination}`;
    markFreshLogin(sharedComputer);

    if (trackAsSignup) {
      trackLifecycleEvent("signup_started", {
        source,
        auth_method: "google",
        destination,
      });
      try {
        localStorage.setItem("ms_google_signup_pending", JSON.stringify({ source, destination }));
      } catch {
        /* acquisition attribution is best-effort */
      }
    }

    try {
      // O cliente Supabase (OAuth do Google no Auth próprio) só é baixado no primeiro clique,
      // mantendo o botão fora do caminho crítico da landing.
      const { supabase } = await import("@/integrations/supabase/client");
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectUri,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        const message = error.message ?? "Não foi possível continuar com o Google.";
        toast({
          title: "Erro ao entrar com Google",
          description: /popup|blocked/i.test(message)
            ? "Permita pop-ups para este site e tente novamente."
            : message,
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      // supabase.auth.signInWithOAuth redireciona o navegador para o Google; nada a fazer aqui.
      return;
    } catch (err) {
      console.error("Google sign-in error", err);
      toast({
        title: "Erro inesperado",
        description: "Não foi possível iniciar o login com Google. Tente novamente.",
        variant: "destructive",
      });
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoStart) void handleGoogle();
    // Só no primeiro mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <Button
        type="button"
        variant="outline"
        onClick={handleGoogle}
        disabled={loading}
        aria-busy={loading}
        aria-label={label}
        className={glass
          ? "h-[3.25rem] w-full gap-3 rounded-full border-0 bg-white text-[1.05rem] font-semibold text-[#14261f] shadow-[0_0_0_1px_rgb(13_70_52/0.12)] hover:bg-white/90 hover:text-[#14261f]"
          : "w-full h-11 gap-2 transition-all hover:scale-[1.01] active:scale-[0.99]"}
      >
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        ) : (
          <svg className="h-5 w-5" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34.7 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34.7 6.1 29.6 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.5 0 10.5-2.1 14.3-5.5l-6.6-5.6C29.6 34.6 26.9 36 24 36c-5.3 0-9.7-3.4-11.3-8l-6.6 5.1C9.6 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.3 5.6l6.6 5.6C41.9 36.5 44 30.7 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
        )}
        {loading ? "Conectando ao Google..." : label}
      </Button>
      {hint && <p className="-mt-2 text-center text-[0.9rem] font-medium">{hint}</p>}
      {!hideDivider && glass && (
        <div className="flex items-center gap-3 text-[0.9rem] font-medium">
          <span className="h-px flex-1 bg-[color:var(--glass-line)]" />ou com e-mail<span className="h-px flex-1 bg-[color:var(--glass-line)]" />
        </div>
      )}
      {!hideDivider && !glass && (
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">ou com email</span>
          </div>
        </div>
      )}
    </div>
  );
}

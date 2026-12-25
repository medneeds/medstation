import { useState, useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { armBrandIntro } from "@/components/auth/BrandIntro";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { signInSchema } from "@/lib/validations";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { FormLegalNotice } from "@/components/legal/FormLegalNotice";
import { trackLifecycleEvent } from "@/lib/analytics";
import { Eye, EyeOff, MailCheck, Lock } from "lucide-react";
import { AuthScene } from "@/components/glass/AuthScene";
import { SharedComputerToggle } from "@/components/auth/SharedComputerToggle";
import { markFreshLogin, getSharedPreference } from "@/lib/deviceGuard";

export default function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  // /auth?aba=teste abre direto em "Criar conta (teste gratuito)" — botão separado
  // do cabeçalho da /black (Artur, 03/11). Sem o parâmetro, abre em "Entrar".
  const [authTab, setAuthTab] = useState(() => (searchParams.get("aba") === "teste" ? "signup" : "signin"));
  const [loading, setLoading] = useState(false);

  const [resetLoading, setResetLoading] = useState(false);
  const [showSignInPassword, setShowSignInPassword] = useState(false);

  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");

  const [signUpEmail, setSignUpEmail] = useState("");
  const [signUpSent, setSignUpSent] = useState(false);
  const [resetEmail, setResetEmail] = useState("");

  // Destino pós-login: respeita rota pretendida (vinda de ProtectedRoute) ou /dashboard
  const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
  const destination = fromPath && fromPath !== "/auth" ? fromPath : "/dashboard";

  // Retorno da confirmação de e-mail: se o link já devolveu uma sessão válida,
  // o usuário entra direto (o efeito abaixo redireciona). Sem signOut, sem loop.
  const justConfirmed = searchParams.get("confirmed") === "1";
  const [confirmHandled, setConfirmHandled] = useState(!justConfirmed);

  // Link de redefinição de senha que caiu no login (e-mails antigos):
  // encaminha para a página de nova senha preservando o token do link.
  const isRecoveryLink = (() => {
    if (typeof window === "undefined") return false;
    const hash = window.location.hash.replace(/^#/, "");
    return /type=recovery/.test(hash) || /type=recovery/.test(window.location.search);
  })();

  useEffect(() => {
    if (!isRecoveryLink) return;
    navigate(`/reset-password${window.location.search}${window.location.hash}`, { replace: true });
  }, [isRecoveryLink, navigate]);


  useEffect(() => {
    if (!justConfirmed) return;
    toast({
      title: "E-mail confirmado",
      description: "Sua conta está ativa.",
    });
    setConfirmHandled(true);
    setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [justConfirmed]);


  useEffect(() => {
    if (!confirmHandled || isRecoveryLink) return;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate(destination, { replace: true });
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (_event === "PASSWORD_RECOVERY") {
        navigate("/reset-password", { replace: true });
        return;
      }
      if (session) {
        if (_event === "SIGNED_IN") armBrandIntro();
        navigate(destination, { replace: true });
      }
    });
    return () => subscription.unsubscribe();
  }, [navigate, destination, confirmHandled]);


  // Cadastro passwordless: apenas e-mail. O link cria a conta se não existir
  // ou entra na conta existente (sem criar novo trial).
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const email = signUpEmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      toast({ variant: "destructive", title: "E-mail inválido" });
      return;
    }
    setLoading(true);
    trackLifecycleEvent("signup_started", { source: "auth", auth_method: "email_magic_link" });
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: `${window.location.origin}/auth?confirmed=1`,
        },
      });
      if (error) {
        toast({
          variant: "destructive",
          title: "Não conseguimos enviar o link",
          description: error.message,
        });
        return;
      }
      setSignUpSent(true);
    } finally {
      setLoading(false);
    }
  };

  const [sharedComputer, setSharedComputer] = useState<boolean>(() => getSharedPreference());

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const validated = signInSchema.parse({ email: signInEmail, password: signInPassword });
      const { error } = await supabase.auth.signInWithPassword({
        email: validated.email, password: validated.password,
      });
      if (error) {
        const notConfirmed =
          /email not confirmed|not confirmed|email_not_confirmed/i.test(error.message) ||
          (error as any).code === "email_not_confirmed";

        if (notConfirmed) {
          toast({
            title: "Falta confirmar seu e-mail",
            description: "Abra o link que enviamos para ativar sua conta. Você pode reenviá-lo agora.",
          });
          navigate(`/confirmar-email?email=${encodeURIComponent(validated.email)}`, {
            state: { email: validated.email },
          });
          setLoading(false);
          return;
        }

        const msg = /invalid login credentials/i.test(error.message)
          ? "E-mail ou senha incorretos. Verifique os dados e tente novamente."
          : error.message;
        toast({ variant: "destructive", title: "Não foi possível entrar", description: msg });
        setLoading(false);
        return;
      }
      markFreshLogin(sharedComputer);
      armBrandIntro();
      navigate(destination, { replace: true });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Dados inválidos", description: error.errors?.[0]?.message || error.message });
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!resetEmail) {
      toast({ variant: "destructive", title: "Email necessário" });
      return;
    }
    try {
      setResetLoading(true);
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast({ title: "Email enviado", description: "Verifique sua caixa de entrada." });
      setResetEmail("");
    } catch (error: any) {
      toast({ variant: "destructive", title: "Erro", description: error.message });
    } finally {
      setResetLoading(false);
    }
  };

  const cta = "h-[3.25rem] w-full rounded-full text-[1.05rem] font-semibold";
  const field = "glass-field h-[3.25rem] rounded-2xl px-4 text-base placeholder:text-[hsl(var(--glass-muted))] md:text-base";

  return (
    <AuthScene>
      <div className="auth-card glass rounded-[2.1rem] p-5 sm:p-7">
        <h1 className="text-[1.9rem] leading-none sm:text-4xl">{authTab === "signup" ? "Teste gratuito" : "Área do assinante"}</h1>
        <p className="glass-muted mt-2 text-[0.97rem]">
          {authTab === "signup" ? "7 dias de acesso completo, sem cartão de crédito." : "Entre na sua conta para continuar."}
        </p>

        <Tabs value={authTab} onValueChange={setAuthTab} className="mt-4 w-full">
          <TabsList className="glass-in grid h-[3.25rem] w-full grid-cols-2 rounded-full p-1 text-inherit">
            {([["signin", "Entrar"], ["signup", "Criar conta"]] as const).map(([value, label]) => (
              <TabsTrigger key={value} value={value}
                className="h-full rounded-full text-base font-semibold data-[state=active]:bg-[hsl(var(--glass-cta))] data-[state=active]:text-[hsl(var(--glass-cta-ink))] data-[state=active]:shadow-none">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="signin" className="mt-4 flex flex-col gap-4">
            <GoogleAuthButton label="Continuar com Google" hint="Dispensa o código por e-mail" sharedComputer={sharedComputer} glass />

            <form onSubmit={handleSignIn} className="space-y-3.5" autoComplete="off">
              <div className="auth-fields space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="signin-email" className="text-[0.95rem] font-semibold">E-mail</Label>
                <Input
                  id="signin-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="seu@email.com"
                  value={signInEmail}
                  onChange={(e) => setSignInEmail(e.target.value)}
                  className={field}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="signin-password" className="text-[0.95rem] font-semibold">Senha</Label>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <button type="button" className="-my-2 py-2 text-[0.9rem] font-medium underline underline-offset-4">
                        Esqueci <span className="auth-long">minha senha</span>
                      </button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="rounded-3xl max-sm:w-[calc(100%-2rem)]">
                      <AlertDialogHeader>
                        <AlertDialogTitle>Recuperar senha</AlertDialogTitle>
                        <AlertDialogDescription>
                          Digite seu e-mail para receber um link de recuperação.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <Input
                        type="email"
                        aria-label="E-mail para recuperar a senha"
                        placeholder="seu@email.com"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        className="h-12 rounded-2xl text-base"
                      />
                      <AlertDialogFooter>
                        <AlertDialogCancel className="h-12 rounded-full">Cancelar</AlertDialogCancel>
                        <AlertDialogAction className="h-12 rounded-full" onClick={handlePasswordReset} disabled={resetLoading}>
                          {resetLoading ? "Enviando..." : "Enviar link"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
                <div className="relative">
                  <Input
                    id="signin-password"
                    type={showSignInPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Sua senha"
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                    className={`${field} pr-14`}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignInPassword((v) => !v)}
                    aria-label={showSignInPassword ? "Ocultar senha" : "Mostrar senha"}
                    aria-pressed={showSignInPassword}
                    className="absolute right-1 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl"
                  >
                    {showSignInPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>
              </div>
              <Button type="submit" className={cta} disabled={loading}>
                {loading ? "Entrando..." : "Entrar"}
              </Button>
              <p className="glass-muted flex items-start gap-2 text-[0.85rem] leading-snug">
                <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Acesso pessoal e intransferível. Não salve sua senha em computadores do hospital e não use a conta de outro médico.</span>
              </p>
            </form>

            {/* No computador a escolha vem antes do Google e do e-mail; no celular segue no fim */}
            <div className="lg:order-first">
              <SharedComputerToggle checked={sharedComputer} onCheckedChange={setSharedComputer} />
            </div>
          </TabsContent>

          <TabsContent value="signup" className="mt-4 space-y-4">
            {signUpSent ? (
              <div className="space-y-4" role="status">
                <div className="flex items-center gap-3">
                  <span className="glass-orb h-12 w-12 rounded-2xl"><MailCheck className="h-6 w-6" aria-hidden="true" /></span>
                  <p className="text-lg font-bold">Confira seu e-mail</p>
                </div>
                <p className="leading-relaxed">
                  Enviamos um link seguro para criar sua conta ou entrar. Ele foi enviado para{" "}
                  <strong className="[overflow-wrap:anywhere]">{signUpEmail.trim().toLowerCase()}</strong>.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button type="button" variant="ghost" className="glass-in h-12 rounded-full text-base" onClick={() => setSignUpSent(false)}>
                    Alterar e-mail
                  </Button>
                  <Button type="button" variant="ghost" className="glass-in h-12 rounded-full text-base" disabled={loading}
                    onClick={(e) => handleSignUp(e as unknown as React.FormEvent)}>
                    {loading ? "Enviando..." : "Reenviar link"}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <GoogleAuthButton label="Cadastrar com Google" trackAsSignup source="auth" glass />
                <form onSubmit={handleSignUp} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-email" className="text-[0.95rem] font-semibold">E-mail</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder="seu@email.com"
                      value={signUpEmail}
                      onChange={(e) => setSignUpEmail(e.target.value)}
                      className={field}
                      required
                    />
                  </div>
                  <Button type="submit" className={cta} disabled={loading}>
                    {loading ? "Enviando link..." : "Enviar link de acesso"}
                  </Button>
                  <p className="glass-muted text-center text-[0.9rem]">Sem senha: o link seguro chega no seu e-mail.</p>
                  <FormLegalNotice className="text-center [&]:text-[hsl(var(--glass-muted))]" />
                </form>
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AuthScene>
  );
}

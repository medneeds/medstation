import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { AuthScene } from "@/components/glass/AuthScene";
import { Eye, EyeOff, Loader2, KeyRound } from "lucide-react";

type Status = "checking" | "ready" | "invalid" | "done";

export default function ResetPassword() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [status, setStatus] = useState<Status>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resendEmail, setResendEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const finish = (ok: boolean) => {
      if (!cancelled) setStatus(ok ? "ready" : "invalid");
    };

    const run = async () => {
      const hash = window.location.hash.startsWith("#")
        ? new URLSearchParams(window.location.hash.slice(1))
        : new URLSearchParams();
      const query = new URLSearchParams(window.location.search);

      // Erro explícito vindo do link (expirado, já usado)
      if (hash.get("error") || query.get("error")) {
        finish(false);
        return;
      }

      // Formato novo: ?code=... (PKCE)
      const code = query.get("code");
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        window.history.replaceState({}, "", "/reset-password");
        if (!error) {
          finish(true);
          return;
        }
        // O próprio cliente pode já ter usado o código: confere a sessão abaixo
      }

      // Formato clássico: #access_token=...&type=recovery
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        window.history.replaceState({}, "", "/reset-password");
        if (!error) {
          finish(true);
          return;
        }
      }

      // Alguns clientes já processaram o link e criaram a sessão
      const { data: { session } } = await supabase.auth.getSession();
      finish(!!session);
    };

    void run();
    return () => { cancelled = true; };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast({ variant: "destructive", title: "Senha muito curta", description: "Use ao menos 8 caracteres." });
      return;
    }
    if (password !== confirm) {
      toast({ variant: "destructive", title: "As senhas não conferem" });
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setStatus("done");
      toast({ title: "Senha alterada", description: "Você já pode entrar com a nova senha." });
      setTimeout(() => navigate("/dashboard", { replace: true }), 1200);
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Não foi possível alterar a senha",
        description: err?.message || "Tente novamente ou peça um novo link.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyCode = async () => {
    const email = resendEmail.trim().toLowerCase();
    const token = code.replace(/\D/g, "");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      toast({ variant: "destructive", title: "Informe seu e-mail" });
      return;
    }
    if (token.length < 6) {
      toast({ variant: "destructive", title: "Código inválido", description: "O código tem 6 dígitos." });
      return;
    }
    setVerifying(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email, token, type: "recovery" });
      if (error) throw error;
      setCode("");
      setStatus("ready");
      toast({ title: "Código confirmado", description: "Agora escolha sua nova senha." });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Código não aceito",
        description: err?.message || "Confira o código ou peça um novo e-mail.",
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    const email = resendEmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      toast({ variant: "destructive", title: "E-mail inválido" });
      return;
    }
    setResending(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast({ title: "Link enviado", description: "Confira sua caixa de entrada e o spam." });
      setResendEmail("");
    } catch (err: any) {
      toast({ variant: "destructive", title: "Erro", description: err?.message || "Tente novamente." });
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthScene scene={false}>
        <Card className="glass rounded-[2.1rem] border-0 bg-transparent text-inherit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-2xl">
              <KeyRound className="h-5 w-5" />
              Criar nova senha
            </CardTitle>
            <CardDescription className="glass-muted text-base">
              {status === "invalid"
                ? "Este link expirou ou já foi usado."
                : status === "done"
                ? "Senha atualizada com sucesso."
                : "Defina a senha que você vai usar para entrar."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {status === "checking" && (
              <div className="flex items-center gap-2 text-muted-foreground py-6 justify-center">
                <Loader2 className="h-4 w-4 animate-spin" /> Validando seu link...
              </div>
            )}

            {status === "ready" && (
              <form onSubmit={handleSave} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-password">Nova senha</Label>
                  <div className="relative">
                    <Input
                      id="new-password"
                    className="glass-field h-[3.25rem] rounded-2xl text-base"
                      type={show ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Mínimo de 8 caracteres"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShow((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                      aria-label={show ? "Ocultar senha" : "Mostrar senha"}
                    >
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Confirmar nova senha</Label>
                  <Input
                    id="confirm-password"
                    className="glass-field h-[3.25rem] rounded-2xl text-base"
                    type={show ? "text" : "password"}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Repita a senha"
                    required
                  />
                </div>

                <Button type="submit" className="glass-cta h-[3.25rem] w-full rounded-full text-base" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Salvar nova senha
                </Button>
              </form>
            )}

            {status === "done" && (
              <Button className="h-[3.25rem] w-full rounded-full text-base" onClick={() => navigate("/dashboard", { replace: true })}>
                Ir para a plataforma
              </Button>
            )}

            {status === "invalid" && (
              <div className="space-y-4">
                <p className="glass-muted">
                  Por segurança, o link vale por pouco tempo e só pode ser usado uma vez.
                  Use o código de 6 dígitos que está no mesmo e-mail ou peça um novo envio.
                </p>
                <div className="space-y-2">
                  <Label htmlFor="resend-email">Seu e-mail</Label>
                  <Input
                    id="resend-email"
                    className="glass-field h-[3.25rem] rounded-2xl text-base"
                    type="email"
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="voce@exemplo.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="recovery-code">Código do e-mail</Label>
                  <Input
                    id="recovery-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="000000"
                    className="glass-field h-[3.25rem] rounded-2xl text-center text-lg tracking-[0.4em]"
                  />
                </div>
                <Button className="h-[3.25rem] w-full rounded-full text-base" onClick={handleVerifyCode} disabled={verifying}>
                  {verifying && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Confirmar código
                </Button>
                <Button variant="outline" className="h-[3.25rem] w-full rounded-full text-base" onClick={handleResend} disabled={resending}>
                  {resending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Enviar novo e-mail
                </Button>
                <Button variant="ghost" className="h-[3.25rem] w-full rounded-full text-base" onClick={() => navigate("/auth")}>
                  Voltar para o login
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
    </AuthScene>
  );
}

-- Recuperador de vendas: renovação que falhou no Stripe (payment-recovery-run).
-- Regra em supabase/functions/_shared/payment-recovery.ts. Uma linha por fatura + etapa.
-- first_notice é o aviso do dia 0, gravado pelo stripe-webhook mesmo com a flag desligada.
CREATE TABLE IF NOT EXISTS public.payment_recovery_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_subscription_id text,
  invoice_id text NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  step text NOT NULL CHECK (step IN ('first_notice', 'check_in', 'warning', 'standby', 'last_call')),
  amount_cents integer,
  outcome text NOT NULL DEFAULT 'sending' CHECK (outcome IN ('sending', 'sent', 'suppressed')),
  sent_at timestamptz NOT NULL DEFAULT now(),
  recovered_at timestamptz,
  UNIQUE (invoice_id, step)
);
CREATE INDEX IF NOT EXISTS idx_payment_recovery_subscription ON public.payment_recovery_emails (stripe_subscription_id);
GRANT SELECT ON public.payment_recovery_emails TO authenticated;
GRANT ALL ON public.payment_recovery_emails TO service_role;
ALTER TABLE public.payment_recovery_emails ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read payment recovery emails" ON public.payment_recovery_emails;
CREATE POLICY "Admins read payment recovery emails" ON public.payment_recovery_emails
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Começa desligado. Liga os e-mails E o stand-by; desligar libera o acesso na hora.
INSERT INTO public.feature_flags (key, description, enabled_global)
VALUES ('payment_recovery_auto', 'Recuperador de vendas: e-mails de renovação em aberto e stand-by após o aviso', false)
ON CONFLICT (key) DO NOTHING;

-- O agendamento NÃO fica aqui: ele depende do servidor. A produção é a VPS, e registrar a URL
-- do projeto antigo acionaria o ambiente errado. Passo a passo em docs/time-de-agentes.md.

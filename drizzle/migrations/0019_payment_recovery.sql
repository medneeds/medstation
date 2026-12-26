-- Recuperador de vendas: renovação que falhou no Stripe (payment-recovery-run).
-- Regra em supabase/functions/_shared/payment-recovery.ts. Uma linha por fatura + etapa.
CREATE TABLE IF NOT EXISTS public.payment_recovery_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_subscription_id text NOT NULL,
  invoice_id text NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  step text NOT NULL CHECK (step IN ('check_in', 'warning', 'standby', 'last_call')),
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

DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  CREATE EXTENSION IF NOT EXISTS pg_net;
  PERFORM cron.schedule(
    'payment-recovery-run',
    '37 * * * *',
    $cmd$
    SELECT net.http_post(
      url := 'https://rwiovxyftfbkvzbepfqi.supabase.co/functions/v1/payment-recovery-run',
      headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ3aW92eHlmdGZia3Z6YmVwZnFpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjEyNTQxMTgsImV4cCI6MjA3NjgzMDExOH0.J0f_RQxS2jKbCN_ZMh-5jyBHGPT7snOfaflHScWVkYg"}'::jsonb,
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
    $cmd$
  );
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'payment-recovery-run: agenda não registrada (%)', SQLERRM;
END
$$;

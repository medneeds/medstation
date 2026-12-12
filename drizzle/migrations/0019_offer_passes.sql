-- Links individuais e temporários da Black reaberta (Artur, 12/12/2026).
-- Um link = um e-mail com prazo (24 h por padrão). Regras puras em
-- supabase/functions/_shared/offer-pass.ts; só as funções (service role) leem e gravam.
CREATE TABLE IF NOT EXISTS public.offer_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE CHECK (token ~ '^[A-Za-z0-9_-]{32}$'),
  offer text NOT NULL DEFAULT 'black_reaberta_2026',
  email text NOT NULL,
  note text,
  expires_at timestamptz NOT NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  first_opened_at timestamptz,
  last_checkout_at timestamptz,
  checkout_session_id text,
  used_at timestamptz,
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_offer_passes_created ON public.offer_passes (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_offer_passes_email ON public.offer_passes (email);

-- Sem políticas: nenhum acesso pelo navegador (anon/authenticated); só service role.
ALTER TABLE public.offer_passes ENABLE ROW LEVEL SECURITY;

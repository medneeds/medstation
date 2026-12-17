-- Round multidisciplinar: vários setores, leitos na ordem da visita, equipe, marcação do leito em discussão,
-- vozes, cartão por leito (meta, alertas, pendências, segurança) e áudio com prazo de 30 dias.
-- Só acrescenta colunas; pode rodar de novo.
ALTER TABLE public.ward_round_sessions
  ADD COLUMN IF NOT EXISTS unit_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS plan jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS team jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS marks jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS speakers jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'live',
  ADD COLUMN IF NOT EXISTS audio_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS audio_purged_at timestamptz;
-- O prazo vale para rounds novos; os já gravados ficam sem data e não são apagados.
ALTER TABLE public.ward_round_sessions ALTER COLUMN audio_expires_at SET DEFAULT (now() + interval '30 days');

ALTER TABLE public.ward_round_items
  ADD COLUMN IF NOT EXISTS goal text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS alerts jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS tasks jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS safety jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS resolved jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS unit_label text,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

CREATE INDEX IF NOT EXISTS ward_round_sessions_audio_expiry_idx
  ON public.ward_round_sessions (audio_expires_at) WHERE audio_purged_at IS NULL;

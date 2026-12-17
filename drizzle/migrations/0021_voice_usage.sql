-- Minutos de voz usados no Modo Escuta e no Round (Artur, 17/12/2026). Só o servidor grava;
-- a pessoa lê o próprio uso. "ref" identifica o áudio, para uma nova tentativa não contar duas vezes.
CREATE TABLE IF NOT EXISTS public.voice_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('escuta', 'round')),
  ref text NOT NULL,
  seconds integer NOT NULL CHECK (seconds >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, ref)
);
CREATE INDEX IF NOT EXISTS voice_usage_user_time_idx ON public.voice_usage (user_id, created_at);
ALTER TABLE public.voice_usage ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Owner reads own voice usage" ON public.voice_usage;
CREATE POLICY "Owner reads own voice usage" ON public.voice_usage FOR SELECT TO authenticated USING (auth.uid() = user_id);
REVOKE ALL ON public.voice_usage FROM anon, authenticated;
GRANT SELECT ON public.voice_usage TO authenticated;
GRANT ALL ON public.voice_usage TO service_role;

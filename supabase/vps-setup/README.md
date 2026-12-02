# Setup self-hosted (VPS) — MedStation

Esta pasta reproduz o backend que roda na VPS (Supabase self-hosted via Dokploy).
Branch `medstation-new` = versão self-hosted (independente do Lovable, que fica no `main`).

## Ordem de aplicação (banco novo)
1. `../schema.sql` — schema `public` completo (69 tabelas, 32 funcs, 149 policies, 47 triggers). Fonte da verdade (as migrations em `../migrations/` são o histórico do Lovable, com drift).
2. `auth_triggers.sql` — 4 triggers em `auth.users` (as funções estão em `schema.sql`).
3. `storage.sql` — 5 buckets + 17 policies de `storage.objects`.
4. `cron.sql.template` — jobs pg_cron. Troque `<SERVICE_ROLE_KEY>` pela chave real. Deixe `active=false` até a virada.

## Edge functions
`../functions/` já está adaptado para self-host:
- IA/chat: OpenRouter (`openrouter.ai/api/v1/chat/completions`) em vez do gateway do Lovable.
- Transcrição: OpenAI `gpt-4o-transcribe` + fallback ElevenLabs `scribe_v2`.
- E-mail: Resend (API + SMTP no GoTrue).
- Imports `@supabase/supabase-js` via `npm:` (em vez de `esm.sh`).
- `main/` = roteador do edge-runtime; `deno.jsonc` = import map.

## Secrets (não versionados)
As chaves ficam em `app-secrets.env` na VPS (OpenRouter, OpenAI, ElevenLabs, Resend, Stripe, Bird, PostHog, Meta) + Google OAuth e SMTP no `.env` do compose. Nunca commitar.

## Frontend
Adaptado: telas admin usam `VITE_SUPABASE_URL`; login Google via `supabase.auth.signInWithOAuth` (GoTrue nativo).

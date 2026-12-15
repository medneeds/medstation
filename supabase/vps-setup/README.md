# Setup self-hosted (VPS) — MedStation

Esta pasta reproduz o backend que roda na VPS (Supabase self-hosted via Dokploy).
Versão self-hosted da MedStation, sem nenhum vínculo com a Lovable.

## Ordem de aplicação (banco novo)
1. `../schema.sql` — schema `public` completo (69 tabelas, 32 funcs, 149 policies, 47 triggers). Fonte da verdade (as migrations em `../migrations/` são o histórico do Lovable, com drift).
2. `auth_triggers.sql` — 4 triggers em `auth.users` (as funções estão em `schema.sql`).
3. `storage.sql` — 5 buckets + 17 policies de `storage.objects`.
4. `cron.sql.template` — jobs pg_cron. Troque `<SERVICE_ROLE_KEY>` pela chave real. Deixe `active=false` até a virada.

## Edge functions
`../functions/` já está adaptado para self-host:
- IA/chat: OpenRouter (`openrouter.ai/api/v1/chat/completions`) pelo cliente único `_shared/openrouter.ts` (teto de resposta + reserva no modelo rápido).
- Transcrição: OpenAI `gpt-4o-transcribe` + fallback ElevenLabs `scribe_v2`.
- E-mail: Resend (API + SMTP no GoTrue).
- Imports `@supabase/supabase-js` via `npm:` (em vez de `esm.sh`).
- `main/` = roteador do edge-runtime; `deno.jsonc` = import map.

## Secrets (não versionados)
As chaves ficam em `app-secrets.env` na VPS (OpenRouter, OpenAI, ElevenLabs, Resend, Stripe, Bird, PostHog, Meta) + Google OAuth e SMTP no `.env` do compose. Nunca commitar.

## Frontend
Adaptado: telas admin usam `VITE_SUPABASE_URL`; login Google via `supabase.auth.signInWithOAuth` (GoTrue nativo).

## E-mails de autenticação (opcional, recomendado)
Por padrão o GoTrue envia pelo SMTP (Resend) com os templates dele. Para usar os templates da MedStation
(incluindo "Pagamento confirmado: ative seu acesso"), ative o hook no `.env` do compose do GoTrue:
```
GOTRUE_HOOK_SEND_EMAIL_ENABLED=true
GOTRUE_HOOK_SEND_EMAIL_URI=http://functions:9000/auth-email-hook
GOTRUE_HOOK_SEND_EMAIL_SECRETS=v1,whsec_<base64 de 32 bytes>
```
e o mesmo valor em `SEND_EMAIL_HOOK_SECRET` no `app-secrets.env` das functions (mais `AUTH_PUBLIC_URL=https://api.medstation-ai.com.br/auth/v1`).

## Variáveis do frontend
`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_POSTHOG_API_KEY`, `VITE_POSTHOG_PROJECT_ID`, `VITE_POSTHOG_REGION`
(os antigos nomes `VITE_LOVABLE_CONNECTOR_POSTHOG_*` deixaram de ser lidos).

# MedStation

Documentação clínica acelerada com IA — https://medstation-ai.com.br

## Arquitetura

- **Frontend:** Vite + React + TypeScript + Tailwind + shadcn/ui.
- **Backend:** Supabase self-hosted na VPS (Dokploy), exposto em `https://api.medstation-ai.com.br`.
- **Edge functions:** `supabase/functions/` (roteador em `main/`).
- **IA de texto:** OpenRouter, sempre pelo cliente único `supabase/functions/_shared/openrouter.ts`.
- **Transcrição:** OpenAI + ElevenLabs. **E-mail:** Resend. **Pagamentos:** Stripe.

Setup do banco, das funções e dos segredos: `supabase/vps-setup/README.md`.

## Desenvolvimento local

```sh
npm ci
npm run dev      # http://localhost:8080
npm test         # vitest
npm run build
```

Variáveis do frontend ficam em `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_POSTHOG_*`).
Segredos de servidor nunca vão para o repositório.

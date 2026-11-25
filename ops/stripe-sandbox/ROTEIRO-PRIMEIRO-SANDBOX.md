# Roteiro do primeiro checkout no Stripe Sandbox

> Escrito pelo Claude em 25/11/2026. **Não executado.** Nenhuma chamada ao
> Stripe, nenhuma função publicada, nenhum GRANT aplicado. Os testes da seção
> final são locais e simulados: **não contam como checkout no Sandbox**.

Alvo: só a homologação (`qcvvwbbeuvawgccstyro`) e um Sandbox do Stripe.
Produção, Lovable e o modo real do Stripe ficam fora.

## 0. Antes de começar (Artur)

1. Criar o Sandbox no painel do Stripe e anotar a chave secreta de teste.
2. No Sandbox, criar o produto do plano **com o mesmo ID do modo real**,
   `prod_V4jGKeBPH2hGYg` (o SDK 18.5.0 documenta `id` opcional na criação do
   produto). Com outro ID, a assinatura fica `paid_active` mas não libera
   Assistentes nem Consultório, e o checkout anual (e o mensal a partir de
   01/12/2026) monta `price_data` com esse ID fixo no código. Ver a seção 7.
3. Criar no Sandbox o preço mensal desse produto e, se for testar o anual, o
   anual. Os IDs `price_…` serão novos (o Stripe gera).
4. Criar o endpoint de webhook de teste apontando para
   `https://qcvvwbbeuvawgccstyro.supabase.co/functions/v1/stripe-webhook`,
   com os eventos da seção 3, e anotar o segredo de assinatura.

## 1. Funções a publicar na homologação

| Função | `verify_jwt` | Papel no teste |
|---|---|---|
| `create-checkout` | sim | checkout de quem está logado (conta fictícia `homolog-medico@example.com`) |
| `complete-checkout` | não | retorno de `/obrigado?session_id=…` |
| `stripe-webhook` | não | grava assinatura e acesso |
| `check-subscription` | sim | o app pergunta se há acesso |
| `customer-portal` | sim | opcional, depois do primeiro checkout |
| `guest-checkout` | não | **fora** do primeiro teste (cria conta a partir do e-mail) |

## 2. Variáveis (só nomes; valores gravados pelo Artur nos Secrets da homologação)

| Variável | Valor esperado | Quem lê |
|---|---|---|
| `STRIPE_SECRET_KEY` | chave **de teste** (`sk_test_…`/`rk_test_…`); outra é recusada fora de produção | todas as funções de pagamento |
| `STRIPE_WEBHOOK_SECRET` | segredo do endpoint de teste | `stripe-webhook` |
| `STRIPE_PRICE_MONTHLY` | preço mensal do Sandbox; não pode ser ID do modo real | `create-checkout`, `guest-checkout` |
| `STRIPE_PRICE_YEARLY` | opcional; preço anual do Sandbox | idem |
| `STRIPE_REFERRAL_COUPON` | opcional; deixar **ausente** no primeiro teste | `create-checkout` |
| `APP_BASE_URL` | origem do app local ou do preview de homologação | retornos e links do webhook |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | fornecidas pela plataforma | — |

Têm de ficar **ausentes**: `LOVABLE_API_KEY` e `LOVABLE_SEND_URL` (e-mails),
`META_CAPI_ACCESS_TOKEN` e `META_CAPI_TEST_EVENT_CODE` (Meta),
`ARSENAL_BONUS_ENABLED` e `ARSENAL_BONUS_ENDPOINT` (bônus Arsenal Med; sem
elas o bônus fica desligado fora de produção).

## 3. Eventos do endpoint de teste

`checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`checkout.session.async_payment_failed`, `checkout.session.expired`,
`customer.subscription.created`, `customer.subscription.updated`,
`customer.subscription.deleted`, `invoice.paid`, `invoice.payment_succeeded`,
`invoice.payment_failed`, `invoice.payment_action_required`.

## 4. GRANT mínimo para o fluxo de pagamento (precisa de autorização)

O fluxo lê três das 18 tabelas antigas que hoje não têm privilégio para
`service_role`. Só leitura, só elas:

| Tabela | Quem lê |
|---|---|
| `profiles` | `stripe-webhook` (nome para o e-mail), `_shared/access-control.ts` (trial) |
| `courtesy_access` | `_shared/access-control.ts` |
| `referrals` | `check-subscription`, `create-checkout` |

```sql
-- Aplicar: somente em qcvvwbbeuvawgccstyro
grant select on public.profiles, public.courtesy_access, public.referrals to service_role;
```

```sql
-- Reverter (exata; não usa REVOKE ALL e não toca o SELECT de authenticated do 001)
revoke select on public.profiles, public.courtesy_access, public.referrals from service_role;
```

É um subconjunto da fase 2 (`../supabase-homologacao/plano/002_*`). Se a fase
2 inteira for aplicada antes, este passo some, e a reversão passa a ser a da
fase 2.

## 5. O teste, em ordem

1. App local contra a homologação (`ops/frontend-homologacao/rodar-teste-login-local.sh`),
   login com a conta fictícia.
2. Assinar o **mensal** com o cartão de teste `4242 4242 4242 4242`.
3. Conferir, nesta ordem:
   - a volta para `APP_BASE_URL/obrigado?success=true&…&session_id=…`;
   - `stripe_webhook_events`: os eventos chegaram, cada um uma vez;
   - `stripe_subscriptions`: a assinatura com o produto `prod_V4jGKeBPH2hGYg`;
   - `check-subscription`: `access_active` verdadeiro, `has_agents` e
     `has_consultorio` verdadeiros, sem `admin`, cortesia ou trial;
   - nenhum envio em `email_send_log`, nenhuma chamada ao Arsenal Med.
4. Só depois, num segundo teste: o anual, que é à vista e segue outro caminho
   (`stripe_one_time_purchases`, `access_period = annual_12m`).

## 6. Desfazer

1. Despublicar as funções da seção 1.
2. Apagar os Secrets da seção 2.
3. Rodar a reversão do GRANT (seção 4).
4. No Stripe: desativar o endpoint de teste (o Sandbox não cobra).
5. Opcional: apagar as linhas de teste em `stripe_webhook_events`,
   `stripe_subscriptions` e `user_access` da conta fictícia.

## 7. Mapeamento do produto: as duas opções

O ID `prod_V4jGKeBPH2hGYg` está fixo em cinco arquivos de código:
`_shared/access-control.ts` (libera os módulos), `_shared/pricing-schedule.ts`
(mensal depois de 01/12/2026), `_shared/one-time-purchase.ts` (anual à vista e
Pix), `src/lib/subscription-tiers.ts` (app) e `admin-list-subscribers`.

| | A. Mesmo ID no Sandbox (escolhida) | B. Configuração explícita de homologação |
|---|---|---|
| Mudança de código | nenhuma | os cinco arquivos + uma variável nova |
| Risco em produção | nenhum (código de produção igual) | a variável precisa ser ignorada em produção, senão um valor errado muda o que libera acesso |
| Checkout anual e mensal pós-01/12 | funciona (o produto existe no Sandbox) | só funciona se os cinco pontos lerem a variável |
| Suposição não verificada | a API aceita `id` na criação e o ID está livre no Sandbox novo (o SDK documenta o campo; não chamei a API) | que nenhum outro ponto (relatórios, painel admin, app) dependa do ID fixo |

Se a criação com `id` for recusada no Sandbox, a saída é a B, num PR próprio
com teste para a guarda de produção. Não testar a Black (produto
`prod_VXxBDmIzduPvt1`, só até 30/11) no primeiro checkout.

A partir de 01/12/2026, novas assinaturas mensais não usam mais
`STRIPE_PRICE_MONTHLY` (cobram R$ 99,90 por `price_data`), mas a variável
continua obrigatória fora de produção para o checkout abrir.

## Testes locais desta rodada (simulados, não são checkout)

| Teste | Resultado |
|---|---|
| `src/lib/__tests__/sandbox-access-resolution.test.ts`: executa `resolveUserAccess` com Stripe e Supabase simulados | 6 de 6. Mensal com o produto do plano vira `paid_active` com Assistentes e Consultório, sem admin, cortesia nem trial. Com outro ID de produto: pago, sem liberar nada. Anual marca `isAnnual`; mensal e Pix de 30 dias não marcam. Sem pagamento, nada é liberado |
| `src/lib/__tests__/sandbox-checkout-webhook-flow.test.ts`: executa `create-checkout`, `stripe-webhook` e `resolveUserAccess` com Stripe e Supabase em memória; `fetch` proibido | 11 de 11. Checkout mensal usa o Price do Sandbox; depois de 01/12 e no anual, `price_data` com o ID fixo; chave real recusada. Webhook: assinatura forjada recusada; reentrega do mesmo evento ignorada; falha e reentrega concluem em 2 tentativas; outro evento da mesma sessão anual não concede de novo. Acesso mensal após o webhook: `paid_active` com Assistentes e Consultório, sem admin, cortesia nem trial; anual separado (`isAnnual`). Nenhum e-mail, nenhuma chamada de rede |
| Suíte inteira (`NODE_OPTIONS=--no-webstorage npx vitest run`) | 711 de 711 |
| Assinatura do webhook (`STRIPE_DIR=<pasta com stripe 18.5.0> rodar-teste-local-webhook.sh`, SDK real) | 5 de 5 |

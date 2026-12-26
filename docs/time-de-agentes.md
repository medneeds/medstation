# Time de agentes da MedStation

Regra geral: **rotina com regra fixa roda no servidor** (24 h, barata, testável); **IA entra onde há julgamento** (analisar, escrever, criar).
Nada que gaste dinheiro, publique anúncio ou fale com cliente fora de um modelo aprovado sai sem o OK do Artur.

| Agente | O que faz | Quando roda | Situação em 26/12/2026 |
| --- | --- | --- | --- |
| 1. Recuperador de vendas | Renovação que falhou: e-mails, stand-by, reativação | de hora em hora | Código pronto nesta branch, desligado |
| 2. Reativador (WhatsApp) | Teste vencido e ex-assinante | de hora em hora | Código já na `medstation-new`; falta número próprio no Bird e modelos aprovados na Meta |
| 3. Analista de tráfego | Lê os anúncios, aponta desperdício e propõe verba | diário | A criar; só leitura no início |
| 4. Criativos | Transforma o achado do analista em artes, vídeos e textos | semanal | A criar; entrega rascunhos |
| 5. Suporte | Responde dúvidas e separa o que precisa do Artur | contínuo | Já existe `support-chat`; falta a triagem de e-mails |
| 6. Chefe de operação | Resumo do dia: vendas, recuperações, falhas, decisões | todo dia cedo | A criar, depois do 1 estar no ar |

## 1. Recuperador de vendas

Base (Stripe, 26/12/2026): 14 das 19 assinaturas canceladas saíram por falha de pagamento; 22 ativas; 1 em atraso.

| Dia | E-mail | Acesso |
| --- | --- | --- |
| 0 | Aviso de falha (`stripe-webhook`), uma vez por fatura | normal |
| 2 | "Aconteceu alguma coisa com o pagamento?" | normal |
| 5 | Avisa a data do stand-by, dois dias antes | normal |
| 7 | "Sua MedStation está em stand-by" | ferramentas pausadas, registros abertos para consulta |
| 14 | Último e-mail, pede o motivo | stand-by |
| ~18 a 21 | nenhum | o Stripe cancela; a pessoa passa ao agente 2 |

Travas: sem aviso enviado não há stand-by; quem já estava atrasado ao ligar tem 48 h depois do aviso; quem tem anual, cortesia ou pediu cancelamento não recebe;
antes de cada envio a assinatura é conferida no Stripe; a flag desligada para os e-mails e libera o acesso.

### Para ligar

A produção roda na VPS (`api.medstation-ai.com.br`), com o código da branch `medstation-new`,
que já contém o PR #27 (sem Lovable, e-mail pelo Resend). Esta branch parte dela. A `main` está atrasada e não serve de base.

1. Aplicar a migração `0022_payment_recovery` no banco da VPS **antes** de publicar funções e site.
   A partir da publicação, mesmo com a flag desligada, o aviso do dia 0 passa a sair uma única vez por fatura.
2. Enviar os 4 modelos `payment-recovery-*` para um e-mail interno de teste e conferir links e datas.
3. Agendar no banco da VPS, no mesmo formato dos outros jobs (`supabase/vps-setup/cron.sql.template`):

```sql
select cron.schedule('payment-recovery-run', '37 * * * *', ' select net.http_post(url:=''http://api-gw:8000/functions/v1/payment-recovery-run'',headers:=''{"Content-Type":"application/json","Authorization":"Bearer <SERVICE_ROLE_KEY>"}''::jsonb,body:=''{}''::jsonb,timeout_milliseconds:=120000); ');
```

4. Com a flag desligada, a resposta esperada é `{"skipped":"auto_disabled"}`.
5. Só com o OK do Artur, ligar: `update public.feature_flags set enabled_global = true where key = 'payment_recovery_auto';`
   Quem já estiver com 6 dias ou mais de atraso recebe o aviso na primeira rodada dentro do horário e entra em stand-by 48 h depois.

### Resultado

```sql
select count(distinct invoice_id) as faturas_avisadas,
       count(distinct invoice_id) filter (where recovered_at is not null) as recuperadas
from public.payment_recovery_emails
where step <> 'first_notice';
```

"Recuperada" quer dizer paga depois do aviso; parte seria paga de qualquer jeito nas novas tentativas do Stripe.

### WhatsApp (próxima etapa)

Mesma regra e mesmos dias, com modelos da categoria Utilidade. Depende do mesmo número do agente 2.

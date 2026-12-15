import * as React from 'npm:react@18.3.1'
import { Webhook } from 'npm:standardwebhooks@1.0.0'
import { sendRenderedEmail } from '../_shared/transactional-email-templates/send-email.ts'
import { SignupEmail } from '../_shared/email-templates/signup.tsx'
import { InviteEmail } from '../_shared/email-templates/invite.tsx'
import { MagicLinkEmail } from '../_shared/email-templates/magic-link.tsx'
import { RecoveryEmail } from '../_shared/email-templates/recovery.tsx'
import { EmailChangeEmail } from '../_shared/email-templates/email-change.tsx'
import { ReauthenticationEmail } from '../_shared/email-templates/reauthentication.tsx'
import { PurchaseActivationEmail } from '../_shared/email-templates/purchase-activation.tsx'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { findUserByEmail } from '../_shared/admin-users.ts'
import {
  PURCHASE_ACTIVATION_SUBJECT,
  mayBePurchaseActivation,
  paymentPlanOf,
  purchasedPlanSummary,
  shouldUsePurchaseActivationEmail,
  type ActivationAuthUser,
  type AuthEmailAction,
} from '../_shared/purchase-activation.ts'

// Hook "Send Email" do Supabase Auth (GoTrue self-hosted na VPS), sem terceiros:
// o GoTrue chama esta função assinada (Standard Webhooks) e ela envia pelo Resend
// com os templates da MedStation. Ativação no compose do GoTrue:
//   GOTRUE_HOOK_SEND_EMAIL_ENABLED=true
//   GOTRUE_HOOK_SEND_EMAIL_URI=http://functions:9000/auth-email-hook   (rede interna)
//   GOTRUE_HOOK_SEND_EMAIL_SECRETS=v1,whsec_<segredo>   (mesmo valor em SEND_EMAIL_HOOK_SECRET)
// Sem o hook ativo, o GoTrue segue enviando pelo SMTP (Resend) com os templates dele.

const SITE_NAME = "MedStation"
const ROOT_DOMAIN = "medstation-ai.com.br"
const SITE_URL = `https://${ROOT_DOMAIN}`
// URL pública do Auth para os links de confirmação (o site_url do payload pode ser interno).
const AUTH_PUBLIC_URL = (Deno.env.get('AUTH_PUBLIC_URL') || 'https://api.medstation-ai.com.br/auth/v1').replace(/\/$/, '')
// Mesmo contato de src/config/company.ts (COMPANY.contactEmail).
const SUPPORT_EMAIL = "contato@medstation-ai.com.br"

type Content = { subject: string; element: React.ReactElement }

interface HookPayload {
  user: { id?: string; email: string; new_email?: string; email_new?: string }
  email_data: {
    token: string
    token_hash: string
    redirect_to: string
    email_action_type: string
    site_url?: string
    token_new?: string
    token_hash_new?: string
  }
}

/** Link de verificação do GoTrue (o mesmo que o template padrão monta). */
export function verifyUrl(tokenHash: string, type: string, redirectTo: string): string {
  const q = new URLSearchParams({ token: tokenHash, type })
  if (redirectTo) q.set('redirect_to', redirectTo)
  return `${AUTH_PUBLIC_URL}/verify?${q.toString()}`
}

/**
 * Conta criada por um pagamento e ainda não ativada: troca o convite genérico
 * ("você foi convidado… se não esperava, ignore", que parece spam para quem
 * acabou de pagar) pelo e-mail de compra com o botão de ativação. Vale também
 * para o "Reenviar link de acesso" da /obrigado (signup/magiclink com
 * ?ativacao=compra no redirect). Qualquer falha cai no e-mail padrão.
 */
async function purchaseActivationContent(
  actionType: AuthEmailAction,
  data: { email: string; url: string },
): Promise<{ subject: string; element: React.ReactElement } | null> {
  if (!mayBePurchaseActivation(actionType, data.url)) return null
  try {
    const url = Deno.env.get('SUPABASE_URL')
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !key) return null
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const user = (await findUserByEmail(
      (params) => admin.auth.admin.listUsers(params) as any,
      data.email,
    )) as ActivationAuthUser | null
    if (!shouldUsePurchaseActivationEmail({ actionType, url: data.url, user })) return null
    const plan = purchasedPlanSummary(paymentPlanOf(user))
    return {
      subject: PURCHASE_ACTIVATION_SUBJECT,
      element: React.createElement(PurchaseActivationEmail, {
        siteName: SITE_NAME,
        confirmationUrl: data.url,
        recipient: data.email,
        planName: plan?.name ?? null,
        planDetails: plan?.details ?? [],
        supportEmail: SUPPORT_EMAIL,
      }),
    }
  } catch (error) {
    console.error('[auth-email-hook] purchase activation lookup failed', (error as Error)?.message)
    return null
  }
}

async function contentFor(action: string, email: string, url: string, token: string): Promise<Content | null> {
  switch (action) {
    case 'signup':
      return (await purchaseActivationContent('signup', { email, url })) ?? {
        subject: 'Confirme seu e-mail — MedStation',
        element: React.createElement(SignupEmail, { siteName: SITE_NAME, siteUrl: SITE_URL, recipient: email, confirmationUrl: url }),
      }
    case 'invite':
      return (await purchaseActivationContent('invite', { email, url })) ?? {
        subject: 'Você foi convidado para a MedStation',
        element: React.createElement(InviteEmail, { siteName: SITE_NAME, siteUrl: SITE_URL, confirmationUrl: url }),
      }
    case 'magiclink':
      return (await purchaseActivationContent('magiclink', { email, url })) ?? {
        subject: 'Seu link de acesso — MedStation',
        element: React.createElement(MagicLinkEmail, { siteName: SITE_NAME, confirmationUrl: url }),
      }
    case 'recovery':
      return {
        subject: 'Redefinição de senha — MedStation',
        element: React.createElement(RecoveryEmail, { siteName: SITE_NAME, confirmationUrl: url, token: token || undefined, codeUrl: `${SITE_URL}/reset-password` }),
      }
    case 'reauthentication':
      return {
        subject: 'Seu código de verificação — MedStation',
        element: React.createElement(ReauthenticationEmail, { token }),
      }
    default:
      return null
  }
}

async function handle(payload: HookPayload): Promise<void> {
  const { user, email_data: d } = payload
  const action = d.email_action_type
  const newEmail = user.new_email || user.email_new || ''

  if (action === 'email_change') {
    // Nomes históricos do GoTrue: token_hash_new vai para o e-mail ATUAL (user.email)
    // e token_hash para o NOVO (user.new_email). Com troca segura, os dois chegam.
    const sends: Array<{ to: string; hash: string }> = []
    if (d.token_hash_new && user.email) sends.push({ to: user.email, hash: d.token_hash_new })
    if (d.token_hash && (newEmail || !d.token_hash_new)) sends.push({ to: newEmail || user.email, hash: d.token_hash })
    for (const s of sends) {
      await sendRenderedEmail({
        to: s.to,
        subject: 'Confirme seu novo e-mail — MedStation',
        element: React.createElement(EmailChangeEmail, {
          siteName: SITE_NAME,
          oldEmail: user.email,
          email: user.email,
          newEmail,
          confirmationUrl: verifyUrl(s.hash, 'email_change', d.redirect_to),
        }),
        idempotencyKey: `auth-email-change-${s.hash}`,
      })
    }
    return
  }

  const url = verifyUrl(d.token_hash, action, d.redirect_to)
  const content = await contentFor(action, user.email, url, d.token)
  if (!content) {
    console.warn('[auth-email-hook] tipo de e-mail sem template:', action)
    return
  }
  await sendRenderedEmail({ to: user.email, ...content, idempotencyKey: `auth-${action}-${d.token_hash}` })
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const secret = Deno.env.get('SEND_EMAIL_HOOK_SECRET')
  if (!secret) {
    console.error('[auth-email-hook] SEND_EMAIL_HOOK_SECRET não configurado')
    return Response.json({ error: { http_code: 500, message: 'hook not configured' } }, { status: 500 })
  }
  const raw = await req.text()
  let payload: HookPayload
  try {
    const wh = new Webhook(secret.replace(/^v1,whsec_/, ''))
    payload = wh.verify(raw, Object.fromEntries(req.headers)) as HookPayload
  } catch (error) {
    console.error('[auth-email-hook] assinatura inválida', (error as Error)?.message)
    return Response.json({ error: { http_code: 401, message: 'invalid signature' } }, { status: 401 })
  }
  try {
    await handle(payload)
    return Response.json({})
  } catch (error) {
    console.error('[auth-email-hook] falha ao enviar', (error as Error)?.message)
    return Response.json({ error: { http_code: 500, message: 'failed to send email' } }, { status: 500 })
  }
})

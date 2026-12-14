import * as React from 'npm:react@18.3.1'
import { renderAsync } from 'npm:@react-email/components@0.0.22'
import { TEMPLATES } from './registry.ts'

// Server-only: envia e-mail transacional pela API do Resend. Importe apenas de
// edge functions — nunca exponha o envio ao navegador.

// Configuration baked in at scaffold time
const SITE_NAME = "MedStation"
// Domínio verificado no Resend usado como remetente padrão.
const FROM_DOMAIN = "medstation-ai.com.br"
// Remetente: usa EMAIL_FROM (ex. "MedStation <nao-responda@medstation-ai.com.br>")
// ou cai no padrão no domínio verificado.
const DEFAULT_FROM = `${SITE_NAME} <noreply@${FROM_DOMAIN}>`

const RESEND_ENDPOINT = 'https://api.resend.com/emails'

export type SendTemplateEmailResult =
  | { sent: true }
  | { sent: false; reason: 'recipient_suppressed' }

export interface SendTemplateEmailOptions {
  templateData?: Record<string, any>
  /** Dedupes retries of the same logical send; defaults to a random UUID (no dedupe). */
  idempotencyKey?: string
  replyTo?: string
}

/** Erro de envio do Resend, expondo status e corpo para ramificar no chamador. */
export class EmailAPIError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message)
    this.name = 'EmailAPIError'
  }
}

/** Consulta best-effort à tabela de supressão; na dúvida, deixa enviar. */
async function isSuppressed(recipient: string): Promise<boolean> {
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return false
  try {
    const res = await fetch(
      `${url}/rest/v1/suppressed_emails?select=email&email=eq.${encodeURIComponent(recipient)}&limit=1`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    )
    if (!res.ok) return false
    const rows = await res.json()
    return Array.isArray(rows) && rows.length > 0
  } catch {
    return false
  }
}

/**
 * Renderiza um template registrado e envia pelo Resend. Um destinatário
 * suprimido é um resultado esperado ({ sent: false }); qualquer outra falha
 * lança — EmailAPIError expõe .code e .status para ramificar.
 */
export async function sendTemplateEmail(
  templateName: string,
  to: string,
  options: SendTemplateEmailOptions = {}
): Promise<SendTemplateEmailResult> {
  const apiKey = Deno.env.get('RESEND_API_KEY')
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not configured')
  }
  const from = Deno.env.get('EMAIL_FROM') || DEFAULT_FROM

  const template = TEMPLATES[templateName]
  if (!template) {
    throw new Error(
      `Template '${templateName}' not found. Available: ${Object.keys(TEMPLATES).join(', ')}`
    )
  }

  // Template-level `to` takes precedence — notification templates always
  // send to their fixed address.
  const recipient = template.to || to
  if (!recipient) {
    throw new Error('Recipient is required (the template defines no fixed recipient)')
  }

  if (await isSuppressed(recipient)) {
    return { sent: false, reason: 'recipient_suppressed' }
  }

  const templateData = options.templateData ?? {}
  const element = React.createElement(template.component, templateData)
  const html = await renderAsync(element)
  const text = await renderAsync(element, { plainText: true })
  const subject =
    typeof template.subject === 'function'
      ? template.subject(templateData)
      : template.subject

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': options.idempotencyKey || crypto.randomUUID(),
  }

  const res = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      from,
      to: recipient,
      subject,
      html,
      text,
      reply_to: options.replyTo,
    }),
  })

  if (!res.ok) {
    const body = await res.text()
    let code = 'send_failed'
    let message = body.slice(0, 500)
    try {
      const parsed = JSON.parse(body)
      code = parsed?.name || parsed?.code || code
      message = parsed?.message || message
    } catch {
      /* mantém texto */
    }
    throw new EmailAPIError(res.status, code, `Resend ${res.status}: ${message}`)
  }

  return { sent: true }
}

/**
 * Envia um e-mail já montado (React Email) pelo Resend. Usado pelo hook de e-mail
 * de autenticação (auth-email-hook), que monta assunto e corpo por tipo de ação.
 */
export async function sendRenderedEmail(opts: {
  to: string
  subject: string
  element: React.ReactElement
  idempotencyKey?: string
}): Promise<void> {
  const apiKey = Deno.env.get('RESEND_API_KEY')
  if (!apiKey) throw new Error('RESEND_API_KEY is not configured')
  const from = Deno.env.get('EMAIL_FROM') || DEFAULT_FROM
  const html = await renderAsync(opts.element)
  const text = await renderAsync(opts.element, { plainText: true })
  const res = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': opts.idempotencyKey || crypto.randomUUID(),
    },
    body: JSON.stringify({ from, to: opts.to, subject: opts.subject, html, text }),
  })
  if (!res.ok) {
    const body = await res.text()
    throw new EmailAPIError(res.status, 'send_failed', `Resend ${res.status}: ${body.slice(0, 300)}`)
  }
}

/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

// Sequência do recuperador de vendas (payment-recovery-run). Aviso de cobrança da própria
// assinatura: sem oferta, sem desconto e sem pressão. Regra de envio em ../payment-recovery.ts.

type Step = 'check_in' | 'warning' | 'standby' | 'last_call'

interface PaymentRecoveryProps {
  name?: string
  amount?: string
  standbyDate?: string
  payUrl?: string
  accountUrl?: string
}

const ACCOUNT_URL = 'https://medstation-ai.com.br/assinatura'
const WHATSAPP_URL = 'https://wa.me/5598981659576'
const SAGE = '#478A70'
const INK = '#141414'
const MUTED = '#5b5b5b'

type Copy = {
  subject: string
  preview: string
  title: (name?: string) => string
  body: (p: PaymentRecoveryProps) => string[]
  button: string
}

const hi = (name: string | undefined, rest: string) =>
  name ? `${name}, ${rest}` : rest.charAt(0).toUpperCase() + rest.slice(1)

const COPY: Record<Step, Copy> = {
  check_in: {
    subject: 'Aconteceu alguma coisa com o pagamento?',
    preview: 'A renovação da MedStation não passou. Dá para resolver em um minuto.',
    title: (n) => hi(n, 'aconteceu alguma coisa com o pagamento?'),
    body: ({ amount }) => [
      `A renovação da sua MedStation${amount ? ` (${amount})` : ''} não passou. Quase sempre é algo simples: cartão vencido, limite do mês ou o banco barrando a compra.`,
      'Seu acesso continua normal. Quando tiver um minuto entre um paciente e outro, é só concluir por aqui:',
    ],
    button: 'Concluir pagamento',
  },
  warning: {
    subject: 'Sua MedStation vai entrar em stand-by',
    preview: 'Ainda dá tempo de manter tudo funcionando.',
    title: (n) => hi(n, 'sua MedStation está perto de entrar em stand-by'),
    body: ({ standbyDate }) => [
      `Ainda não conseguimos confirmar a renovação. Se nada mudar, sua conta entra em stand-by em ${standbyDate ?? 'breve'}.`,
      'Na prática, o que economiza seu tempo no plantão fica pausado: os assistentes, o Modo Escuta, a leitura de exames e a geração de documentos.',
      'Seus pacientes, prescrições e documentos continuam guardados e disponíveis para consulta. Para não parar nada:',
    ],
    button: 'Manter minha MedStation ativa',
  },
  standby: {
    subject: 'Sua MedStation está em stand-by',
    preview: 'Está tudo guardado. As ferramentas voltam assim que o pagamento for confirmado.',
    title: (n) => hi(n, 'sua MedStation está em stand-by'),
    body: () => [
      'Como a renovação não foi confirmada, pausamos os assistentes, o Modo Escuta, a leitura de exames e a geração de documentos.',
      'Nada foi apagado. Seus pacientes, prescrições e documentos continuam disponíveis para consulta, e as ferramentas voltam assim que o pagamento for confirmado.',
    ],
    button: 'Reativar minha MedStation',
  },
  last_call: {
    subject: 'Quer continuar com a MedStation?',
    preview: 'Este é o último e-mail sobre esta renovação.',
    title: (n) => hi(n, 'quer continuar com a MedStation?'),
    body: () => [
      'Este é meu último e-mail sobre esta renovação. Sem o pagamento, a assinatura será encerrada nos próximos dias.',
      'Se você quer continuar, basta concluir abaixo. Se decidiu parar, tudo bem: me responda em uma linha o motivo. Eu leio, e isso ajuda a melhorar a MedStation.',
    ],
    button: 'Quero continuar',
  },
}

function makeEmail(step: Step) {
  const c = COPY[step]
  return (props: PaymentRecoveryProps) => {
    const accountUrl = props.accountUrl ?? ACCOUNT_URL
    return (
      <Html lang="pt-BR" dir="ltr">
        <Head />
        <Preview>{c.preview}</Preview>
        <Body style={main}>
          <Container style={container}>
            <Text style={brand}>MEDSTATION AI</Text>
            <Heading style={h1}>{c.title(props.name)}</Heading>
            {c.body(props).map((p) => (
              <Text key={p} style={text}>{p}</Text>
            ))}
            <Section style={{ margin: '0 0 22px' }}>
              <Button style={button} href={props.payUrl ?? accountUrl}>{c.button}</Button>
            </Section>
            <Text style={text}>
              Prefere trocar o cartão? <Link href={accountUrl} style={link}>Abra sua assinatura</Link> e toque em “Regularizar pagamento”.
              Se algo deu errado, responda este e-mail ou me chame no{' '}
              <Link href={WHATSAPP_URL} style={link}>WhatsApp (98) 98165-9576</Link>.
            </Text>
            <Text style={signature}>
              Dr. Artur Batista
              <br />
              Fundador da MedStation
            </Text>
            <Hr style={hr} />
            <Text style={footer}>
              Você recebeu este aviso porque há uma renovação em aberto na sua assinatura. Se já pagou, pode ignorar.
              O pagamento é feito na página segura do Stripe; a MedStation nunca pede dados do cartão por e-mail.
            </Text>
          </Container>
        </Body>
      </Html>
    )
  }
}

const entry = (step: Step, displayName: string) => ({
  component: makeEmail(step),
  subject: COPY[step].subject,
  displayName,
  previewData: { name: 'Marina', amount: 'R$ 49,90', standbyDate: '28/12, às 10h', accountUrl: ACCOUNT_URL },
}) satisfies TemplateEntry

export const checkIn = entry('check_in', 'Renovação em aberto: aconteceu algo?')
export const warning = entry('warning', 'Renovação em aberto: aviso de stand-by')
export const standby = entry('standby', 'Renovação em aberto: conta em stand-by')
export const lastCall = entry('last_call', 'Renovação em aberto: último e-mail')

const main = { backgroundColor: '#ffffff', fontFamily: "'Inter', Helvetica, Arial, sans-serif" }
const container = { padding: '32px 28px', maxWidth: '560px' }
const brand = {
  fontFamily: "'JetBrains Mono', Courier, monospace",
  fontSize: '11px',
  letterSpacing: '2px',
  color: SAGE,
  margin: '0 0 20px',
}
const h1 = { fontSize: '24px', fontWeight: 600 as const, color: INK, margin: '0 0 16px' }
const text = { fontSize: '15px', color: MUTED, lineHeight: '1.6', margin: '0 0 16px' }
const button = {
  backgroundColor: SAGE,
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: 600 as const,
  borderRadius: '6px',
  padding: '12px 22px',
  textDecoration: 'none',
}
const link = { color: SAGE, textDecoration: 'underline' }
const signature = { fontSize: '14px', color: INK, lineHeight: '1.5', margin: '22px 0 0' }
const hr = { borderColor: '#e6e8e7', margin: '26px 0 16px' }
const footer = { fontSize: '12px', lineHeight: '1.55', color: '#999999', margin: '0' }

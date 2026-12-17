/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface AiBalanceProps {
  kind?: 'low' | 'refused'
  balance?: string
  refused?: number
}

const SAGE = '#478A70'
const INK = '#141414'
const MUTED = '#5b5b5b'

const AiBalanceAlertEmail = ({ kind = 'low', balance, refused = 0 }: AiBalanceProps) => {
  const out = kind === 'refused'
  return (
    <Html lang="pt-BR" dir="ltr">
      <Head />
      <Preview>{out ? 'A IA principal está sendo recusada por falta de saldo' : 'O saldo da IA está acabando'}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>MEDSTATION AI</Text>
          <Heading style={h1}>{out ? 'A IA principal ficou sem saldo' : 'O saldo da IA está acabando'}</Heading>
          <Text style={text}>
            {out
              ? `Na última hora, ${refused} ${refused === 1 ? 'pedido foi recusado' : 'pedidos foram recusados'} pela OpenRouter por falta de saldo. A MedStation segue respondendo com modelos reserva, que são mais simples, e pode falhar.`
              : 'Ainda está tudo funcionando, mas é hora de recarregar para os médicos não perceberem.'}
            {balance ? ` Saldo atual: ${balance}.` : ''}
          </Text>
          <Section style={{ margin: '0 0 26px' }}>
            <Button style={button} href="https://openrouter.ai/settings/credits">
              Recarregar na OpenRouter
            </Button>
          </Section>
          <Text style={footer}>Aviso automático para administradores, no máximo um por dia de cada tipo.</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: AiBalanceAlertEmail,
  subject: (data: AiBalanceProps) =>
    data?.kind === 'refused' ? 'MedStation: a IA principal ficou sem saldo' : 'MedStation: o saldo da IA está acabando',
  displayName: 'Saldo da IA (administradores)',
  previewData: { kind: 'low', balance: 'US$ 7,40', refused: 0 },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: "'Inter', Helvetica, Arial, sans-serif",
}
const container = { padding: '32px 28px', maxWidth: '560px' }
const brand = {
  fontFamily: "'JetBrains Mono', Courier, monospace",
  fontSize: '11px',
  letterSpacing: '2px',
  color: SAGE,
  margin: '0 0 20px',
}
const h1 = { fontSize: '24px', fontWeight: 600 as const, color: INK, margin: '0 0 16px' }
const text = { fontSize: '15px', color: MUTED, lineHeight: '1.6', margin: '0 0 20px' }
const button = {
  backgroundColor: SAGE,
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: 600 as const,
  borderRadius: '6px',
  padding: '12px 22px',
  textDecoration: 'none',
}
const footer = { fontSize: '12px', lineHeight: '1.55', color: '#999999', margin: '28px 0 0' }

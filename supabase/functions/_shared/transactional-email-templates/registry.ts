import type * as React from 'npm:react@18.3.1'
import { template as welcomeLead } from './welcome-lead.tsx'
import { template as referralRewardGranted } from './referral-reward-granted.tsx'
import { template as legacyTrialInvite } from './legacy-trial-invite.tsx'
import { template as paymentFailed } from './payment-failed.tsx'
import { template as arsenalMedBonus } from './arsenal-med-bonus.tsx'
import { template as loginCode } from './login-code.tsx'
import { template as internCourtesyWelcome } from './intern-courtesy-welcome.tsx'
import { template as boletoReminder } from './boleto-reminder.tsx'
import { template as aiBalanceAlert } from './ai-balance-alert.tsx'
import { template1h as blackRecovery1h, template24h as blackRecovery24h } from './black-recovery.tsx'
import { checkIn, lastCall, standby, warning } from './payment-recovery.tsx'
import { previewTemplate as purchaseActivationPreview } from '../email-templates/purchase-activation.tsx'

export interface TemplateEntry {
  // deno-lint-ignore no-explicit-any
  component: React.ComponentType<any>
  // deno-lint-ignore no-explicit-any
  subject: string | ((data: any) => string)
  displayName?: string
  // deno-lint-ignore no-explicit-any
  previewData?: Record<string, any>
  to?: string
}

export const TEMPLATES: Record<string, TemplateEntry> = {
  'welcome-lead': welcomeLead,
  'referral-reward-granted': referralRewardGranted,
  'legacy-trial-invite': legacyTrialInvite,
  'payment-failed': paymentFailed,
  'payment-recovery-check-in': checkIn,
  'payment-recovery-warning': warning,
  'payment-recovery-standby': standby,
  'payment-recovery-last-call': lastCall,
  'arsenal-med-bonus': arsenalMedBonus,
  'login-code': loginCode,
  'intern-courtesy-welcome': internCourtesyWelcome,
  'boleto-reminder': boletoReminder,
  'ai-balance-alert': aiBalanceAlert,
  'black-recovery-1h': blackRecovery1h,
  'black-recovery-24h': blackRecovery24h,
  // Só prévia: o envio real é pelo auth-email-hook (precisa do link de ativação).
  'purchase-activation-preview': purchaseActivationPreview,
}

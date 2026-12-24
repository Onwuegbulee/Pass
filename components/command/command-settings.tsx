'use client'

import { useState } from 'react'
import { Save } from 'lucide-react'
import { toast } from 'sonner'
import { Panel, PanelHeader } from '@/components/dashboard/panel'
import { FormField, OpsPageHeader, SectionTabs, fieldInputClass, fieldTextareaClass } from '@/components/ops/ops-primitives'
import { useCommand } from './command-provider'

export function CommandSettings() {
  const { data, refresh } = useCommand()
  const [tab, setTab] = useState<'general' | 'business' | 'notifications' | 'integrations' | 'security'>('general')
  const [draft, setDraft] = useState(data?.platformSettings ?? null)

  if (!data || !draft) return null

  async function save() {
    const res = await fetch('/api/command/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ platformSettings: draft }),
    })
    if (res.ok) {
      toast.success('Platform settings saved')
      await refresh()
    } else {
      toast.error('Failed to save settings.')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <OpsPageHeader
        eyebrow="PASS Command · Platform Configuration"
        title="Settings"
        description="Manage global brand defaults, fee rules, notification templates, payment/provider integrations, and security policies."
        actions={
          <button type="button" onClick={save} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">
            <Save className="size-3.5" /> Save Changes
          </button>
        }
      />

      <Panel className="p-5">
        <SectionTabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'general', label: 'General' },
            { id: 'business', label: 'Business Rules' },
            { id: 'notifications', label: 'Notifications' },
            { id: 'integrations', label: 'Integrations' },
            { id: 'security', label: 'Security' },
          ]}
        />

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {tab === 'general' && (
            <>
              <FormField label="Platform name"><input type="text" value={draft.general.platformName} onChange={(e) => setDraft({ ...draft, general: { ...draft.general, platformName: e.target.value } })} className={fieldInputClass} /></FormField>
              <FormField label="Support email"><input type="email" value={draft.general.supportEmail} onChange={(e) => setDraft({ ...draft, general: { ...draft.general, supportEmail: e.target.value } })} className={fieldInputClass} /></FormField>
              <FormField label="Support phone"><input type="tel" value={draft.general.supportPhone} onChange={(e) => setDraft({ ...draft, general: { ...draft.general, supportPhone: e.target.value } })} className={fieldInputClass} /></FormField>
              <FormField label="Currency / Timezone"><input type="text" readOnly value={`${draft.general.currency} · ${draft.general.timezone}`} className={fieldInputClass} /></FormField>
            </>
          )}

          {tab === 'business' && (
            <>
              <FormField label="PASS service fee (%)"><input type="number" step="0.1" value={draft.businessRules.serviceFeePct} onChange={(e) => setDraft({ ...draft, businessRules: { ...draft.businessRules, serviceFeePct: Number(e.target.value) } })} className={fieldInputClass} /></FormField>
              <FormField label="Flat ticketing fee (NGN)"><input type="number" value={draft.businessRules.flatTicketingFeeNgn} onChange={(e) => setDraft({ ...draft, businessRules: { ...draft.businessRules, flatTicketingFeeNgn: Number(e.target.value) } })} className={fieldInputClass} /></FormField>
              <div className="sm:col-span-2"><FormField label="Refund policy summary"><textarea rows={2} value={draft.businessRules.refundPolicySummary} onChange={(e) => setDraft({ ...draft, businessRules: { ...draft.businessRules, refundPolicySummary: e.target.value } })} className={fieldTextareaClass} /></FormField></div>
            </>
          )}

          {tab === 'notifications' && (
            <>
              <div className="sm:col-span-2"><FormField label="Welcome invitation email template"><textarea rows={2} value={draft.notifications.emailTemplateWelcome} onChange={(e) => setDraft({ ...draft, notifications: { ...draft.notifications, emailTemplateWelcome: e.target.value } })} className={fieldTextareaClass} /></FormField></div>
              <div className="sm:col-span-2"><FormField label="Ticket SMS template"><textarea rows={2} value={draft.notifications.smsTemplateTicket} onChange={(e) => setDraft({ ...draft, notifications: { ...draft.notifications, smsTemplateTicket: e.target.value } })} className={fieldTextareaClass} /></FormField></div>
            </>
          )}

          {tab === 'integrations' && (
            <>
              <FormField label="Paystack mode">
                <select value={draft.integrations.paystackMode} onChange={(e) => setDraft({ ...draft, integrations: { ...draft.integrations, paystackMode: e.target.value as 'Test' | 'Live' } })} className={fieldInputClass}>
                  <option value="Test">Test</option>
                  <option value="Live">Live</option>
                </select>
              </FormField>
              <FormField label="Email provider"><input type="text" value={draft.integrations.emailProvider} onChange={(e) => setDraft({ ...draft, integrations: { ...draft.integrations, emailProvider: e.target.value } })} className={fieldInputClass} /></FormField>
              <FormField label="SMS provider"><input type="text" value={draft.integrations.smsProvider} onChange={(e) => setDraft({ ...draft, integrations: { ...draft.integrations, smsProvider: e.target.value } })} className={fieldInputClass} /></FormField>
              <FormField label="Maps provider"><input type="text" value={draft.integrations.mapsProvider} onChange={(e) => setDraft({ ...draft, integrations: { ...draft.integrations, mapsProvider: e.target.value } })} className={fieldInputClass} /></FormField>
            </>
          )}

          {tab === 'security' && (
            <>
              <FormField label="Minimum password length"><input type="number" min={8} value={draft.security.minPasswordLength} onChange={(e) => setDraft({ ...draft, security: { ...draft.security, minPasswordLength: Number(e.target.value) } })} className={fieldInputClass} /></FormField>
              <FormField label="Session expiry (hours)"><input type="number" min={1} value={draft.security.sessionExpiryHours} onChange={(e) => setDraft({ ...draft, security: { ...draft.security, sessionExpiryHours: Number(e.target.value) } })} className={fieldInputClass} /></FormField>
              <FormField label="Remember me window (days)"><input type="number" min={1} value={draft.security.rememberMeDays} onChange={(e) => setDraft({ ...draft, security: { ...draft.security, rememberMeDays: Number(e.target.value) } })} className={fieldInputClass} /></FormField>
              <FormField label="Failed login lock threshold"><input type="number" min={3} value={draft.security.maxFailedLoginsBeforeLock} onChange={(e) => setDraft({ ...draft, security: { ...draft.security, maxFailedLoginsBeforeLock: Number(e.target.value) } })} className={fieldInputClass} /></FormField>
            </>
          )}
        </div>
      </Panel>
    </div>
  )
}

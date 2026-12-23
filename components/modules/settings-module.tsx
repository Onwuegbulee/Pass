'use client'

import { useEffect, useState } from 'react'
import {
  Bell,
  CalendarDays,
  Globe,
  RotateCcw,
  Save,
  Settings,
  Shield,
  Ticket,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { usePassOps } from '@/components/providers/pass-ops-provider'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import { FormField, OpsPageHeader, fieldInputClass, fieldTextareaClass } from '@/components/ops/ops-primitives'
import { PassMark } from '@/components/layout/pass-logo'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { initialPlatformSettings } from '@/lib/ops-data'
import type { PlatformSettingsState } from '@/lib/ops-types'
import { cn } from '@/lib/utils'

type SettingsTab = 'general' | 'ticketing' | 'events' | 'financial' | 'notifications' | 'security'

const SECTIONS: { id: SettingsTab; label: string; icon: typeof Settings; sensitive?: boolean }[] = [
  { id: 'general', label: 'General', icon: Globe },
  { id: 'ticketing', label: 'Ticketing', icon: Ticket },
  { id: 'events', label: 'Events', icon: CalendarDays, sensitive: true },
  { id: 'financial', label: 'Financial', icon: Wallet, sensitive: true },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: Shield, sensitive: true },
]

export function SettingsModule() {
  const { settings, setSettings, appendAuditLog } = usePassOps()

  const [tab, setTab] = useState<SettingsTab>('general')
  const [draft, setDraft] = useState<PlatformSettingsState>(settings)
  const [newCategory, setNewCategory] = useState('')
  const [confirmSave, setConfirmSave] = useState<'save' | 'reset' | null>(null)

  useEffect(() => {
    setDraft(settings)
  }, [settings])

  const dirty = JSON.stringify(draft) !== JSON.stringify(settings)
  const activeMeta = SECTIONS.find((s) => s.id === tab)!

  function commitSave() {
    setSettings(draft)
    appendAuditLog({
      actor: 'Daniel Onwuegbule',
      role: 'Operations Manager',
      action: `Saved ${activeMeta.label} platform settings`,
      actionType: tab === 'security' ? 'Security' : tab === 'financial' ? 'Financial' : 'Update',
      module: 'Settings',
      relatedRecord: `Settings:${tab}`,
      ipOrDevice: 'PASS Ops Web',
      outcome: 'Success',
      context: `Updated ${activeMeta.label} configuration (frontend demonstration state).`,
      isSecurityEvent: tab === 'security',
    })
    toast.success(`${activeMeta.label} settings saved`)
  }

  function commitReset() {
    const next: PlatformSettingsState = {
      ...draft,
      [tab]: initialPlatformSettings[tab],
    }
    setDraft(next)
    setSettings(next)
    toast.info(`Reset ${activeMeta.label} settings to platform defaults`)
  }

  function handleSaveClick() {
    if (!draft.general.supportEmail.includes('@')) {
      toast.error('Please provide a valid support email address')
      return
    }
    if (activeMeta.sensitive) {
      setConfirmSave('save')
      return
    }
    commitSave()
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Administration · Platform Configuration"
        title="Settings"
        description="Configure Nigeria market defaults, ticketing rules, event governance, fee parameters, notifications, and security preferences."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmSave('reset')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
            >
              <RotateCcw className="size-3.5" /> Reset section
            </button>
            <button
              type="button"
              disabled={!dirty}
              onClick={() => {
                setDraft(settings)
                toast('Unsaved changes discarded')
              }}
              className="inline-flex h-9 items-center rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!dirty}
              onClick={handleSaveClick}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime hover:bg-lime/85 disabled:opacity-45"
            >
              <Save className="size-3.5" /> Save changes
            </button>
          </div>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)]">
        <Panel className="h-fit p-3">
          <nav aria-label="Settings sections" className="flex flex-col gap-1">
            {SECTIONS.map((s) => {
              const Icon = s.icon
              const active = s.id === tab
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setTab(s.id)}
                  className={cn(
                    'flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-colors',
                    active
                      ? 'bg-lime font-semibold text-on-lime'
                      : 'text-muted-foreground hover:bg-tonal hover:text-foreground',
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="size-4" strokeWidth={1.75} />
                    {s.label}
                  </span>
                  {s.sensitive && (
                    <span className={cn('text-[10px] uppercase tracking-wider', active ? 'text-on-lime/70' : 'text-subtle')}>
                      Guarded
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </Panel>

        <Panel className="p-5">
          {tab === 'general' && (
            <div className="flex flex-col gap-5">
              <PanelHeader icon={Globe} title="General Platform Settings" description="Operational market defaults for Nigeria (NGN · Africa/Lagos)" className="px-0 pt-0" />
              <div className="flex items-center gap-4 rounded-xl border border-border bg-tonal/50 p-4">
                <PassMark className="size-11" />
                <div>
                  <p className="font-display text-sm font-bold">{draft.general.platformName} Operations Brand Mark</p>
                  <p className="text-xs text-muted-foreground">Active palette: Midnight #14171C · Warm White #F6F4EE · Electric Lime #C8F53C</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Platform name">
                  <input type="text" value={draft.general.platformName} onChange={(e) => setDraft({ ...draft, general: { ...draft.general, platformName: e.target.value } })} className={fieldInputClass} />
                </FormField>
                <FormField label="Operational market">
                  <input type="text" readOnly value="Nigeria" className={cn(fieldInputClass, 'opacity-75')} />
                </FormField>
                <FormField label="Support email">
                  <input type="email" value={draft.general.supportEmail} onChange={(e) => setDraft({ ...draft, general: { ...draft.general, supportEmail: e.target.value } })} className={fieldInputClass} />
                </FormField>
                <FormField label="Support phone">
                  <input type="tel" value={draft.general.supportPhone} onChange={(e) => setDraft({ ...draft, general: { ...draft.general, supportPhone: e.target.value } })} className={fieldInputClass} />
                </FormField>
                <FormField label="Default currency">
                  <input type="text" readOnly value={draft.general.defaultCurrency} className={cn(fieldInputClass, 'opacity-75')} />
                </FormField>
                <FormField label="Default timezone">
                  <input type="text" readOnly value={draft.general.defaultTimezone} className={cn(fieldInputClass, 'opacity-75')} />
                </FormField>
                <div className="sm:col-span-2">
                  <FormField label="Platform contact address">
                    <input type="text" value={draft.general.officeAddress} onChange={(e) => setDraft({ ...draft, general: { ...draft.general, officeAddress: e.target.value } })} className={fieldInputClass} />
                  </FormField>
                </div>
              </div>
            </div>
          )}

          {tab === 'ticketing' && (
            <div className="flex flex-col gap-5">
              <PanelHeader icon={Ticket} title="Ticketing & Credential Preferences" description="Reference formats, delivery channels, and privacy-safe QR rules" className="px-0 pt-0" />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Ticket reference prefix">
                  <input type="text" value={draft.ticketing.referencePrefix} onChange={(e) => setDraft({ ...draft, ticketing: { ...draft.ticketing, referencePrefix: e.target.value } })} className={fieldInputClass} />
                </FormField>
                <FormField label="Credential expiry after event end (hours)">
                  <input type="number" min={1} value={draft.ticketing.expiryHoursAfterEnd} onChange={(e) => setDraft({ ...draft, ticketing: { ...draft.ticketing, expiryHoursAfterEnd: Number(e.target.value) } })} className={fieldInputClass} />
                </FormField>
              </div>
              <div className="grid gap-2.5">
                <label className="flex items-center justify-between rounded-xl border border-border bg-tonal/40 px-4 py-3 text-xs">
                  <span>Automatically deliver issued QR tickets via Email</span>
                  <input type="checkbox" checked={draft.ticketing.autoSendEmail} onChange={(e) => setDraft({ ...draft, ticketing: { ...draft.ticketing, autoSendEmail: e.target.checked } })} className="size-4 accent-[#C8F53C]" />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-border bg-tonal/40 px-4 py-3 text-xs">
                  <span>Automatically deliver ticket link via SMS / WhatsApp</span>
                  <input type="checkbox" checked={draft.ticketing.autoSendSms} onChange={(e) => setDraft({ ...draft, ticketing: { ...draft.ticketing, autoSendSms: e.target.checked } })} className="size-4 accent-[#C8F53C]" />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-border bg-tonal/40 px-4 py-3 text-xs">
                  <span>Embed personal data in QR code (Always keep disabled for privacy)</span>
                  <input type="checkbox" disabled checked={false} className="size-4" />
                </label>
              </div>
              <FormField label="Default ticket cancellation policy">
                <textarea rows={3} value={draft.ticketing.cancellationPolicy} onChange={(e) => setDraft({ ...draft, ticketing: { ...draft.ticketing, cancellationPolicy: e.target.value } })} className={fieldTextareaClass} />
              </FormField>
            </div>
          )}

          {tab === 'events' && (
            <div className="flex flex-col gap-5">
              <PanelHeader icon={CalendarDays} title="Event Governance & Publishing Rules" description="Control approval gates and mandatory event metadata" className="px-0 pt-0" />
              <div className="grid gap-3">
                <label className="flex items-center justify-between rounded-xl border border-border bg-tonal/40 px-4 py-3 text-xs">
                  <span>Require PASS Operations approval before any event can publish publicly</span>
                  <input type="checkbox" checked={draft.events.requireApprovalBeforePublish} onChange={(e) => setDraft({ ...draft, events: { ...draft.events, requireApprovalBeforePublish: e.target.checked } })} className="size-4 accent-[#C8F53C]" />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-border bg-tonal/40 px-4 py-3 text-xs">
                  <span>Require high-resolution event poster before approval</span>
                  <input type="checkbox" checked={draft.events.requirePosterBeforeApproval} onChange={(e) => setDraft({ ...draft, events: { ...draft.events, requirePosterBeforeApproval: e.target.checked } })} className="size-4 accent-[#C8F53C]" />
                </label>
                <label className="flex items-center justify-between rounded-xl border border-border bg-tonal/40 px-4 py-3 text-xs">
                  <span>Require venue permit confirmation before approval</span>
                  <input type="checkbox" checked={draft.events.requireVenueConfirmation} onChange={(e) => setDraft({ ...draft, events: { ...draft.events, requireVenueConfirmation: e.target.checked } })} className="size-4 accent-[#C8F53C]" />
                </label>
              </div>
              <FormField label="Default new event status">
                <select value={draft.events.defaultEventStatus} onChange={(e) => setDraft({ ...draft, events: { ...draft.events, defaultEventStatus: e.target.value as 'Draft' | 'Pending Approval' } })} className={fieldInputClass}>
                  <option value="Pending Approval">Pending Approval</option>
                  <option value="Draft">Draft</option>
                </select>
              </FormField>
              <div>
                <p className="mb-2 text-xs font-medium text-foreground">Platform Event Categories</p>
                <div className="flex flex-wrap gap-2">
                  {draft.events.categories.map((cat) => (
                    <span key={cat} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-tonal px-3 py-1 text-xs">
                      {cat}
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, events: { ...draft.events, categories: draft.events.categories.filter((c) => c !== cat) } })}
                        className="text-muted-foreground hover:text-error"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="mt-2.5 flex gap-2">
                  <input type="text" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Add category…" className={cn(fieldInputClass, 'max-w-xs')} />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCategory.trim()) return
                      setDraft({ ...draft, events: { ...draft.events, categories: [...draft.events.categories, newCategory.trim()] } })
                      setNewCategory('')
                    }}
                    className="h-9 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-tonal"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'financial' && (
            <div className="flex flex-col gap-5">
              <PanelHeader icon={Wallet} title="Financial & Fee Configuration" description="Configurable platform settings (subject to final commercial & regulatory approval)" className="px-0 pt-0" />
              <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning">
                <strong>Configurable placeholder settings:</strong> Values below represent editable platform configuration defaults and do not imply a final approved commission rate or custodial authority.
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Configurable platform commission (%)">
                  <input type="number" step="0.1" min={0} value={draft.financial.platformCommissionPct} onChange={(e) => setDraft({ ...draft, financial: { ...draft.financial, platformCommissionPct: Number(e.target.value) } })} className={fieldInputClass} />
                </FormField>
                <FormField label="Configurable buyer service fee (%)">
                  <input type="number" step="0.1" min={0} value={draft.financial.buyerServiceFeePct} onChange={(e) => setDraft({ ...draft, financial: { ...draft.financial, buyerServiceFeePct: Number(e.target.value) } })} className={fieldInputClass} />
                </FormField>
                <FormField label="Flat per-ticket service fee (NGN)">
                  <input type="number" min={0} value={draft.financial.flatFeeNgn} onChange={(e) => setDraft({ ...draft, financial: { ...draft.financial, flatFeeNgn: Number(e.target.value) } })} className={fieldInputClass} />
                </FormField>
                <FormField label="Default refund window (hours before event)">
                  <input type="number" min={0} value={draft.financial.refundWindowHours} onChange={(e) => setDraft({ ...draft, financial: { ...draft.financial, refundWindowHours: Number(e.target.value) } })} className={fieldInputClass} />
                </FormField>
              </div>
              <label className="flex items-center justify-between rounded-xl border border-border bg-tonal/40 px-4 py-3 text-xs">
                <span>Require dual Finance & Operations sign-off before releasing settlements</span>
                <input type="checkbox" checked={draft.financial.requireDualFinanceApproval} onChange={(e) => setDraft({ ...draft, financial: { ...draft.financial, requireDualFinanceApproval: e.target.checked } })} className="size-4 accent-[#C8F53C]" />
              </label>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="flex flex-col gap-4">
              <PanelHeader icon={Bell} title="Operational Notification Preferences" description="Select which real-time platform alerts appear in Operations queues" className="px-0 pt-0" />
              {(
                [
                  ['newEventRequests', 'New event requests'],
                  ['organiserVerification', 'Organiser verification submissions'],
                  ['eventApprovals', 'Event publishing approvals'],
                  ['successfulTransactions', 'Successful ticket transactions'],
                  ['failedTransactions', 'Failed or disputed transactions'],
                  ['refundRequests', 'Refund requests'],
                  ['settlementUpdates', 'Settlement & reconciliation updates'],
                  ['supportIncidents', 'Support & event-day incidents'],
                  ['scannerDeviceAlerts', 'Scanner & gate device alerts'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between rounded-xl border border-border bg-tonal/40 px-4 py-3 text-xs">
                  <span className="font-medium text-foreground">{label}</span>
                  <input
                    type="checkbox"
                    checked={draft.notifications[key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        notifications: { ...draft.notifications, [key]: e.target.checked },
                      })
                    }
                    className="size-4 accent-[#C8F53C]"
                  />
                </label>
              ))}
            </div>
          )}

          {tab === 'security' && (
            <div className="flex flex-col gap-5">
              <PanelHeader icon={Shield} title="Security Preferences" description="Frontend policy configuration preview — enforced by backend auth middleware" className="px-0 pt-0" />
              <div className="rounded-xl border border-border bg-tonal/60 px-4 py-3 text-xs text-muted-foreground">
                <strong className="text-foreground">Frontend Scope Notice:</strong> Security controls below represent intended policy configuration and are not enforced client-side. Server-side JWT/session validation and MFA enforcement are implemented in the NestJS backend.
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Session timeout preference (minutes)">
                  <input type="number" min={5} value={draft.security.sessionTimeoutMinutes} onChange={(e) => setDraft({ ...draft, security: { ...draft.security, sessionTimeoutMinutes: Number(e.target.value) } })} className={fieldInputClass} />
                </FormField>
                <FormField label="Minimum password length policy">
                  <input type="number" min={8} value={draft.security.minPasswordLength} onChange={(e) => setDraft({ ...draft, security: { ...draft.security, minPasswordLength: Number(e.target.value) } })} className={fieldInputClass} />
                </FormField>
              </div>
              <label className="flex items-center justify-between rounded-xl border border-border bg-tonal/40 px-4 py-3 text-xs">
                <span>Two-factor authentication (TOTP / Passkey) required for Admin & Finance roles (config placeholder)</span>
                <input type="checkbox" checked={draft.security.requireTwoFactorForAdmins} onChange={(e) => setDraft({ ...draft, security: { ...draft.security, requireTwoFactorForAdmins: e.target.checked } })} className="size-4 accent-[#C8F53C]" />
              </label>
              <label className="flex items-center justify-between rounded-xl border border-border bg-tonal/40 px-4 py-3 text-xs">
                <span>Enforce office IP allowlist for Finance settlement approvals</span>
                <input type="checkbox" checked={draft.security.enforceIpAllowlistForFinance} onChange={(e) => setDraft({ ...draft, security: { ...draft.security, enforceIpAllowlistForFinance: e.target.checked } })} className="size-4 accent-[#C8F53C]" />
              </label>
              <div>
                <p className="mb-2 font-display text-sm font-bold">Active Staff Sessions Overview</p>
                <ul className="flex flex-col gap-2 text-xs">
                  {draft.security.activeSessions.map((ses) => (
                    <li key={ses.id} className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5">
                      <div>
                        <p className="font-medium text-foreground">{ses.user} · {ses.device}</p>
                        <p className="text-[11px] text-subtle">{ses.location}</p>
                      </div>
                      <StatusPill tone={ses.lastActive === 'Active now' ? 'lime' : 'neutral'}>{ses.lastActive}</StatusPill>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </Panel>
      </div>

      <ConfirmDialog
        open={!!confirmSave}
        onOpenChange={(o) => !o && setConfirmSave(null)}
        title={confirmSave === 'reset' ? `Reset ${activeMeta.label} settings?` : `Save sensitive ${activeMeta.label} changes?`}
        description={
          confirmSave === 'reset'
            ? `Reverts ${activeMeta.label} configuration to PASS platform defaults.`
            : `Updating ${activeMeta.label} rules affects operational governance across PASS. Confirm to persist in this workspace.`
        }
        tone={confirmSave === 'reset' ? 'warning' : 'lime'}
        confirmLabel={confirmSave === 'reset' ? 'Reset Defaults' : 'Confirm Save'}
        onConfirm={() => {
          if (confirmSave === 'reset') commitReset()
          else commitSave()
        }}
      />
    </div>
  )
}

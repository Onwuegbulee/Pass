'use client'

import { useState } from 'react'
import { KeyRound, LogOut, ShieldCheck, User } from 'lucide-react'
import { toast } from 'sonner'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import { FormField, OpsPageHeader, fieldInputClass } from '@/components/ops/ops-primitives'
import { useCommand } from './command-provider'

export function CommandProfile() {
  const { data, refresh, logout } = useCommand()
  const [fullName, setFullName] = useState(data?.superAdmin?.fullName ?? '')
  const [email, setEmail] = useState(data?.superAdmin?.email ?? '')
  const [twoFactor, setTwoFactor] = useState(data?.superAdmin?.twoFactorEnabled ?? false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')

  if (!data?.superAdmin) return null

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch('/api/command/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'profile', fullName, email, twoFactorEnabled: twoFactor }),
    })
    if (res.ok) {
      toast.success('Profile updated')
      await refresh()
    } else {
      toast.error('Could not update profile')
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch('/api/command/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'password', currentPassword, newPassword }),
    })
    const json = await res.json()
    if (res.ok) {
      toast.success('Password changed successfully')
      setCurrentPassword('')
      setNewPassword('')
    } else {
      toast.error(json.error || 'Password update failed')
    }
  }

  async function revokeSession(sessionId: string) {
    await fetch('/api/command/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'revoke_session', sessionId }),
    })
    toast.success('Session revoked')
    await refresh()
  }

  return (
    <div className="flex flex-col gap-5">
      <OpsPageHeader
        eyebrow="PASS Command · Account Security"
        title="Super Admin Profile"
        description="Manage your personal Super Admin identity, password, two-factor preference, active sessions, and login history."
        actions={
          <button type="button" onClick={logout} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-error/40 bg-error/10 px-3.5 text-xs font-semibold text-error">
            <LogOut className="size-3.5" /> Sign Out
          </button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel className="p-5">
          <PanelHeader icon={User} title="Profile Information" className="px-0 pt-0" />
          <form onSubmit={saveProfile} className="mt-4 flex flex-col gap-3.5">
            <FormField label="Full name"><input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={fieldInputClass} /></FormField>
            <FormField label="Email address"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={fieldInputClass} /></FormField>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input type="checkbox" checked={twoFactor} onChange={(e) => setTwoFactor(e.target.checked)} className="size-4 accent-[#4D6300]" />
              Enable Two-Factor Authentication (TOTP preference)
            </label>
            <button type="submit" className="h-9 w-fit rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">Save Profile</button>
          </form>
        </Panel>

        <Panel className="p-5">
          <PanelHeader icon={KeyRound} title="Change Password" className="px-0 pt-0" />
          <form onSubmit={changePassword} className="mt-4 flex flex-col gap-3.5">
            <FormField label="Current password"><input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={fieldInputClass} /></FormField>
            <FormField label="New password (min 10 characters)"><input type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={fieldInputClass} /></FormField>
            <button type="submit" className="h-9 w-fit rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">Update Password</button>
          </form>
        </Panel>
      </div>

      <Panel className="p-5">
        <PanelHeader icon={ShieldCheck} title="Active Sessions" className="px-0 pt-0" />
        <ul className="mt-4 flex flex-col gap-2 text-xs">
          {data.sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-tonal/40 px-4 py-3">
              <div>
                <p className="font-medium">{s.userAgent} · {s.ip}</p>
                <p className="text-[11px] text-subtle">Expires {new Date(s.expiresAt).toLocaleString('en-GB', { timeZone: 'Africa/Lagos' })} WAT</p>
              </div>
              {s.isCurrent ? (
                <StatusPill tone="lime">Current Session</StatusPill>
              ) : (
                <button type="button" onClick={() => revokeSession(s.id)} className="text-error hover:underline">Revoke</button>
              )}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}

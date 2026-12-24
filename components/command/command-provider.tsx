'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import type {
  ClientRecord,
  CommandAttendee,
  CommandAuditLog,
  CommandEnquiry,
  CommandEvent,
  CommandNotification,
  CommandOrder,
  CommandPayment,
  CommandPlatformSettings,
  CommandRefund,
  CommandSettlement,
  EventWorkspace,
  MonitoringVisibility,
  Organisation,
  OrganisationAccountStatus,
  PublicPlatformConfig,
  SystemHealthService,
  TicketTypeRecord,
} from '@/lib/command-types'

export interface SanitizedOrganisationAccount {
  id: string
  accountCode: string
  organisationId: string
  username: string
  status: OrganisationAccountStatus
  failedLoginAttempts: number
  lastLoginAt: string | null
  createdAt: string
  loginHistory: { at: string; ip: string; userAgent: string; outcome: 'Success' | 'Failed' }[]
}

export interface SanitizedSuperAdmin {
  id: string
  username: string
  email: string
  fullName: string
  role: 'Platform Owner' | 'Super Admin'
  permissions: string[]
  mustChangePassword: boolean
  twoFactorEnabled: boolean
  lastLoginAt: string | null
  createdAt: string
  loginHistory: { at: string; ip: string; userAgent: string; outcome: 'Success' | 'Failed' }[]
}

export interface SanitizedEventAccount {
  id: string
  accountCode: string
  eventId: string
  loginIdentifier: string
  designatedContactName: string
  designatedContactEmail: string
  designatedContactPhone: string
  status: 'Invitation Pending' | 'Active' | 'Suspended' | 'Disabled'
  failedLoginAttempts: number
  lastLoginAt: string | null
  createdAt: string
  activatedAt: string | null
  loginHistory: { at: string; ip: string; userAgent: string; outcome: 'Success' | 'Failed' }[]
}

export interface CommandSessionView {
  id: string
  createdAt: string
  lastActiveAt: string
  expiresAt: string
  ip: string
  userAgent: string
  isCurrent: boolean
}

export interface CommandInvitationView {
  id: string
  eventId: string
  accountId: string
  sentToEmail: string
  createdAt: string
  expiresAt: string
  usedAt: string | null
  revokedAt: string | null
  devPreviewUrl?: string
}

export interface CommandMonitoringView {
  id: string
  eventId: string
  title: string
  visibility: MonitoringVisibility
  passwordProtected: boolean
  expiresAt: string
  revokedAt: string | null
  createdBy: string
  createdAt: string
  viewCount: number
  devPreviewUrl?: string
}

export interface CommandOverviewData {
  kpis: {
    totalEvents: number
    activeEvents: number
    upcomingEvents: number
    liveEvents: number
    completedEvents: number
    totalTicketsSold: number
    grossTicketRevenue: number
    totalTransactions: number
    totalAttendees: number
    totalCheckIns: number
    activeEventAccounts: number
    totalOrganisations?: number
    activeOrganisationAccounts?: number
    pendingSettlements: number
  }
  superAdmin: SanitizedSuperAdmin | null
  sessions: CommandSessionView[]
  organisations?: Organisation[]
  organisationAccounts?: SanitizedOrganisationAccount[]
  clientRecords: ClientRecord[]
  events: CommandEvent[]
  eventAccounts: SanitizedEventAccount[]
  eventWorkspaces: EventWorkspace[]
  eventInvitations: CommandInvitationView[]
  monitoringTokens: CommandMonitoringView[]
  ticketTypes: TicketTypeRecord[]
  orders: CommandOrder[]
  payments: CommandPayment[]
  refunds: CommandRefund[]
  attendees: CommandAttendee[]
  settlements: CommandSettlement[]
  enquiries: CommandEnquiry[]
  publicPlatform: PublicPlatformConfig
  notifications: CommandNotification[]
  auditLogs: CommandAuditLog[]
  platformSettings: CommandPlatformSettings
  systemHealth: SystemHealthService[]
  gatewayLogs: { id: string; at: string; provider: string; level: 'INFO' | 'WARN' | 'ERROR'; message: string }[]
}

interface CommandContextValue {
  data: CommandOverviewData | null
  loading: boolean
  error: string
  refresh: () => Promise<void>
  logout: () => Promise<void>
  prefillEnquiryId: string | null
  setPrefillEnquiryId: (id: string | null) => void
}

const CommandContext = createContext<CommandContextValue | null>(null)

export function CommandProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [data, setData] = useState<CommandOverviewData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [prefillEnquiryId, setPrefillEnquiryId] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/command/overview', { cache: 'no-store' })
      if (res.status === 401) {
        router.replace('/superadmin')
        return
      }
      if (res.status === 403) {
        const body = await res.json().catch(() => ({}))
        if (body?.mustChangePassword) {
          router.replace('/superadmin/change-password')
          return
        }
      }
      if (!res.ok) {
        setError('Failed to load PASS Command data.')
        setLoading(false)
        return
      }
      const json = (await res.json()) as CommandOverviewData
      setData(json)
      setError('')
    } catch {
      setError('Network error while contacting PASS Command API.')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    refresh()
  }, [refresh])

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    setData(null)
    router.replace('/superadmin')
    router.refresh()
  }, [router])

  return (
    <CommandContext.Provider
      value={{ data, loading, error, refresh, logout, prefillEnquiryId, setPrefillEnquiryId }}
    >
      {children}
    </CommandContext.Provider>
  )
}

export function useCommand() {
  const ctx = useContext(CommandContext)
  if (!ctx) throw new Error('useCommand must be used inside CommandProvider')
  return ctx
}

'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import {
  initialAuditLogs,
  initialEventRequests,
  initialEvents,
  initialLedgerEntries,
  initialOrders,
  initialOrganisers,
  initialPaymentTransactions,
  initialPlatformSettings,
  initialReadiness,
  initialRefunds,
  initialRolePermissions,
  initialScanners,
  initialSettlements,
  initialStaff,
  initialSupportCases,
  initialTickets,
} from '@/lib/ops-data'
import type {
  AuditLogRecord,
  EventReadinessRecord,
  EventRequest,
  LedgerEntry,
  ManagedEvent,
  OrderRecord,
  Organiser,
  PaymentTransactionRecord,
  PermissionAction,
  PlatformSettingsState,
  RefundRecord,
  ScannerDevice,
  SettlementRecord,
  StaffMember,
  StaffRole,
  SupportCase,
  TicketRecord,
} from '@/lib/ops-types'

export interface EventDraftFromRequest {
  sourceRequestId: string
  sourceRequestRef: string
  organiserId?: string
  organiserName: string
  contactPerson: string
  email: string
  phone: string
  title: string
  category: string
  isoDate: string
  venue: string
  expectedAttendance: number
  ticketingNotes: string
}

export interface CrossNavIntent {
  organiserId?: string
  eventId?: string
  orderRef?: string
  ticketRef?: string
  openCreateWizard?: boolean
  draftFromRequest?: EventDraftFromRequest
}

interface PassOpsContextValue {
  organisers: Organiser[]
  setOrganisers: React.Dispatch<React.SetStateAction<Organiser[]>>
  events: ManagedEvent[]
  setEvents: React.Dispatch<React.SetStateAction<ManagedEvent[]>>
  requests: EventRequest[]
  setRequests: React.Dispatch<React.SetStateAction<EventRequest[]>>
  orders: OrderRecord[]
  setOrders: React.Dispatch<React.SetStateAction<OrderRecord[]>>
  paymentTransactions: PaymentTransactionRecord[]
  setPaymentTransactions: React.Dispatch<React.SetStateAction<PaymentTransactionRecord[]>>
  tickets: TicketRecord[]
  setTickets: React.Dispatch<React.SetStateAction<TicketRecord[]>>
  scanners: ScannerDevice[]
  setScanners: React.Dispatch<React.SetStateAction<ScannerDevice[]>>
  readiness: EventReadinessRecord[]
  setReadiness: React.Dispatch<React.SetStateAction<EventReadinessRecord[]>>
  supportCases: SupportCase[]
  setSupportCases: React.Dispatch<React.SetStateAction<SupportCase[]>>
  ledger: LedgerEntry[]
  setLedger: React.Dispatch<React.SetStateAction<LedgerEntry[]>>
  settlements: SettlementRecord[]
  setSettlements: React.Dispatch<React.SetStateAction<SettlementRecord[]>>
  refunds: RefundRecord[]
  setRefunds: React.Dispatch<React.SetStateAction<RefundRecord[]>>
  staff: StaffMember[]
  setStaff: React.Dispatch<React.SetStateAction<StaffMember[]>>
  rolePermissions: Record<StaffRole, Record<string, PermissionAction[]>>
  setRolePermissions: React.Dispatch<React.SetStateAction<Record<StaffRole, Record<string, PermissionAction[]>>>>
  auditLogs: AuditLogRecord[]
  appendAuditLog: (entry: Omit<AuditLogRecord, 'reference' | 'timestamp'>) => void
  settings: PlatformSettingsState
  setSettings: React.Dispatch<React.SetStateAction<PlatformSettingsState>>
  intent: CrossNavIntent
  setIntent: React.Dispatch<React.SetStateAction<CrossNavIntent>>
  clearIntent: () => void
  markRequestConverted: (requestId: string, createdEventId: string) => void
}

const PassOpsContext = createContext<PassOpsContextValue | null>(null)

export function PassOpsProvider({ children }: { children: ReactNode }) {
  const [organisers, setOrganisers] = useState<Organiser[]>(initialOrganisers)
  const [events, setEvents] = useState<ManagedEvent[]>(initialEvents)
  const [requests, setRequests] = useState<EventRequest[]>(initialEventRequests)
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders)
  const [paymentTransactions, setPaymentTransactions] = useState<PaymentTransactionRecord[]>(initialPaymentTransactions)
  const [tickets, setTickets] = useState<TicketRecord[]>(initialTickets)
  const [scanners, setScanners] = useState<ScannerDevice[]>(initialScanners)
  const [readiness, setReadiness] = useState<EventReadinessRecord[]>(initialReadiness)
  const [supportCases, setSupportCases] = useState<SupportCase[]>(initialSupportCases)
  const [ledger, setLedger] = useState<LedgerEntry[]>(initialLedgerEntries)
  const [settlements, setSettlements] = useState<SettlementRecord[]>(initialSettlements)
  const [refunds, setRefunds] = useState<RefundRecord[]>(initialRefunds)
  const [staff, setStaff] = useState<StaffMember[]>(initialStaff)
  const [rolePermissions, setRolePermissions] = useState(initialRolePermissions)
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>(initialAuditLogs)
  const [settings, setSettings] = useState<PlatformSettingsState>(initialPlatformSettings)
  const [intent, setIntent] = useState<CrossNavIntent>({})

  function appendAuditLog(entry: Omit<AuditLogRecord, 'reference' | 'timestamp'>) {
    const now = new Date()
    const formatted =
      now.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Africa/Lagos',
      }) + ' WAT'
    setAuditLogs((prev) => [
      {
        ...entry,
        reference: `AUD-2026-${9915 + prev.length}`,
        timestamp: formatted,
      },
      ...prev,
    ])
  }

  function clearIntent() {
    setIntent({})
  }

  function markRequestConverted(requestId: string, createdEventId: string) {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Converted',
              convertedEventId: createdEventId,
              timeline: [
                ...r.timeline,
                {
                  date: 'Just now',
                  label: `Converted into event (${createdEventId})`,
                  actor: 'Daniel Onwuegbule',
                },
              ],
            }
          : r,
      ),
    )
    toast.success('Event request marked as Converted')
  }

  return (
    <PassOpsContext.Provider
      value={{
        organisers,
        setOrganisers,
        events,
        setEvents,
        requests,
        setRequests,
        orders,
        setOrders,
        paymentTransactions,
        setPaymentTransactions,
        tickets,
        setTickets,
        scanners,
        setScanners,
        readiness,
        setReadiness,
        supportCases,
        setSupportCases,
        ledger,
        setLedger,
        settlements,
        setSettlements,
        refunds,
        setRefunds,
        staff,
        setStaff,
        rolePermissions,
        setRolePermissions,
        auditLogs,
        appendAuditLog,
        settings,
        setSettings,
        intent,
        setIntent,
        clearIntent,
        markRequestConverted,
      }}
    >
      {children}
    </PassOpsContext.Provider>
  )
}

export function usePassOps() {
  const ctx = useContext(PassOpsContext)
  if (!ctx) {
    throw new Error('usePassOps must be used inside PassOpsProvider')
  }
  return ctx
}

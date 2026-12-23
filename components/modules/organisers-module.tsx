'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowUpDown,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Mail,
  MapPin,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  Phone,
  Plus,
  ReceiptText,
  RefreshCw,
  ShieldAlert,
  Upload,
  UserCheck,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { usePassOps } from '@/components/providers/pass-ops-provider'
import { Panel, PanelHeader, StatusPill, type StatusTone } from '@/components/dashboard/panel'
import {
  DataTablePagination,
  DetailKv,
  EmptyState,
  FilterSelect,
  FormField,
  KpiGrid,
  OpsPageHeader,
  SearchField,
  SectionTabs,
  fieldInputClass,
  fieldTextareaClass,
} from '@/components/ops/ops-primitives'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { formatNaira, formatNumber } from '@/lib/format'
import type { Organiser, OrganiserType, VerificationStatus } from '@/lib/ops-types'

const ORGANISER_TYPES: OrganiserType[] = [
  'Event Promoter',
  'Corporate / Summit',
  'Faith & Community',
  'Festival & Concert',
  'Tech & Innovation',
  'Venue Partner',
]

const PAGE_SIZE = 7

function verificationTone(status: VerificationStatus): StatusTone {
  switch (status) {
    case 'Verified':
      return 'success'
    case 'Pending Verification':
      return 'warning'
    case 'Documents Requested':
      return 'info'
    case 'Rejected':
      return 'error'
  }
}

function accountTone(status: Organiser['accountStatus']): StatusTone {
  switch (status) {
    case 'Active':
      return 'lime'
    case 'Onboarding':
      return 'neutral'
    case 'Suspended':
      return 'error'
  }
}

type SortKey = 'name' | 'eventsCount' | 'ticketsSold' | 'dateOnboarded'

export function OrganisersModule() {
  const router = useRouter()
  const { organisers, setOrganisers, events, orders, appendAuditLog, intent, setIntent, clearIntent } =
    usePassOps()

  const [query, setQuery] = useState('')
  const [verFilter, setVerFilter] = useState<string>('All')
  const [accFilter, setAccFilter] = useState<string>('All')
  const [typeFilter, setTypeFilter] = useState<string>('All')
  const [sortBy, setSortBy] = useState<SortKey>('ticketsSold')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(0)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<'profile' | 'documents' | 'events' | 'finance'>('profile')
  const [noteInput, setNoteInput] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formState, setFormState] = useState({
    name: '',
    type: 'Event Promoter' as OrganiserType,
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
    registrationNumber: '',
    description: '',
    documents: [] as string[],
  })
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const [confirmAction, setConfirmAction] = useState<{
    kind: 'verify' | 'reject' | 'request_docs' | 'suspend' | 'reactivate'
    organiser: Organiser
  } | null>(null)

  useEffect(() => {
    if (intent.organiserId) {
      setSelectedId(intent.organiserId)
      clearIntent()
    }
  }, [intent.organiserId, clearIntent])

  const selected = useMemo(
    () => organisers.find((o) => o.id === selectedId) ?? null,
    [organisers, selectedId],
  )

  const kpis = useMemo(() => {
    const total = organisers.length
    const verified = organisers.filter((o) => o.verificationStatus === 'Verified').length
    const pending = organisers.filter(
      (o) =>
        o.verificationStatus === 'Pending Verification' ||
        o.verificationStatus === 'Documents Requested',
    ).length
    const rejected = organisers.filter((o) => o.verificationStatus === 'Rejected').length
    const suspended = organisers.filter((o) => o.accountStatus === 'Suspended').length
    const thisMonth = organisers.filter((o) => o.onboardedThisMonth).length

    return [
      { id: 'total', label: 'Total organisers', value: formatNumber(total), hint: 'Registered on PASS', icon: Building2 },
      { id: 'verified', label: 'Verified organisers', value: formatNumber(verified), hint: `${Math.round((verified / Math.max(1, total)) * 100)}% of directory`, accent: 'success' as const, icon: BadgeCheck },
      { id: 'pending', label: 'Pending verification', value: formatNumber(pending), hint: 'Requires KYC review', accent: 'warning' as const, icon: Clock },
      { id: 'rejected', label: 'Rejected applications', value: formatNumber(rejected), hint: 'Failed compliance checks', accent: 'error' as const, icon: XCircle },
      { id: 'suspended', label: 'Suspended organisers', value: formatNumber(suspended), hint: 'Payouts & publishing frozen', accent: 'error' as const, icon: PauseCircle },
      { id: 'month', label: 'Onboarded this month', value: formatNumber(thisMonth), change: 14.2, hint: 'December 2026 intake', accent: 'lime' as const, icon: UserCheck },
    ]
  }, [organisers])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = organisers.filter((o) => {
      if (verFilter !== 'All' && o.verificationStatus !== verFilter) return false
      if (accFilter !== 'All' && o.accountStatus !== accFilter) return false
      if (typeFilter !== 'All' && o.type !== typeFilter) return false
      if (!q) return true
      return (
        o.name.toLowerCase().includes(q) ||
        o.contactPerson.toLowerCase().includes(q) ||
        o.email.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.registrationNumber.toLowerCase().includes(q)
      )
    })

    return [...list].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1
      if (sortBy === 'name') return a.name.localeCompare(b.name) * mul
      if (sortBy === 'eventsCount') return (a.eventsCount - b.eventsCount) * mul
      if (sortBy === 'ticketsSold') return (a.ticketsSold - b.ticketsSold) * mul
      return a.dateOnboarded.localeCompare(b.dateOnboarded) * mul
    })
  }, [organisers, query, verFilter, accFilter, typeFilter, sortBy, sortDir])

  const paged = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  function toggleSort(key: SortKey) {
    if (sortBy === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(key)
      setSortDir(key === 'name' ? 'asc' : 'desc')
    }
  }

  function openAddModal() {
    setEditingId(null)
    setFormState({
      name: '',
      type: 'Event Promoter',
      contactPerson: '',
      email: '',
      phone: '',
      address: '',
      registrationNumber: '',
      description: '',
      documents: [],
    })
    setFormErrors({})
    setFormOpen(true)
  }

  function openEditModal(org: Organiser) {
    setEditingId(org.id)
    setFormState({
      name: org.name,
      type: org.type,
      contactPerson: org.contactPerson,
      email: org.email,
      phone: org.phone,
      address: org.address,
      registrationNumber: org.registrationNumber,
      description: org.description,
      documents: org.documents.map((d) => d.name),
    })
    setFormErrors({})
    setFormOpen(true)
  }

  function submitForm(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!formState.name.trim()) errs.name = 'Business or organisation name is required.'
    if (!formState.contactPerson.trim()) errs.contactPerson = 'Contact person is required.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formState.email.trim())) errs.email = 'Enter a valid email address.'
    if (formState.phone.trim().length < 8) errs.phone = 'Enter a valid Nigerian/international phone number.'
    if (!formState.address.trim()) errs.address = 'Business address is required.'
    if (!formState.registrationNumber.trim()) errs.registrationNumber = 'CAC or registration reference is required.'
    if (formState.description.trim().length < 15) errs.description = 'Provide at least 15 characters describing the organiser.'

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs)
      return
    }

    if (editingId) {
      setOrganisers((prev) =>
        prev.map((o) =>
          o.id === editingId
            ? {
                ...o,
                name: formState.name.trim(),
                type: formState.type,
                contactPerson: formState.contactPerson.trim(),
                email: formState.email.trim(),
                phone: formState.phone.trim(),
                address: formState.address.trim(),
                registrationNumber: formState.registrationNumber.trim(),
                description: formState.description.trim(),
              }
            : o,
        ),
      )
      appendAuditLog({
        actor: 'Daniel Onwuegbule',
        role: 'Operations Manager',
        action: 'Updated organiser profile',
        actionType: 'Update',
        module: 'Organisers',
        relatedRecord: formState.name.trim(),
        ipOrDevice: 'PASS Ops Web',
        outcome: 'Success',
        context: 'Edited organiser contact & business metadata.',
      })
      toast.success('Organiser updated', { description: formState.name.trim() })
    } else {
      const id = `org-${Date.now()}`
      const docs = (formState.documents.length ? formState.documents : ['CAC Registration Upload.pdf']).map(
        (name, idx) => ({
          id: `doc-${Date.now()}-${idx}`,
          name,
          type: 'Supporting Document',
          uploadedAt: '23 Dec 2026',
          status: 'Pending' as const,
        }),
      )
      const created: Organiser = {
        id,
        name: formState.name.trim(),
        type: formState.type,
        contactPerson: formState.contactPerson.trim(),
        email: formState.email.trim(),
        phone: formState.phone.trim(),
        address: formState.address.trim(),
        registrationNumber: formState.registrationNumber.trim(),
        description: formState.description.trim(),
        verificationStatus: 'Pending Verification',
        accountStatus: 'Onboarding',
        dateOnboarded: '23 Dec 2026',
        onboardedThisMonth: true,
        eventsCount: 0,
        ticketsSold: 0,
        grossSales: 0,
        netPayable: 0,
        settledAmount: 0,
        documents: docs,
        verificationHistory: [
          { id: `vh-${Date.now()}`, date: '23 Dec 2026', actor: 'Daniel Onwuegbule', action: 'Onboarded', note: 'Added manually by Operations staff; queued for verification.' },
        ],
        notes: [],
        recentActivity: ['Organiser profile created and queued for KYC review'],
      }
      setOrganisers((prev) => [created, ...prev])
      appendAuditLog({
        actor: 'Daniel Onwuegbule',
        role: 'Operations Manager',
        action: 'Created new organiser record',
        actionType: 'Create',
        module: 'Organisers',
        relatedRecord: created.name,
        ipOrDevice: 'PASS Ops Web',
        outcome: 'Success',
        context: `Type: ${created.type}, Reg: ${created.registrationNumber}`,
      })
      toast.success('Organiser added to directory', { description: `${created.name} is pending verification.` })
      setSelectedId(id)
    }
    setFormOpen(false)
  }

  function handleConfirmedAction(reason?: string) {
    if (!confirmAction) return
    const { kind, organiser } = confirmAction
    const nowLabel = '23 Dec 2026'

    setOrganisers((prev) =>
      prev.map((o) => {
        if (o.id !== organiser.id) return o
        if (kind === 'verify') {
          return {
            ...o,
            verificationStatus: 'Verified',
            accountStatus: 'Active',
            documents: o.documents.map((d) => ({ ...d, status: 'Approved' })),
            verificationHistory: [
              { id: `vh-${Date.now()}`, date: nowLabel, actor: 'Daniel Onwuegbule', action: 'Verified', note: reason ?? 'KYC documents approved.' },
              ...o.verificationHistory,
            ],
            recentActivity: ['Organiser verified & activated', ...o.recentActivity],
          }
        }
        if (kind === 'reject') {
          return {
            ...o,
            verificationStatus: 'Rejected',
            accountStatus: 'Suspended',
            verificationHistory: [
              { id: `vh-${Date.now()}`, date: nowLabel, actor: 'Daniel Onwuegbule', action: 'Rejected', note: reason ?? 'Application rejected.' },
              ...o.verificationHistory,
            ],
            recentActivity: [`Application rejected: ${reason ?? 'Compliance failure'}`, ...o.recentActivity],
          }
        }
        if (kind === 'request_docs') {
          return {
            ...o,
            verificationStatus: 'Documents Requested',
            verificationHistory: [
              { id: `vh-${Date.now()}`, date: nowLabel, actor: 'Daniel Onwuegbule', action: 'Documents Requested', note: reason ?? 'Additional KYC documents requested.' },
              ...o.verificationHistory,
            ],
            recentActivity: [`Additional documents requested`, ...o.recentActivity],
          }
        }
        if (kind === 'suspend') {
          return {
            ...o,
            accountStatus: 'Suspended',
            verificationHistory: [
              { id: `vh-${Date.now()}`, date: nowLabel, actor: 'Daniel Onwuegbule', action: 'Suspended', note: reason ?? 'Account suspended.' },
              ...o.verificationHistory,
            ],
            recentActivity: [`Suspended: ${reason ?? 'Policy review'}`, ...o.recentActivity],
          }
        }
        return {
          ...o,
          accountStatus: 'Active',
          verificationHistory: [
            { id: `vh-${Date.now()}`, date: nowLabel, actor: 'Daniel Onwuegbule', action: 'Reactivated', note: reason ?? 'Account reactivated.' },
            ...o.verificationHistory,
          ],
          recentActivity: ['Account reactivated', ...o.recentActivity],
        }
      }),
    )

    const actionLabels = {
      verify: 'Verified organiser',
      reject: 'Rejected organiser application',
      request_docs: 'Requested additional documents',
      suspend: 'Suspended organiser account',
      reactivate: 'Reactivated organiser account',
    }

    appendAuditLog({
      actor: 'Daniel Onwuegbule',
      role: 'Operations Manager',
      action: actionLabels[kind],
      actionType: kind === 'suspend' || kind === 'reactivate' ? 'Security' : 'Approval',
      module: 'Organisers',
      relatedRecord: organiser.name,
      ipOrDevice: 'PASS Ops Web',
      outcome: 'Success',
      context: reason ?? actionLabels[kind],
      isSecurityEvent: kind === 'suspend' || kind === 'reactivate',
    })
    toast.success(actionLabels[kind], { description: organiser.name })
  }

  function addStaffNote(e: React.FormEvent) {
    e.preventDefault()
    if (!selected || !noteInput.trim()) return
    const body = noteInput.trim()
    setOrganisers((prev) =>
      prev.map((o) =>
        o.id === selected.id
          ? {
              ...o,
              notes: [
                { id: `sn-${Date.now()}`, author: 'Daniel Onwuegbule', createdAt: 'Just now', body },
                ...o.notes,
              ],
            }
          : o,
      ),
    )
    setNoteInput('')
    toast.success('Internal note added')
  }

  const organiserEvents = useMemo(
    () => (selected ? events.filter((ev) => ev.organiserId === selected.id) : []),
    [selected, events],
  )
  const organiserOrders = useMemo(
    () => (selected ? orders.filter((ord) => ord.organiserId === selected.id) : []),
    [selected, orders],
  )

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Workspace · Organiser Governance"
        title="Organisers"
        description="Onboard, verify, monitor, and govern event organisers operating on the PASS platform."
        actions={
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-lime px-3.5 text-[13px] font-semibold text-on-lime transition-colors hover:bg-lime/85"
          >
            <Plus className="size-4" />
            Add organiser
          </button>
        }
      />

      <KpiGrid items={kpis} columns={6} />

      <Panel>
        <PanelHeader
          icon={Building2}
          title="Organiser Directory"
          description={`${filtered.length} matching records across ${organisers.length} registered organisers`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SearchField
                value={query}
                onChange={(v) => {
                  setQuery(v)
                  setPage(0)
                }}
                placeholder="Search name, contact, email, CAC…"
                className="w-60"
              />
              <FilterSelect
                label="Verification status"
                value={verFilter}
                onChange={(v) => {
                  setVerFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All verification' },
                  { value: 'Verified', label: 'Verified' },
                  { value: 'Pending Verification', label: 'Pending Verification' },
                  { value: 'Documents Requested', label: 'Documents Requested' },
                  { value: 'Rejected', label: 'Rejected' },
                ]}
              />
              <FilterSelect
                label="Account status"
                value={accFilter}
                onChange={(v) => {
                  setAccFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All accounts' },
                  { value: 'Active', label: 'Active' },
                  { value: 'Onboarding', label: 'Onboarding' },
                  { value: 'Suspended', label: 'Suspended' },
                ]}
              />
              <FilterSelect
                label="Organiser type"
                value={typeFilter}
                onChange={(v) => {
                  setTypeFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All types' },
                  ...ORGANISER_TYPES.map((t) => ({ value: t, label: t })),
                ]}
              />
            </div>
          }
        />

        <div className="mt-4 overflow-x-auto">
          {paged.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No organisers match your filters"
              description="Adjust your search query or reset status filters to see all PASS organisers."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setVerFilter('All')
                    setAccFilter('All')
                    setTypeFilter('All')
                  }}
                  className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-semibold hover:bg-tonal"
                >
                  Reset filters
                </button>
              }
            />
          ) : (
            <table className="w-full min-w-[1060px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                  <th className="px-5 py-2.5 font-medium">
                    <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 hover:text-foreground">
                      Organiser / Business <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-medium">Contact & Email</th>
                  <th className="px-3 py-2.5 font-medium">Phone</th>
                  <th className="px-3 py-2.5 font-medium">Type</th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    <button type="button" onClick={() => toggleSort('eventsCount')} className="inline-flex items-center gap-1 hover:text-foreground">
                      Events <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    <button type="button" onClick={() => toggleSort('ticketsSold')} className="inline-flex items-center gap-1 hover:text-foreground">
                      Tickets Sold <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-medium">Verification</th>
                  <th className="px-3 py-2.5 font-medium">Account</th>
                  <th className="px-3 py-2.5 font-medium">
                    <button type="button" onClick={() => toggleSort('dateOnboarded')} className="inline-flex items-center gap-1 hover:text-foreground">
                      Onboarded <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((org) => (
                  <tr
                    key={org.id}
                    onClick={() => {
                      setSelectedId(org.id)
                      setDetailTab('profile')
                    }}
                    className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-tonal"
                  >
                    <td className="px-5 py-3">
                      <span className="block font-medium text-foreground">{org.name}</span>
                      <span className="font-mono text-[11px] text-subtle">{org.registrationNumber}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="block text-foreground">{org.contactPerson}</span>
                      <span className="block text-xs text-muted-foreground">{org.email}</span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-muted-foreground tabular">{org.phone}</td>
                    <td className="px-3 py-3 text-muted-foreground">{org.type}</td>
                    <td className="px-3 py-3 text-right font-display font-bold tabular">{org.eventsCount}</td>
                    <td className="px-3 py-3 text-right font-display font-bold tabular">{formatNumber(org.ticketsSold)}</td>
                    <td className="px-3 py-3">
                      <StatusPill tone={verificationTone(org.verificationStatus)} dot>
                        {org.verificationStatus}
                      </StatusPill>
                    </td>
                    <td className="px-3 py-3">
                      <StatusPill tone={accountTone(org.accountStatus)}>{org.accountStatus}</StatusPill>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs text-muted-foreground tabular">{org.dateOnboarded}</td>
                    <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:bg-tonal hover:text-foreground">
                          <MoreHorizontal className="size-4" />
                          <span className="sr-only">Actions for {org.name}</span>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuItem onClick={() => setSelectedId(org.id)}>
                            <Eye /> View profile
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditModal(org)}>
                            <Pencil /> Edit organiser
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setIntent({ organiserId: org.id })
                              router.push('/events')
                            }}
                          >
                            <CalendarDays /> View organiser events
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setIntent({ organiserId: org.id })
                              router.push('/orders')
                            }}
                          >
                            <ReceiptText /> View organiser transactions
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {org.verificationStatus !== 'Verified' && (
                            <DropdownMenuItem onClick={() => setConfirmAction({ kind: 'verify', organiser: org })}>
                              <CheckCircle2 /> Verify organiser
                            </DropdownMenuItem>
                          )}
                          {org.verificationStatus !== 'Documents Requested' && org.verificationStatus !== 'Verified' && (
                            <DropdownMenuItem onClick={() => setConfirmAction({ kind: 'request_docs', organiser: org })}>
                              <FileText /> Request additional documents
                            </DropdownMenuItem>
                          )}
                          {org.verificationStatus !== 'Rejected' && org.verificationStatus !== 'Verified' && (
                            <DropdownMenuItem variant="destructive" onClick={() => setConfirmAction({ kind: 'reject', organiser: org })}>
                              <XCircle /> Reject application
                            </DropdownMenuItem>
                          )}
                          {org.accountStatus !== 'Suspended' ? (
                            <DropdownMenuItem variant="destructive" onClick={() => setConfirmAction({ kind: 'suspend', organiser: org })}>
                              <ShieldAlert /> Suspend organiser
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => setConfirmAction({ kind: 'reactivate', organiser: org })}>
                              <RefreshCw /> Reactivate organiser
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <DataTablePagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
      </Panel>

      {/* Organiser Detail Drawer */}
      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent variant="drawer">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone={verificationTone(selected.verificationStatus)} dot>
                    {selected.verificationStatus}
                  </StatusPill>
                  <StatusPill tone={accountTone(selected.accountStatus)}>{selected.accountStatus}</StatusPill>
                  <span className="font-mono text-xs text-subtle">{selected.registrationNumber}</span>
                </div>
                <DialogTitle className="mt-2">{selected.name}</DialogTitle>
                <DialogDescription>
                  {selected.type} · Onboarded {selected.dateOnboarded}
                </DialogDescription>
              </DialogHeader>

              <div className="border-b border-border px-5">
                <SectionTabs
                  value={detailTab}
                  onChange={setDetailTab}
                  tabs={[
                    { id: 'profile', label: 'Profile & Notes' },
                    { id: 'documents', label: 'Documents & KYC', badge: selected.documents.length },
                    { id: 'events', label: 'Events', badge: organiserEvents.length },
                    { id: 'finance', label: 'Financials & Activity' },
                  ]}
                />
              </div>

              <DialogBody className="flex flex-col gap-5">
                {detailTab === 'profile' && (
                  <>
                    <dl className="grid gap-3 sm:grid-cols-2">
                      <DetailKv label="Contact person" value={selected.contactPerson} />
                      <DetailKv
                        label="Email address"
                        value={
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="size-3.5 text-muted-foreground" /> {selected.email}
                          </span>
                        }
                      />
                      <DetailKv
                        label="Phone number"
                        value={
                          <span className="inline-flex items-center gap-1.5 tabular">
                            <Phone className="size-3.5 text-muted-foreground" /> {selected.phone}
                          </span>
                        }
                      />
                      <DetailKv label="Organiser type" value={selected.type} />
                    </dl>

                    <div className="rounded-xl border border-border bg-tonal/50 p-4">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                        <MapPin className="size-3.5 text-muted-foreground" /> Registered Address
                      </p>
                      <p className="mt-1 text-[13px] text-muted-foreground">{selected.address}</p>
                      <p className="mt-3 text-xs font-semibold text-foreground">Business Description</p>
                      <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{selected.description}</p>
                    </div>

                    <div className="rounded-xl border border-border p-4">
                      <p className="font-display text-sm font-bold">Internal Staff Notes</p>
                      <form onSubmit={addStaffNote} className="mt-3 flex gap-2">
                        <input
                          type="text"
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder="Add an internal note visible only to PASS staff…"
                          className={fieldInputClass}
                        />
                        <button
                          type="submit"
                          className="h-9 shrink-0 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
                        >
                          Save note
                        </button>
                      </form>
                      <ul className="mt-3 flex flex-col gap-2">
                        {selected.notes.length === 0 ? (
                          <li className="text-xs text-muted-foreground">No internal notes recorded yet.</li>
                        ) : (
                          selected.notes.map((n) => (
                            <li key={n.id} className="rounded-lg border border-border bg-tonal px-3 py-2.5">
                              <p className="text-[13px] text-foreground">{n.body}</p>
                              <p className="mt-1 text-[11px] text-subtle">
                                {n.author} · {n.createdAt}
                              </p>
                            </li>
                          ))
                        )}
                      </ul>
                    </div>
                  </>
                )}

                {detailTab === 'documents' && (
                  <>
                    <div>
                      <p className="mb-2.5 font-display text-sm font-bold">Uploaded Verification Documents</p>
                      <ul className="flex flex-col gap-2">
                        {selected.documents.map((doc) => (
                          <li key={doc.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-tonal/60 px-3.5 py-2.5">
                            <div className="flex min-w-0 items-center gap-3">
                              <FileText className="size-4 shrink-0 text-muted-foreground" />
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-medium text-foreground">{doc.name}</p>
                                <p className="text-[11px] text-subtle">
                                  {doc.type} · Uploaded {doc.uploadedAt}
                                </p>
                              </div>
                            </div>
                            <StatusPill
                              tone={
                                doc.status === 'Approved'
                                  ? 'success'
                                  : doc.status === 'Pending'
                                    ? 'warning'
                                    : 'error'
                              }
                            >
                              {doc.status}
                            </StatusPill>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="mb-2.5 font-display text-sm font-bold">Verification History</p>
                      <ol className="flex flex-col gap-2.5">
                        {selected.verificationHistory.map((vh) => (
                          <li key={vh.id} className="rounded-xl border border-border p-3">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-foreground">{vh.action}</span>
                              <span className="text-subtle">{vh.date}</span>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">{vh.note}</p>
                            <p className="mt-1 text-[11px] text-subtle">By {vh.actor}</p>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </>
                )}

                {detailTab === 'events' && (
                  <div className="flex flex-col gap-3">
                    {organiserEvents.length === 0 ? (
                      <EmptyState
                        icon={CalendarDays}
                        title="No events managed yet"
                        description="Once verified, events created by or for this organiser will appear here."
                      />
                    ) : (
                      organiserEvents.map((ev) => {
                        const sold = ev.tiers.reduce((s, t) => s + t.sold, 0)
                        const cap = ev.tiers.reduce((s, t) => s + t.capacity, 0)
                        const rev = ev.tiers.reduce((s, t) => s + t.sold * t.price, 0)
                        return (
                          <div key={ev.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-tonal/50 p-3.5">
                            <div>
                              <p className="font-display text-sm font-bold">{ev.title}</p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {ev.date} · {ev.venue}
                              </p>
                              <p className="mt-1 text-xs tabular text-foreground">
                                {formatNumber(sold)} / {formatNumber(cap)} sold ·{' '}
                                {rev === 0 ? 'Free entry' : formatNaira(rev)}
                              </p>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                              <StatusPill tone={ev.status === 'Live' ? 'lime' : 'neutral'}>{ev.status}</StatusPill>
                              <button
                                type="button"
                                onClick={() => {
                                  setIntent({ eventId: ev.id })
                                  setSelectedId(null)
                                  router.push('/events')
                                }}
                                className="text-xs font-semibold text-brand-ink hover:underline"
                              >
                                Open event →
                              </button>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                )}

                {detailTab === 'finance' && (
                  <>
                    <dl className="grid gap-3 sm:grid-cols-3">
                      <DetailKv label="Gross Ticket Sales" value={formatNaira(selected.grossSales)} />
                      <DetailKv label="Net Organiser Payable" value={formatNaira(selected.netPayable)} />
                      <DetailKv label="Settled to Date" value={formatNaira(selected.settledAmount)} />
                    </dl>
                    <div>
                      <p className="mb-2 font-display text-sm font-bold">
                        Recent Orders ({organiserOrders.length})
                      </p>
                      <ul className="flex flex-col gap-2">
                        {organiserOrders.slice(0, 4).map((o) => (
                          <li key={o.reference} className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5 text-xs">
                            <div>
                              <span className="font-mono font-semibold text-foreground">{o.reference}</span>
                              <span className="ml-2 text-muted-foreground">{o.buyerName}</span>
                            </div>
                            <span className="font-display font-bold tabular">
                              {o.totalAmount === 0 ? 'Free' : formatNaira(o.totalAmount)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="mb-2 font-display text-sm font-bold">Recent Activity</p>
                      <ul className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                        {selected.recentActivity.map((act, idx) => (
                          <li key={idx} className="rounded-lg border border-border bg-tonal/40 px-3 py-2">
                            {act}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
              </DialogBody>

              <DialogFooter className="justify-between">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(selected)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
                  >
                    <Pencil className="size-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIntent({ organiserId: selected.id })
                      setSelectedId(null)
                      router.push('/orders')
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
                  >
                    <ReceiptText className="size-3.5" /> Transactions
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selected.verificationStatus !== 'Verified' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'request_docs', organiser: selected })}
                        className="inline-flex h-8 items-center rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
                      >
                        Request docs
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'reject', organiser: selected })}
                        className="inline-flex h-8 items-center rounded-lg border border-error/40 bg-error/10 px-3 text-xs font-semibold text-error hover:bg-error/20"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'verify', organiser: selected })}
                        className="inline-flex h-8 items-center rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
                      >
                        Verify organiser
                      </button>
                    </>
                  )}
                  {selected.verificationStatus === 'Verified' &&
                    (selected.accountStatus === 'Active' ? (
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'suspend', organiser: selected })}
                        className="inline-flex h-8 items-center rounded-lg border border-error/40 bg-error/10 px-3 text-xs font-semibold text-error hover:bg-error/20"
                      >
                        Suspend account
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'reactivate', organiser: selected })}
                        className="inline-flex h-8 items-center rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
                      >
                        Reactivate account
                      </button>
                    ))}
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Add / Edit Organiser Modal */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Organiser' : 'Add Organiser'}</DialogTitle>
            <DialogDescription>
              Capture verified legal, contact, and CAC registration details for PASS onboarding.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitForm} className="flex min-h-0 flex-1 flex-col">
            <DialogBody className="grid gap-4 sm:grid-cols-2">
              <FormField label="Business / organisation name" required error={formErrors.name}>
                <input
                  type="text"
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder="e.g. Garden City Live Ltd"
                  className={fieldInputClass}
                />
              </FormField>
              <FormField label="Organiser type" required>
                <select
                  value={formState.type}
                  onChange={(e) => setFormState({ ...formState, type: e.target.value as OrganiserType })}
                  className={fieldInputClass}
                >
                  {ORGANISER_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Contact person's name" required error={formErrors.contactPerson}>
                <input
                  type="text"
                  value={formState.contactPerson}
                  onChange={(e) => setFormState({ ...formState, contactPerson: e.target.value })}
                  placeholder="e.g. Boma Tamuno-George"
                  className={fieldInputClass}
                />
              </FormField>
              <FormField label="Email address" required error={formErrors.email}>
                <input
                  type="email"
                  value={formState.email}
                  onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                  placeholder="bookings@organiser.ng"
                  className={fieldInputClass}
                />
              </FormField>
              <FormField label="Phone number" required error={formErrors.phone}>
                <input
                  type="tel"
                  value={formState.phone}
                  onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                  placeholder="+234 803 000 0000"
                  className={fieldInputClass}
                />
              </FormField>
              <FormField label="Business registration (CAC / RC / BN)" required error={formErrors.registrationNumber}>
                <input
                  type="text"
                  value={formState.registrationNumber}
                  onChange={(e) => setFormState({ ...formState, registrationNumber: e.target.value })}
                  placeholder="CAC-RC-123456"
                  className={fieldInputClass}
                />
              </FormField>
              <div className="sm:col-span-2">
                <FormField label="Business address" required error={formErrors.address}>
                  <input
                    type="text"
                    value={formState.address}
                    onChange={(e) => setFormState({ ...formState, address: e.target.value })}
                    placeholder="Street, District, City, State"
                    className={fieldInputClass}
                  />
                </FormField>
              </div>
              <div className="sm:col-span-2">
                <FormField label="Description" required error={formErrors.description}>
                  <textarea
                    rows={3}
                    value={formState.description}
                    onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                    placeholder="Overview of the organiser’s events, typical attendance, and ticketing needs…"
                    className={fieldTextareaClass}
                  />
                </FormField>
              </div>
              {!editingId && (
                <div className="sm:col-span-2">
                  <FormField label="Supporting documents" hint="Attach CAC certificate, director ID, or venue permits (local file selection).">
                    <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-border bg-tonal/60 px-4 py-3 text-xs text-muted-foreground hover:border-brand/60 hover:text-foreground">
                      <span className="flex items-center gap-2">
                        <Upload className="size-4" />
                        {formState.documents.length > 0
                          ? `${formState.documents.length} file(s): ${formState.documents.join(', ')}`
                          : 'Choose PDF, PNG, or JPG verification files…'}
                      </span>
                      <input
                        type="file"
                        multiple
                        className="sr-only"
                        onChange={(e) => {
                          const names = Array.from(e.target.files ?? []).map((f) => f.name)
                          if (names.length) setFormState({ ...formState, documents: names })
                        }}
                      />
                    </label>
                  </FormField>
                </div>
              )}
            </DialogBody>
            <DialogFooter>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="inline-flex h-9 items-center rounded-lg border border-border bg-surface px-3.5 text-[13px] font-medium hover:bg-tonal"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex h-9 items-center rounded-lg bg-lime px-4 text-[13px] font-semibold text-on-lime hover:bg-lime/85"
              >
                {editingId ? 'Save changes' : 'Create organiser'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Sensitive Action Confirmation */}
      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title={
          confirmAction?.kind === 'verify'
            ? `Verify ${confirmAction.organiser.name}?`
            : confirmAction?.kind === 'reject'
              ? `Reject ${confirmAction.organiser.name}?`
              : confirmAction?.kind === 'request_docs'
                ? `Request documents from ${confirmAction.organiser.name}`
                : confirmAction?.kind === 'suspend'
                  ? `Suspend ${confirmAction.organiser.name}?`
                  : `Reactivate ${confirmAction?.organiser.name ?? ''}?`
        }
        description={
          confirmAction?.kind === 'verify'
            ? 'This marks KYC documents as approved and activates the organiser account for event submissions and settlements.'
            : confirmAction?.kind === 'reject'
              ? 'Rejecting this application prevents onboarding and logs a permanent verification outcome.'
              : confirmAction?.kind === 'request_docs'
                ? 'Moves the application to Documents Requested and notifies the organiser contact.'
                : confirmAction?.kind === 'suspend'
                  ? 'Suspending an organiser freezes new ticket publishing and holds pending settlements.'
                  : 'Restores active operational status for this organiser.'
        }
        tone={
          confirmAction?.kind === 'verify' || confirmAction?.kind === 'reactivate'
            ? 'lime'
            : confirmAction?.kind === 'request_docs'
              ? 'warning'
              : 'danger'
        }
        confirmLabel={
          confirmAction?.kind === 'verify'
            ? 'Approve & Verify'
            : confirmAction?.kind === 'reject'
              ? 'Reject Application'
              : confirmAction?.kind === 'request_docs'
                ? 'Send Request'
                : confirmAction?.kind === 'suspend'
                  ? 'Suspend Organiser'
                  : 'Reactivate'
        }
        requireReason={confirmAction?.kind !== 'verify'}
        onConfirm={handleConfirmedAction}
      />
    </div>
  )
}

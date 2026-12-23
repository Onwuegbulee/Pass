'use client'

import Image from 'next/image'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowUpDown,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Eye,
  Globe,
  MapPin,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  ScanLine,
  ShieldCheck,
  Ticket,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { usePassOps } from '@/components/providers/pass-ops-provider'
import { HatchedBar, Panel, PanelHeader, StatusPill, type StatusTone } from '@/components/dashboard/panel'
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
import type { EventTicketTier, ManagedEvent, ManagedEventStatus } from '@/lib/ops-types'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 7
const POSTER_CHOICES = [
  { label: 'Business Summit Poster', src: '/events/business-summit.png' },
  { label: 'Music Festival Poster', src: '/events/music-festival.png' },
  { label: 'Tech Conference Poster', src: '/events/tech-conference.png' },
  { label: 'Worship Gathering Poster', src: '/events/worship.png' },
]

function eventStatusTone(status: ManagedEventStatus): StatusTone {
  switch (status) {
    case 'Live':
    case 'Published':
      return 'lime'
    case 'Upcoming':
      return 'info'
    case 'Completed':
      return 'success'
    case 'Pending Approval':
    case 'Sales Paused':
    case 'Postponed':
      return 'warning'
    case 'Cancelled':
      return 'error'
    case 'Draft':
    case 'Sales Closed':
      return 'neutral'
  }
}

type DetailTab =
  | 'overview'
  | 'tickets'
  | 'orders'
  | 'attendees'
  | 'transactions'
  | 'checkins'
  | 'scanners'
  | 'readiness'
  | 'reports'
  | 'settings'

const WIZARD_STEPS = [
  'Organiser',
  'Event Info',
  'Date & Venue',
  'Media & Poster',
  'Ticket Tiers',
  'Attendee Fields',
  'Sales Limits',
  'Policies',
  'Review & Submit',
]

export function EventsModule() {
  const router = useRouter()
  const {
    events,
    setEvents,
    organisers,
    setOrganisers,
    orders,
    tickets,
    paymentTransactions,
    scanners,
    readiness,
    appendAuditLog,
    intent,
    clearIntent,
    markRequestConverted,
    settings,
  } = usePassOps()

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [organiserFilter, setOrganiserFilter] = useState('All')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sortBy, setSortBy] = useState<'title' | 'isoDate' | 'sold' | 'revenue'>('isoDate')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(0)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<DetailTab>('overview')
  const [previewEvent, setPreviewEvent] = useState<ManagedEvent | null>(null)

  const [wizardOpen, setWizardOpen] = useState(false)
  const [editingEventId, setEditingEventId] = useState<string | null>(null)
  const [step, setStep] = useState(0)
  const [sourceRequestId, setSourceRequestId] = useState<string | null>(null)
  const [wizardError, setWizardError] = useState('')

  const [wiz, setWiz] = useState({
    organiserMode: 'existing' as 'existing' | 'new',
    organiserId: organisers[0]?.id ?? '',
    newOrgName: '',
    newOrgContact: '',
    newOrgEmail: '',
    newOrgPhone: '',
    title: '',
    category: 'Business',
    description: '',
    isoDate: '2027-04-25',
    time: '10:00 – 18:00 WAT',
    venue: '',
    location: 'Port Harcourt, Rivers State',
    poster: '/events/business-summit.png',
    uploadedPosterName: '',
    tiers: [
      { id: 'nt-1', name: 'Regular', price: 15000, capacity: 500, sold: 0, salesStart: '01 Jan 2027', salesEnd: '25 Apr 2027', perOrderLimit: 6 },
    ] as EventTicketTier[],
    attendeeFields: ['Full name', 'Email address', 'Phone number'],
    customFieldInput: '',
    salesStart: '01 Jan 2027',
    salesEnd: '25 Apr 2027',
    defaultLimit: 6,
    refundPolicy: 'Full refund available up to 7 days before the event date.',
    transferPolicy: 'Attendee transfer allowed up to 24 hours before entry.',
  })

  const [confirmAction, setConfirmAction] = useState<{
    kind: 'approve_publish' | 'pause' | 'resume' | 'close' | 'postpone' | 'cancel'
    event: ManagedEvent
  } | null>(null)

  useEffect(() => {
    if (intent.eventId) {
      setSelectedId(intent.eventId)
      setDetailTab('overview')
      clearIntent()
    } else if (intent.organiserId) {
      setOrganiserFilter(intent.organiserId)
      clearIntent()
    } else if (intent.draftFromRequest) {
      const d = intent.draftFromRequest
      setEditingEventId(null)
      setSourceRequestId(d.sourceRequestId)
      setStep(0)
      setWizardError('')
      setWiz({
        organiserMode: d.organiserId ? 'existing' : 'new',
        organiserId: d.organiserId ?? organisers[0]?.id ?? '',
        newOrgName: d.organiserId ? '' : d.organiserName,
        newOrgContact: d.contactPerson,
        newOrgEmail: d.email,
        newOrgPhone: d.phone,
        title: d.title,
        category: d.category,
        description: `Converted from managed request ${d.sourceRequestRef}. ${d.ticketingNotes}`,
        isoDate: d.isoDate,
        time: '12:00 – 22:00 WAT',
        venue: d.venue,
        location: 'Rivers State, Nigeria',
        poster: '/events/music-festival.png',
        uploadedPosterName: '',
        tiers: [
          {
            id: 'nt-conv-1',
            name: 'Regular',
            price: 18000,
            capacity: Math.max(100, d.expectedAttendance),
            sold: 0,
            salesStart: '01 Jan 2027',
            salesEnd: d.isoDate,
            perOrderLimit: 6,
          },
        ],
        attendeeFields: [...settings.ticketing.defaultAttendeeFields],
        customFieldInput: '',
        salesStart: '01 Jan 2027',
        salesEnd: d.isoDate,
        defaultLimit: 6,
        refundPolicy: 'Full refund available up to 7 days before the event.',
        transferPolicy: 'Attendee transfer enabled up to 24 hours before doors.',
      })
      setWizardOpen(true)
      clearIntent()
    } else if (intent.openCreateWizard) {
      openNewWizard()
      clearIntent()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent])

  const selected = useMemo(
    () => events.find((e) => e.id === selectedId) ?? null,
    [events, selectedId],
  )

  const kpis = useMemo(() => {
    const total = events.length
    const published = events.filter((e) =>
      ['Published', 'Live', 'Upcoming', 'Sales Paused', 'Sales Closed', 'Completed'].includes(e.status),
    ).length
    const upcoming = events.filter((e) => e.status === 'Upcoming').length
    const live = events.filter((e) => e.status === 'Live').length
    const completed = events.filter((e) => e.status === 'Completed').length
    const draft = events.filter((e) => e.status === 'Draft' || e.status === 'Pending Approval').length
    const cancelledOrPostponed = events.filter(
      (e) => e.status === 'Cancelled' || e.status === 'Postponed',
    ).length

    return [
      { id: 'total', label: 'Total events', value: formatNumber(total), icon: CalendarDays },
      { id: 'published', label: 'Published', value: formatNumber(published), accent: 'success' as const, icon: Globe },
      { id: 'upcoming', label: 'Upcoming', value: formatNumber(upcoming), icon: CalendarClock },
      { id: 'live', label: 'Active (Live)', value: formatNumber(live), accent: 'lime' as const, icon: PlayCircle },
      { id: 'completed', label: 'Completed', value: formatNumber(completed), icon: CheckCircle2 },
      { id: 'draft', label: 'Draft / Review', value: formatNumber(draft), accent: 'warning' as const, icon: Pencil },
      { id: 'cancelled', label: 'Cancelled / Postponed', value: formatNumber(cancelledOrPostponed), accent: 'error' as const, icon: XCircle },
    ]
  }, [events])

  const categories = useMemo(
    () => Array.from(new Set(events.map((e) => e.category))),
    [events],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = events.filter((e) => {
      if (statusFilter !== 'All' && e.status !== statusFilter) return false
      if (categoryFilter !== 'All' && e.category !== categoryFilter) return false
      if (organiserFilter !== 'All' && e.organiserId !== organiserFilter) return false
      if (dateFrom && e.isoDate < dateFrom) return false
      if (dateTo && e.isoDate > dateTo) return false
      if (!q) return true
      return (
        e.title.toLowerCase().includes(q) ||
        e.organiserName.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      )
    })

    return [...list].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1
      if (sortBy === 'title') return a.title.localeCompare(b.title) * mul
      if (sortBy === 'isoDate') return a.isoDate.localeCompare(b.isoDate) * mul
      const soldA = a.tiers.reduce((s, t) => s + t.sold, 0)
      const soldB = b.tiers.reduce((s, t) => s + t.sold, 0)
      if (sortBy === 'sold') return (soldA - soldB) * mul
      const revA = a.tiers.reduce((s, t) => s + t.sold * t.price, 0)
      const revB = b.tiers.reduce((s, t) => s + t.sold * t.price, 0)
      return (revA - revB) * mul
    })
  }, [events, query, statusFilter, categoryFilter, organiserFilter, dateFrom, dateTo, sortBy, sortDir])

  const paged = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  function openNewWizard() {
    setEditingEventId(null)
    setSourceRequestId(null)
    setStep(0)
    setWizardError('')
    setWiz({
      organiserMode: 'existing',
      organiserId: organisers.find((o) => o.accountStatus === 'Active')?.id ?? organisers[0]?.id ?? '',
      newOrgName: '',
      newOrgContact: '',
      newOrgEmail: '',
      newOrgPhone: '',
      title: '',
      category: 'Business',
      description: '',
      isoDate: '2027-05-15',
      time: '10:00 – 18:00 WAT',
      venue: '',
      location: 'Port Harcourt, Rivers State',
      poster: '/events/business-summit.png',
      uploadedPosterName: '',
      tiers: [
        { id: 'nt-1', name: 'Regular', price: 15000, capacity: 500, sold: 0, salesStart: '01 Jan 2027', salesEnd: '15 May 2027', perOrderLimit: 6 },
      ],
      attendeeFields: [...settings.ticketing.defaultAttendeeFields],
      customFieldInput: '',
      salesStart: '01 Jan 2027',
      salesEnd: '15 May 2027',
      defaultLimit: 6,
      refundPolicy: 'Full refund available up to 7 days prior to event.',
      transferPolicy: 'Attendee transfer permitted up to 24 hours prior.',
    })
    setWizardOpen(true)
  }

  function openEditWizard(ev: ManagedEvent) {
    setEditingEventId(ev.id)
    setSourceRequestId(null)
    setStep(0)
    setWizardError('')
    setWiz({
      organiserMode: 'existing',
      organiserId: ev.organiserId,
      newOrgName: '',
      newOrgContact: '',
      newOrgEmail: '',
      newOrgPhone: '',
      title: ev.title,
      category: ev.category,
      description: ev.description,
      isoDate: ev.isoDate,
      time: ev.time,
      venue: ev.venue,
      location: ev.location,
      poster: ev.poster,
      uploadedPosterName: '',
      tiers: ev.tiers.map((t) => ({ ...t })),
      attendeeFields: [...ev.attendeeFields],
      customFieldInput: '',
      salesStart: ev.tiers[0]?.salesStart ?? '01 Jan 2027',
      salesEnd: ev.tiers[0]?.salesEnd ?? ev.isoDate,
      defaultLimit: ev.tiers[0]?.perOrderLimit ?? 6,
      refundPolicy: ev.refundPolicy,
      transferPolicy: ev.transferPolicy,
    })
    setWizardOpen(true)
  }

  function validateStep(currentStep: number): string {
    if (currentStep === 0 && wiz.organiserMode === 'new') {
      if (!wiz.newOrgName.trim() || !wiz.newOrgContact.trim() || !wiz.newOrgEmail.trim()) {
        return 'Complete the new organiser name, contact person, and email.'
      }
    }
    if (currentStep === 1) {
      if (!wiz.title.trim() || wiz.description.trim().length < 15) {
        return 'Provide an event title and description (at least 15 characters).'
      }
    }
    if (currentStep === 2) {
      if (!wiz.isoDate || !wiz.venue.trim() || !wiz.location.trim()) {
        return 'Event date, venue, and city/state location are required.'
      }
    }
    if (currentStep === 4) {
      if (wiz.tiers.length === 0 || wiz.tiers.some((t) => !t.name.trim() || t.capacity <= 0)) {
        return 'Configure at least one ticket tier with a valid name and positive capacity.'
      }
    }
    return ''
  }

  function nextStep() {
    const err = validateStep(step)
    if (err) {
      setWizardError(err)
      return
    }
    setWizardError('')
    setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))
  }

  function submitWizard() {
    for (let i = 0; i < WIZARD_STEPS.length - 1; i++) {
      const err = validateStep(i)
      if (err) {
        setStep(i)
        setWizardError(err)
        return
      }
    }

    let resolvedOrgId = wiz.organiserId
    let resolvedOrgName = organisers.find((o) => o.id === wiz.organiserId)?.name ?? 'PASS Partner'

    if (wiz.organiserMode === 'new') {
      const existingMatch = organisers.find(
        (o) =>
          o.name.toLowerCase() === wiz.newOrgName.trim().toLowerCase() ||
          o.email.toLowerCase() === wiz.newOrgEmail.trim().toLowerCase(),
      )
      if (existingMatch) {
        resolvedOrgId = existingMatch.id
        resolvedOrgName = existingMatch.name
      } else {
        resolvedOrgId = `org-${Date.now()}`
        resolvedOrgName = wiz.newOrgName.trim()
        setOrganisers((prev) => [
          {
            id: resolvedOrgId,
            name: resolvedOrgName,
            type: 'Event Promoter',
            contactPerson: wiz.newOrgContact.trim(),
            email: wiz.newOrgEmail.trim(),
            phone: wiz.newOrgPhone.trim() || '+234 800 000 0000',
            address: wiz.location,
            registrationNumber: 'PENDING-KYC',
            description: 'Created during event onboarding wizard.',
            verificationStatus: 'Pending Verification',
            accountStatus: 'Onboarding',
            dateOnboarded: '23 Dec 2026',
            onboardedThisMonth: true,
            eventsCount: 1,
            ticketsSold: 0,
            grossSales: 0,
            netPayable: 0,
            settledAmount: 0,
            documents: [],
            verificationHistory: [
              { id: `vh-${Date.now()}`, date: '23 Dec 2026', actor: 'Daniel Onwuegbule', action: 'Created via Event Wizard', note: 'Pending KYC verification.' },
            ],
            notes: [],
            recentActivity: [`Event ${wiz.title.trim()} drafted`],
          },
          ...prev,
        ])
      }
    }

    const formattedDate = new Date(`${wiz.isoDate}T00:00:00`).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })

    const syncedTiers = wiz.tiers.map((t) => ({
      ...t,
      salesStart: wiz.salesStart,
      salesEnd: wiz.salesEnd,
      perOrderLimit: wiz.defaultLimit,
    }))

    if (editingEventId) {
      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === editingEventId
            ? {
                ...ev,
                title: wiz.title.trim(),
                organiserId: resolvedOrgId,
                organiserName: resolvedOrgName,
                category: wiz.category,
                description: wiz.description.trim(),
                isoDate: wiz.isoDate,
                date: formattedDate,
                time: wiz.time,
                venue: wiz.venue.trim(),
                location: wiz.location.trim(),
                poster: wiz.poster,
                tiers: syncedTiers,
                attendeeFields: wiz.attendeeFields,
                refundPolicy: wiz.refundPolicy,
                transferPolicy: wiz.transferPolicy,
                recentActivity: ['Event configuration updated by Operations', ...ev.recentActivity],
              }
            : ev,
        ),
      )
      appendAuditLog({
        actor: 'Daniel Onwuegbule',
        role: 'Operations Manager',
        action: 'Updated event configuration',
        actionType: 'Update',
        module: 'Events',
        relatedRecord: wiz.title.trim(),
        relatedEvent: wiz.title.trim(),
        ipOrDevice: 'PASS Ops Web',
        outcome: 'Success',
        context: 'Updated tiers, schedule, or policies.',
      })
      toast.success('Event updated', { description: wiz.title.trim() })
    } else {
      const id = `evt-${Date.now().toString().slice(-5)}`
      const initialStatus: ManagedEventStatus = settings.events.requireApprovalBeforePublish
        ? 'Pending Approval'
        : 'Draft'

      const newEvent: ManagedEvent = {
        id,
        title: wiz.title.trim(),
        organiserId: resolvedOrgId,
        organiserName: resolvedOrgName,
        category: wiz.category,
        venue: wiz.venue.trim(),
        location: wiz.location.trim(),
        date: formattedDate,
        isoDate: wiz.isoDate,
        time: wiz.time,
        description: wiz.description.trim(),
        poster: wiz.poster,
        status: initialStatus,
        approvalStatus: initialStatus === 'Pending Approval' ? 'Pending Review' : 'Draft',
        publicUrl: `https://pass.ng/e/${id}`,
        tiers: syncedTiers,
        attendeeFields: wiz.attendeeFields,
        refundPolicy: wiz.refundPolicy,
        transferPolicy: wiz.transferPolicy,
        recentActivity: [
          sourceRequestId
            ? `Created from approved request (${sourceRequestId})`
            : 'Created via PASS Event Wizard; awaiting publishing approval',
        ],
      }

      setEvents((prev) => [newEvent, ...prev])
      if (sourceRequestId) {
        markRequestConverted(sourceRequestId, id)
      }
      appendAuditLog({
        actor: 'Daniel Onwuegbule',
        role: 'Operations Manager',
        action: 'Created new event (Pending Approval)',
        actionType: 'Create',
        module: 'Events',
        relatedRecord: newEvent.title,
        relatedEvent: newEvent.title,
        ipOrDevice: 'PASS Ops Web',
        outcome: 'Success',
        context: `Submitted for publishing approval before public listing.`,
      })
      toast.success('Event submitted for approval', {
        description: `${newEvent.title} cannot appear publicly until approved.`,
      })
      setSelectedId(id)
    }

    setWizardOpen(false)
  }

  function handleConfirmedEventAction(reason?: string) {
    if (!confirmAction) return
    const { kind, event } = confirmAction

    setEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== event.id) return ev
        if (kind === 'approve_publish') {
          return {
            ...ev,
            approvalStatus: 'Approved',
            status: 'Live',
            recentActivity: [`Approved and published publicly by Daniel Onwuegbule`, ...ev.recentActivity],
          }
        }
        if (kind === 'pause') {
          return {
            ...ev,
            status: 'Sales Paused',
            recentActivity: [`Ticket sales paused: ${reason ?? 'Ops hold'}`, ...ev.recentActivity],
          }
        }
        if (kind === 'resume') {
          return {
            ...ev,
            status: 'Live',
            recentActivity: [`Ticket sales resumed`, ...ev.recentActivity],
          }
        }
        if (kind === 'close') {
          return {
            ...ev,
            status: 'Sales Closed',
            recentActivity: [`Ticket sales closed`, ...ev.recentActivity],
          }
        }
        if (kind === 'postpone') {
          return {
            ...ev,
            status: 'Postponed',
            recentActivity: [`Event postponed: ${reason ?? 'New date pending'}`, ...ev.recentActivity],
          }
        }
        return {
          ...ev,
          status: 'Cancelled',
          recentActivity: [`Event cancelled: ${reason ?? 'Cancelled by Ops'}`, ...ev.recentActivity],
        }
      }),
    )

    const labels = {
      approve_publish: 'Approved & published event',
      pause: 'Paused ticket sales',
      resume: 'Resumed ticket sales',
      close: 'Closed ticket sales',
      postpone: 'Postponed event',
      cancel: 'Cancelled event',
    }

    appendAuditLog({
      actor: 'Daniel Onwuegbule',
      role: 'Operations Manager',
      action: labels[kind],
      actionType: kind === 'approve_publish' ? 'Approval' : 'Update',
      module: 'Events',
      relatedRecord: event.title,
      relatedEvent: event.title,
      ipOrDevice: 'PASS Ops Web',
      outcome: 'Success',
      context: reason ?? labels[kind],
    })
    toast.success(labels[kind], { description: event.title })
  }

  function copyPublicLink(ev: ManagedEvent) {
    if (ev.approvalStatus !== 'Approved') {
      toast.error('Unapproved events do not have a live public link', {
        description: 'Complete the approval workflow before publishing.',
      })
      return
    }
    navigator.clipboard?.writeText(ev.publicUrl)
    toast.success('Sales link copied', { description: ev.publicUrl })
  }

  function openPublicPreview(ev: ManagedEvent) {
    if (ev.approvalStatus !== 'Approved') {
      toast.warning('Public page blocked until approved', {
        description: 'Approval workflow required before this event can appear publicly.',
      })
      return
    }
    setPreviewEvent(ev)
  }

  // Event detail workspace view when an event is selected
  if (selected) {
    const totalSold = selected.tiers.reduce((s, t) => s + t.sold, 0)
    const totalCap = selected.tiers.reduce((s, t) => s + t.capacity, 0)
    const grossRev = selected.tiers.reduce((s, t) => s + t.sold * t.price, 0)
    const evOrders = orders.filter((o) => o.eventId === selected.id)
    const evTickets = tickets.filter((t) => t.eventId === selected.id)
    const evTxns = paymentTransactions.filter((t) => t.eventTitle === selected.title)
    const evScanners = scanners.filter((s) => s.assignedEventId === selected.id)
    const evReadiness = readiness.find((r) => r.eventId === selected.id)

    return (
      <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-[13px] font-medium hover:bg-tonal"
          >
            <ArrowLeft className="size-4" />
            All Events
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openEditWizard(selected)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
            >
              <Pencil className="size-3.5" /> Edit event
            </button>
            <button
              type="button"
              onClick={() => openPublicPreview(selected)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
            >
              <Eye className="size-3.5" /> Preview public page
            </button>
            <button
              type="button"
              onClick={() => copyPublicLink(selected)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal"
            >
              <Copy className="size-3.5" /> Copy sales link
            </button>
            {selected.approvalStatus !== 'Approved' && (
              <button
                type="button"
                onClick={() => setConfirmAction({ kind: 'approve_publish', event: selected })}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
              >
                <ShieldCheck className="size-3.5" /> Approve & Publish
              </button>
            )}
            {selected.status === 'Live' && (
              <button
                type="button"
                onClick={() => setConfirmAction({ kind: 'pause', event: selected })}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-warning/40 bg-warning/10 px-3 text-xs font-semibold text-warning hover:bg-warning/20"
              >
                <PauseCircle className="size-3.5" /> Pause sales
              </button>
            )}
            {selected.status === 'Sales Paused' && (
              <button
                type="button"
                onClick={() => setConfirmAction({ kind: 'resume', event: selected })}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-3.5 text-xs font-semibold text-on-lime hover:bg-lime/85"
              >
                <PlayCircle className="size-3.5" /> Resume sales
              </button>
            )}
            {selected.status !== 'Cancelled' && selected.status !== 'Completed' && (
              <DropdownMenu>
                <DropdownMenuTrigger className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold hover:bg-tonal">
                  Lifecycle <MoreHorizontal className="size-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setConfirmAction({ kind: 'close', event: selected })}>
                    Close sales
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setConfirmAction({ kind: 'postpone', event: selected })}>
                    Postpone event
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => setConfirmAction({ kind: 'cancel', event: selected })}>
                    Cancel event
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        {/* Event Identity Header */}
        <Panel className="overflow-hidden p-5">
          <div className="flex flex-col gap-5 lg:flex-row">
            <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl border border-border lg:w-72">
              <Image src={selected.poster} alt={selected.title} fill className="object-cover" />
            </div>
            <div className="flex flex-1 flex-col justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone={eventStatusTone(selected.status)} dot>
                    {selected.status}
                  </StatusPill>
                  <StatusPill tone={selected.approvalStatus === 'Approved' ? 'success' : 'warning'}>
                    Approval: {selected.approvalStatus}
                  </StatusPill>
                  <span className="rounded-md bg-tonal px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {selected.category}
                  </span>
                </div>
                <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight">
                  {selected.title}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">{selected.description}</p>
              </div>
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <DetailKv label="Organiser" value={selected.organiserName} />
                <DetailKv label="Date & Time" value={`${selected.date} · ${selected.time}`} />
                <DetailKv label="Venue" value={`${selected.venue}, ${selected.location}`} />
                <DetailKv
                  label="Sales / Capacity"
                  value={`${formatNumber(totalSold)} / ${formatNumber(totalCap)} (${grossRev === 0 ? 'Free' : formatNaira(grossRev)})`}
                />
              </dl>
            </div>
          </div>

          <div className="mt-5">
            <SectionTabs
              value={detailTab}
              onChange={setDetailTab}
              tabs={[
                { id: 'overview', label: 'Overview' },
                { id: 'tickets', label: 'Tickets', badge: evTickets.length },
                { id: 'orders', label: 'Orders', badge: evOrders.length },
                { id: 'attendees', label: 'Attendees', badge: evTickets.length },
                { id: 'transactions', label: 'Transactions', badge: evTxns.length },
                { id: 'checkins', label: 'Check-ins', badge: evTickets.filter((t) => t.checkinStatus === 'Checked in').length },
                { id: 'scanners', label: 'Scanners & Gates', badge: evScanners.length },
                { id: 'readiness', label: 'Readiness' },
                { id: 'reports', label: 'Reports' },
                { id: 'settings', label: 'Settings' },
              ]}
            />
          </div>
        </Panel>

        {detailTab === 'overview' && (
          <div className="grid gap-4 lg:grid-cols-3">
            <Panel className="p-5 lg:col-span-2">
              <h2 className="font-display text-base font-bold">Ticket Categories & Inventory</h2>
              <div className="mt-4 flex flex-col gap-4">
                {selected.tiers.map((t) => {
                  const pct = t.capacity > 0 ? Math.round((t.sold / t.capacity) * 100) : 0
                  return (
                    <div key={t.id} className="rounded-xl border border-border bg-tonal/50 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-display text-sm font-bold text-foreground">{t.name}</span>
                        <span className="tabular font-semibold">
                          {t.price === 0 ? 'Free' : formatNaira(t.price)} · {formatNumber(t.sold)} /{' '}
                          {formatNumber(t.capacity)} ({pct}%)
                        </span>
                      </div>
                      <HatchedBar value={pct} tone={pct >= 75 ? 'lime' : 'neutral'} className="mt-2.5" />
                      <p className="mt-2 text-[11px] text-subtle">
                        Sales window: {t.salesStart} – {t.salesEnd} · Max {t.perOrderLimit}/order
                      </p>
                    </div>
                  )
                })}
              </div>
            </Panel>
            <Panel className="p-5">
              <h2 className="font-display text-base font-bold">Registration & Activity</h2>
              <p className="mt-3 text-xs font-semibold text-muted-foreground">Attendee Registration Fields</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selected.attendeeFields.map((f) => (
                  <span key={f} className="rounded-md border border-border bg-tonal px-2.5 py-1 text-xs">
                    {f}
                  </span>
                ))}
              </div>
              <p className="mt-5 text-xs font-semibold text-muted-foreground">Recent Activity</p>
              <ul className="mt-2 flex flex-col gap-2 text-xs text-muted-foreground">
                {selected.recentActivity.map((act, i) => (
                  <li key={i} className="rounded-lg border border-border bg-tonal/40 px-3 py-2">
                    {act}
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        )}

        {detailTab === 'tickets' && (
          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Issued Tickets ({evTickets.length})</h2>
              <button type="button" onClick={() => router.push('/tickets')} className="text-xs font-semibold text-brand-ink hover:underline">
                Open Tickets Workspace →
              </button>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                    <th className="py-2 pr-3">Reference</th>
                    <th className="py-2 px-3">Holder</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 pl-3">Check-in</th>
                  </tr>
                </thead>
                <tbody>
                  {evTickets.map((t) => (
                    <tr key={t.reference} className="border-b border-border last:border-0">
                      <td className="py-2.5 pr-3 font-mono text-xs">{t.reference}</td>
                      <td className="py-2.5 px-3">{t.holderName}</td>
                      <td className="py-2.5 px-3 text-muted-foreground">{t.category}</td>
                      <td className="py-2.5 px-3"><StatusPill tone="neutral">{t.status}</StatusPill></td>
                      <td className="py-2.5 pl-3">{t.checkinStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {evTickets.length === 0 && <p className="py-6 text-center text-xs text-muted-foreground">No individual sample tickets linked yet.</p>}
            </div>
          </Panel>
        )}

        {(detailTab === 'orders' || detailTab === 'transactions') && (
          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">
                {detailTab === 'orders' ? `Orders (${evOrders.length})` : `Payment Transactions (${evTxns.length})`}
              </h2>
              <button type="button" onClick={() => router.push('/orders')} className="text-xs font-semibold text-brand-ink hover:underline">
                Open Orders & Transactions →
              </button>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                    <th className="py-2 pr-3">Reference</th>
                    <th className="py-2 px-3">{detailTab === 'orders' ? 'Buyer' : 'Provider Ref'}</th>
                    <th className="py-2 px-3">Method</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                    <th className="py-2 pl-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {detailTab === 'orders'
                    ? evOrders.map((o) => (
                        <tr key={o.reference} className="border-b border-border last:border-0">
                          <td className="py-2.5 pr-3 font-mono text-xs">{o.reference}</td>
                          <td className="py-2.5 px-3">{o.buyerName}</td>
                          <td className="py-2.5 px-3 text-muted-foreground">{o.paymentMethod}</td>
                          <td className="py-2.5 px-3 text-right font-display font-bold tabular">
                            {o.totalAmount === 0 ? 'Free' : formatNaira(o.totalAmount)}
                          </td>
                          <td className="py-2.5 pl-3"><StatusPill tone="neutral">{o.paymentStatus}</StatusPill></td>
                        </tr>
                      ))
                    : evTxns.map((tx) => (
                        <tr key={tx.transactionRef} className="border-b border-border last:border-0">
                          <td className="py-2.5 pr-3 font-mono text-xs">{tx.transactionRef}</td>
                          <td className="py-2.5 px-3 font-mono text-xs text-muted-foreground">{tx.providerRef}</td>
                          <td className="py-2.5 px-3">{tx.method}</td>
                          <td className="py-2.5 px-3 text-right font-display font-bold tabular">{formatNaira(tx.amount)}</td>
                          <td className="py-2.5 pl-3"><StatusPill tone="neutral">{tx.status}</StatusPill></td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          </Panel>
        )}

        {(detailTab === 'attendees' || detailTab === 'checkins') && (
          <Panel className="p-5">
            <h2 className="font-display text-base font-bold">
              {detailTab === 'attendees' ? 'Registered Attendees' : 'Gate Check-in Activity'}
            </h2>
            <ul className="mt-4 flex flex-col gap-2">
              {evTickets
                .filter((t) => (detailTab === 'checkins' ? t.checkinStatus === 'Checked in' : true))
                .map((t) => (
                  <li key={t.reference} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-tonal/50 px-4 py-3 text-xs">
                    <div>
                      <p className="font-medium text-foreground">{t.holderName}</p>
                      <p className="text-muted-foreground">{t.holderEmail} · {t.category}</p>
                    </div>
                    <div className="text-right">
                      <StatusPill tone={t.checkinStatus === 'Checked in' ? 'success' : 'neutral'}>
                        {t.checkinStatus}
                      </StatusPill>
                      {t.checkinTime && (
                        <p className="mt-1 text-[11px] text-subtle">{t.checkinTime} · {t.gateName}</p>
                      )}
                    </div>
                  </li>
                ))}
            </ul>
          </Panel>
        )}

        {detailTab === 'scanners' && (
          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Assigned Scanners & Gates ({evScanners.length})</h2>
              <button type="button" onClick={() => router.push('/scanners')} className="text-xs font-semibold text-brand-ink hover:underline">
                Manage Scanners →
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {evScanners.map((sc) => (
                <div key={sc.id} className="rounded-xl border border-border bg-tonal/50 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-foreground">{sc.id} · {sc.model}</span>
                    <StatusPill tone={sc.status === 'Online' ? 'success' : 'warning'}>{sc.status}</StatusPill>
                  </div>
                  <p className="mt-1 text-muted-foreground">{sc.gateName} · Operator: {sc.operatorName}</p>
                  <p className="mt-1 tabular text-subtle">Scans: {formatNumber(sc.scansToday)} · Battery: {sc.batteryPct}%</p>
                </div>
              ))}
              {evScanners.length === 0 && <p className="text-xs text-muted-foreground">No scanner devices assigned to this event yet.</p>}
            </div>
          </Panel>
        )}

        {detailTab === 'readiness' && (
          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Event Readiness Status</h2>
              <button type="button" onClick={() => router.push('/readiness')} className="text-xs font-semibold text-brand-ink hover:underline">
                Open Readiness Checklist →
              </button>
            </div>
            {evReadiness ? (
              <div className="mt-4 flex flex-col gap-3">
                <p className="text-xs text-muted-foreground">
                  Assigned Operations Officer: <span className="font-medium text-foreground">{evReadiness.assignedOfficer}</span> ·{' '}
                  {evReadiness.items.filter((i) => i.status === 'Completed').length} of {evReadiness.items.length} checks completed
                </p>
                {evReadiness.items.some((i) => i.criticalBlocker && i.status !== 'Completed') && (
                  <div className="rounded-xl border border-error/40 bg-error/10 px-4 py-3 text-xs text-error">
                    Critical operational blockers remain unresolved in Event Readiness.
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">Readiness checklist initializes upon approval.</p>
            )}
          </Panel>
        )}

        {detailTab === 'reports' && (
          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Event Snapshot Report</h2>
              <button type="button" onClick={() => router.push('/reports')} className="text-xs font-semibold text-brand-ink hover:underline">
                Open Reports Centre →
              </button>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-3">
              <DetailKv label="Sell-through rate" value={`${totalCap > 0 ? Math.round((totalSold / totalCap) * 100) : 0}%`} />
              <DetailKv label="Gross ticket volume" value={grossRev === 0 ? 'Free entry' : formatNaira(grossRev)} />
              <DetailKv label="Average order ticket price" value={totalSold > 0 && grossRev > 0 ? formatNaira(Math.round(grossRev / totalSold)) : '₦0'} />
            </dl>
          </Panel>
        )}

        {detailTab === 'settings' && (
          <Panel className="p-5">
            <h2 className="font-display text-base font-bold">Event Policies & Public Routing</h2>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <DetailKv label="Public URL" value={selected.approvalStatus === 'Approved' ? selected.publicUrl : 'Blocked until approved'} mono />
              <DetailKv label="Approval Status" value={selected.approvalStatus} />
              <DetailKv label="Refund Policy" value={selected.refundPolicy} />
              <DetailKv label="Transfer Policy" value={selected.transferPolicy} />
            </dl>
          </Panel>
        )}

        {/* Confirm Event Lifecycle Action */}
        <ConfirmDialog
          open={!!confirmAction}
          onOpenChange={(o) => !o && setConfirmAction(null)}
          title={
            confirmAction?.kind === 'approve_publish'
              ? `Approve & publish ${confirmAction.event.title}?`
              : confirmAction?.kind === 'pause'
                ? `Pause ticket sales for ${confirmAction.event.title}?`
                : confirmAction?.kind === 'resume'
                  ? `Resume ticket sales for ${confirmAction.event.title}?`
                  : confirmAction?.kind === 'close'
                    ? `Close sales for ${confirmAction.event.title}?`
                    : confirmAction?.kind === 'postpone'
                      ? `Postpone ${confirmAction.event.title}?`
                      : `Cancel ${confirmAction?.event.title ?? ''}?`
          }
          description={
            confirmAction?.kind === 'approve_publish'
              ? 'Approval makes the event eligible for public discovery on PASS Tickets and activates ticket sales.'
              : confirmAction?.kind === 'cancel'
                ? 'Cancelling an event stops all ticket issuance immediately and flags existing orders for refund processing.'
                : 'This status change updates live ticketing state and records an audit entry.'
          }
          tone={
            confirmAction?.kind === 'approve_publish' || confirmAction?.kind === 'resume'
              ? 'lime'
              : confirmAction?.kind === 'cancel'
                ? 'danger'
                : 'warning'
          }
          requireReason={confirmAction?.kind === 'pause' || confirmAction?.kind === 'postpone' || confirmAction?.kind === 'cancel'}
          onConfirm={handleConfirmedEventAction}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Workspace · Event Control"
        title="Events"
        description="Manage event approvals, ticket inventory, sales lifecycles, and live operational workspaces."
        actions={
          <button
            type="button"
            onClick={openNewWizard}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-lime px-3.5 text-[13px] font-semibold text-on-lime transition-colors hover:bg-lime/85"
          >
            <Plus className="size-4" />
            Create event
          </button>
        }
      />

      <KpiGrid items={kpis} columns={7} />

      <Panel>
        <PanelHeader
          icon={CalendarDays}
          title="Event Directory"
          description={`${filtered.length} matching events`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SearchField
                value={query}
                onChange={(v) => {
                  setQuery(v)
                  setPage(0)
                }}
                placeholder="Search event, venue, organiser…"
                className="w-56"
              />
              <FilterSelect
                label="Event status"
                value={statusFilter}
                onChange={(v) => {
                  setStatusFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All statuses' },
                  { value: 'Live', label: 'Live' },
                  { value: 'Upcoming', label: 'Upcoming' },
                  { value: 'Pending Approval', label: 'Pending Approval' },
                  { value: 'Draft', label: 'Draft' },
                  { value: 'Sales Paused', label: 'Sales Paused' },
                  { value: 'Completed', label: 'Completed' },
                  { value: 'Postponed', label: 'Postponed' },
                  { value: 'Cancelled', label: 'Cancelled' },
                ]}
              />
              <FilterSelect
                label="Category"
                value={categoryFilter}
                onChange={(v) => {
                  setCategoryFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All categories' },
                  ...categories.map((c) => ({ value: c, label: c })),
                ]}
              />
              <FilterSelect
                label="Organiser"
                value={organiserFilter}
                onChange={(v) => {
                  setOrganiserFilter(v)
                  setPage(0)
                }}
                options={[
                  { value: 'All', label: 'All organisers' },
                  ...organisers.map((o) => ({ value: o.id, label: o.name })),
                ]}
              />
              <input
                type="date"
                aria-label="Filter from date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-9 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
              />
              <input
                type="date"
                aria-label="Filter to date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-9 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
              />
            </div>
          }
        />

        <div className="mt-4 overflow-x-auto">
          {paged.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No events match your filters"
              description="Clear your date range or status filters to inspect all events."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setStatusFilter('All')
                    setCategoryFilter('All')
                    setOrganiserFilter('All')
                    setDateFrom('')
                    setDateTo('')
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
                    <button
                      type="button"
                      onClick={() => {
                        setSortBy('title')
                        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
                      }}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Event <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-medium">Organiser</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 font-medium">Venue</th>
                  <th className="px-3 py-2.5 font-medium">
                    <button
                      type="button"
                      onClick={() => {
                        setSortBy('isoDate')
                        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
                      }}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Date <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-medium">Ticket Types</th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => {
                        setSortBy('sold')
                        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
                      }}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Sold <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => {
                        setSortBy('revenue')
                        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
                      }}
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      Gross Revenue <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((ev) => {
                  const sold = ev.tiers.reduce((s, t) => s + t.sold, 0)
                  const cap = ev.tiers.reduce((s, t) => s + t.capacity, 0)
                  const rev = ev.tiers.reduce((s, t) => s + t.sold * t.price, 0)
                  return (
                    <tr
                      key={ev.id}
                      onClick={() => {
                        setSelectedId(ev.id)
                        setDetailTab('overview')
                      }}
                      className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-tonal"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded-md border border-border">
                            <Image src={ev.poster} alt={ev.title} fill className="object-cover" />
                          </div>
                          <div>
                            <span className="block font-medium text-foreground">{ev.title}</span>
                            <span className="text-[11px] text-subtle">
                              {ev.approvalStatus === 'Approved' ? 'Approved' : 'Unapproved · Private'}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{ev.organiserName}</td>
                      <td className="px-3 py-3 text-muted-foreground">{ev.category}</td>
                      <td className="max-w-[180px] truncate px-3 py-3 text-muted-foreground">{ev.venue}</td>
                      <td className="px-3 py-3 whitespace-nowrap tabular text-muted-foreground">{ev.date}</td>
                      <td className="px-3 py-3 text-muted-foreground">{ev.tiers.length} tiers</td>
                      <td className="px-3 py-3 text-right font-display font-bold tabular">
                        {formatNumber(sold)} <span className="text-xs font-normal text-subtle">/ {formatNumber(cap)}</span>
                      </td>
                      <td className="px-3 py-3 text-right font-display font-bold tabular">
                        {rev === 0 ? 'Free' : formatNaira(rev)}
                      </td>
                      <td className="px-3 py-3">
                        <StatusPill tone={eventStatusTone(ev.status)} dot>
                          {ev.status}
                        </StatusPill>
                      </td>
                      <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:bg-tonal hover:text-foreground">
                            <MoreHorizontal className="size-4" />
                            <span className="sr-only">Actions for {ev.title}</span>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-56">
                            <DropdownMenuItem onClick={() => setSelectedId(ev.id)}>
                              <Eye /> Open event workspace
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openEditWizard(ev)}>
                              <Pencil /> Edit event
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openPublicPreview(ev)}>
                              <Globe /> Preview public page
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => copyPublicLink(ev)}>
                              <Copy /> Copy sales link
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {ev.approvalStatus !== 'Approved' && (
                              <DropdownMenuItem onClick={() => setConfirmAction({ kind: 'approve_publish', event: ev })}>
                                <ShieldCheck /> Approve & Publish
                              </DropdownMenuItem>
                            )}
                            {ev.status === 'Live' && (
                              <DropdownMenuItem onClick={() => setConfirmAction({ kind: 'pause', event: ev })}>
                                <PauseCircle /> Pause sales
                              </DropdownMenuItem>
                            )}
                            {ev.status === 'Sales Paused' && (
                              <DropdownMenuItem onClick={() => setConfirmAction({ kind: 'resume', event: ev })}>
                                <PlayCircle /> Resume sales
                              </DropdownMenuItem>
                            )}
                            {ev.status !== 'Cancelled' && ev.status !== 'Completed' && (
                              <>
                                <DropdownMenuItem onClick={() => setConfirmAction({ kind: 'close', event: ev })}>
                                  Close sales
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setConfirmAction({ kind: 'postpone', event: ev })}>
                                  Postpone event
                                </DropdownMenuItem>
                                <DropdownMenuItem variant="destructive" onClick={() => setConfirmAction({ kind: 'cancel', event: ev })}>
                                  Cancel event
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
        <DataTablePagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
      </Panel>

      {/* 9-Step Event Creation / Edit Wizard */}
      <Dialog open={wizardOpen} onOpenChange={setWizardOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editingEventId ? 'Edit Event' : sourceRequestId ? 'Convert Request into Event' : 'Create Event'}
            </DialogTitle>
            <DialogDescription>
              Step {step + 1} of {WIZARD_STEPS.length}: {WIZARD_STEPS[step]}
            </DialogDescription>
          </DialogHeader>

          {/* Progress Stepper */}
          <div className="scrollbar-thin flex items-center gap-1.5 overflow-x-auto border-b border-border bg-tonal/40 px-5 py-2.5">
            {WIZARD_STEPS.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => idx <= step && setStep(idx)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                  idx === step
                    ? 'bg-lime text-on-lime'
                    : idx < step
                      ? 'bg-surface text-foreground ring-1 ring-border'
                      : 'text-subtle',
                )}
              >
                <span className="tabular">{idx + 1}.</span> {label}
              </button>
            ))}
          </div>

          <DialogBody className="flex flex-col gap-4">
            {wizardError && (
              <div className="rounded-lg border border-error/40 bg-error/10 px-3.5 py-2 text-xs font-medium text-error">
                {wizardError}
              </div>
            )}

            {step === 0 && (
              <div className="flex flex-col gap-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setWiz({ ...wiz, organiserMode: 'existing' })}
                    className={cn(
                      'flex-1 rounded-xl border p-3 text-left text-xs transition-colors',
                      wiz.organiserMode === 'existing' ? 'border-brand bg-lime/15' : 'border-border bg-tonal/50',
                    )}
                  >
                    <p className="font-display font-bold text-foreground">Select Existing Organiser</p>
                    <p className="mt-0.5 text-muted-foreground">Link to an existing verified or onboarding PASS organiser.</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWiz({ ...wiz, organiserMode: 'new' })}
                    className={cn(
                      'flex-1 rounded-xl border p-3 text-left text-xs transition-colors',
                      wiz.organiserMode === 'new' ? 'border-brand bg-lime/15' : 'border-border bg-tonal/50',
                    )}
                  >
                    <p className="font-display font-bold text-foreground">Create New Organiser</p>
                    <p className="mt-0.5 text-muted-foreground">Register an organiser inline without duplicates.</p>
                  </button>
                </div>

                {wiz.organiserMode === 'existing' ? (
                  <FormField label="Organiser" required>
                    <select
                      value={wiz.organiserId}
                      onChange={(e) => setWiz({ ...wiz, organiserId: e.target.value })}
                      className={fieldInputClass}
                    >
                      {organisers.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name} ({o.verificationStatus})
                        </option>
                      ))}
                    </select>
                  </FormField>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Organiser / business name" required>
                      <input
                        type="text"
                        value={wiz.newOrgName}
                        onChange={(e) => setWiz({ ...wiz, newOrgName: e.target.value })}
                        className={fieldInputClass}
                      />
                    </FormField>
                    <FormField label="Contact person" required>
                      <input
                        type="text"
                        value={wiz.newOrgContact}
                        onChange={(e) => setWiz({ ...wiz, newOrgContact: e.target.value })}
                        className={fieldInputClass}
                      />
                    </FormField>
                    <FormField label="Email" required>
                      <input
                        type="email"
                        value={wiz.newOrgEmail}
                        onChange={(e) => setWiz({ ...wiz, newOrgEmail: e.target.value })}
                        className={fieldInputClass}
                      />
                    </FormField>
                    <FormField label="Phone">
                      <input
                        type="tel"
                        value={wiz.newOrgPhone}
                        onChange={(e) => setWiz({ ...wiz, newOrgPhone: e.target.value })}
                        className={fieldInputClass}
                      />
                    </FormField>
                  </div>
                )}
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-4">
                <FormField label="Event title" required>
                  <input
                    type="text"
                    value={wiz.title}
                    onChange={(e) => setWiz({ ...wiz, title: e.target.value })}
                    placeholder="e.g. Bonny Island Beach Party"
                    className={fieldInputClass}
                  />
                </FormField>
                <FormField label="Category" required>
                  <select
                    value={wiz.category}
                    onChange={(e) => setWiz({ ...wiz, category: e.target.value })}
                    className={fieldInputClass}
                  >
                    {settings.events.categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Event description" required>
                  <textarea
                    rows={4}
                    value={wiz.description}
                    onChange={(e) => setWiz({ ...wiz, description: e.target.value })}
                    placeholder="Full public event overview, programme highlights, and entry expectations…"
                    className={fieldTextareaClass}
                  />
                </FormField>
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Event date" required>
                  <input
                    type="date"
                    value={wiz.isoDate}
                    onChange={(e) => setWiz({ ...wiz, isoDate: e.target.value })}
                    className={fieldInputClass}
                  />
                </FormField>
                <FormField label="Event time window (WAT)" required>
                  <input
                    type="text"
                    value={wiz.time}
                    onChange={(e) => setWiz({ ...wiz, time: e.target.value })}
                    className={fieldInputClass}
                  />
                </FormField>
                <FormField label="Venue name" required>
                  <input
                    type="text"
                    value={wiz.venue}
                    onChange={(e) => setWiz({ ...wiz, venue: e.target.value })}
                    placeholder="e.g. Hotel Presidential"
                    className={fieldInputClass}
                  />
                </FormField>
                <FormField label="City & State" required>
                  <input
                    type="text"
                    value={wiz.location}
                    onChange={(e) => setWiz({ ...wiz, location: e.target.value })}
                    placeholder="e.g. Port Harcourt, Rivers State"
                    className={fieldInputClass}
                  />
                </FormField>
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-col gap-4">
                <FormField label="Select event poster" hint="Choose an approved PASS brand poster or attach a local poster file.">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {POSTER_CHOICES.map((p) => (
                      <button
                        key={p.src}
                        type="button"
                        onClick={() => setWiz({ ...wiz, poster: p.src })}
                        className={cn(
                          'flex items-center gap-3 rounded-xl border p-2 text-left text-xs',
                          wiz.poster === p.src ? 'border-brand bg-lime/15' : 'border-border bg-tonal/50',
                        )}
                      >
                        <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg">
                          <Image src={p.src} alt={p.label} fill className="object-cover" />
                        </div>
                        <span className="font-medium text-foreground">{p.label}</span>
                      </button>
                    ))}
                  </div>
                </FormField>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-border bg-tonal/50 px-4 py-3 text-xs text-muted-foreground hover:border-brand/60">
                  <Upload className="size-4" />
                  {wiz.uploadedPosterName || 'Upload custom poster or supporting venue images…'}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) setWiz({ ...wiz, uploadedPosterName: `Selected: ${f.name}` })
                    }}
                  />
                </label>
              </div>
            )}

            {step === 4 && (
              <div className="flex flex-col gap-3">
                {wiz.tiers.map((tier, idx) => (
                  <div key={tier.id} className="grid items-end gap-2.5 rounded-xl border border-border bg-tonal/40 p-3 sm:grid-cols-[1fr_130px_110px_auto]">
                    <FormField label="Tier name" required>
                      <input
                        type="text"
                        value={tier.name}
                        onChange={(e) => {
                          const next = [...wiz.tiers]
                          next[idx] = { ...tier, name: e.target.value }
                          setWiz({ ...wiz, tiers: next })
                        }}
                        className={fieldInputClass}
                      />
                    </FormField>
                    <FormField label="Price (NGN)">
                      <input
                        type="number"
                        min={0}
                        value={tier.price}
                        onChange={(e) => {
                          const next = [...wiz.tiers]
                          next[idx] = { ...tier, price: Math.max(0, Number(e.target.value)) }
                          setWiz({ ...wiz, tiers: next })
                        }}
                        className={fieldInputClass}
                      />
                    </FormField>
                    <FormField label="Capacity">
                      <input
                        type="number"
                        min={1}
                        value={tier.capacity}
                        onChange={(e) => {
                          const next = [...wiz.tiers]
                          next[idx] = { ...tier, capacity: Math.max(1, Number(e.target.value)) }
                          setWiz({ ...wiz, tiers: next })
                        }}
                        className={fieldInputClass}
                      />
                    </FormField>
                    <button
                      type="button"
                      disabled={wiz.tiers.length <= 1}
                      onClick={() =>
                        setWiz({ ...wiz, tiers: wiz.tiers.filter((_, i) => i !== idx) })
                      }
                      className="flex h-9 items-center justify-center rounded-lg border border-border px-2.5 text-muted-foreground hover:text-error disabled:opacity-30"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setWiz({
                      ...wiz,
                      tiers: [
                        ...wiz.tiers,
                        { id: `nt-${Date.now()}`, name: 'VIP', price: 45000, capacity: 200, sold: 0, salesStart: wiz.salesStart, salesEnd: wiz.salesEnd, perOrderLimit: wiz.defaultLimit },
                      ],
                    })
                  }
                  className="inline-flex h-8 w-fit items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-tonal"
                >
                  <Plus className="size-3.5" /> Add ticket category
                </button>
              </div>
            )}

            {step === 5 && (
              <div className="flex flex-col gap-3">
                <p className="text-xs text-muted-foreground">
                  Fields collected per attendee at checkout / registration:
                </p>
                <div className="flex flex-wrap gap-2">
                  {wiz.attendeeFields.map((field) => (
                    <span
                      key={field}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-tonal px-3 py-1.5 text-xs font-medium"
                    >
                      {field}
                      {field !== 'Full name' && field !== 'Email address' && (
                        <button
                          type="button"
                          onClick={() =>
                            setWiz({
                              ...wiz,
                              attendeeFields: wiz.attendeeFields.filter((f) => f !== field),
                            })
                          }
                          className="text-muted-foreground hover:text-error"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={wiz.customFieldInput}
                    onChange={(e) => setWiz({ ...wiz, customFieldInput: e.target.value })}
                    placeholder="Add field e.g. Company / Dietary preference…"
                    className={fieldInputClass}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!wiz.customFieldInput.trim()) return
                      setWiz({
                        ...wiz,
                        attendeeFields: [...wiz.attendeeFields, wiz.customFieldInput.trim()],
                        customFieldInput: '',
                      })
                    }}
                    className="h-9 shrink-0 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-tonal"
                  >
                    Add field
                  </button>
                </div>
              </div>
            )}

            {step === 6 && (
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField label="Sales start date">
                  <input
                    type="text"
                    value={wiz.salesStart}
                    onChange={(e) => setWiz({ ...wiz, salesStart: e.target.value })}
                    className={fieldInputClass}
                  />
                </FormField>
                <FormField label="Sales end date">
                  <input
                    type="text"
                    value={wiz.salesEnd}
                    onChange={(e) => setWiz({ ...wiz, salesEnd: e.target.value })}
                    className={fieldInputClass}
                  />
                </FormField>
                <FormField label="Max tickets per order">
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={wiz.defaultLimit}
                    onChange={(e) => setWiz({ ...wiz, defaultLimit: Math.max(1, Number(e.target.value)) })}
                    className={fieldInputClass}
                  />
                </FormField>
              </div>
            )}

            {step === 7 && (
              <div className="grid gap-4">
                <FormField label="Refund policy">
                  <textarea
                    rows={3}
                    value={wiz.refundPolicy}
                    onChange={(e) => setWiz({ ...wiz, refundPolicy: e.target.value })}
                    className={fieldTextareaClass}
                  />
                </FormField>
                <FormField label="Ticket transfer & resale policy">
                  <textarea
                    rows={2}
                    value={wiz.transferPolicy}
                    onChange={(e) => setWiz({ ...wiz, transferPolicy: e.target.value })}
                    className={fieldTextareaClass}
                  />
                </FormField>
              </div>
            )}

            {step === 8 && (
              <div className="flex flex-col gap-3">
                <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning">
                  Events created here enter <strong>Pending Approval</strong> and cannot appear on PASS Tickets until approved by authorised PASS Operations staff.
                </div>
                <dl className="grid gap-3 sm:grid-cols-2">
                  <DetailKv label="Title" value={wiz.title || '—'} />
                  <DetailKv
                    label="Organiser"
                    value={
                      wiz.organiserMode === 'new'
                        ? wiz.newOrgName
                        : organisers.find((o) => o.id === wiz.organiserId)?.name ?? '—'
                    }
                  />
                  <DetailKv label="Schedule" value={`${wiz.isoDate} · ${wiz.time}`} />
                  <DetailKv label="Venue" value={`${wiz.venue}, ${wiz.location}`} />
                  <DetailKv
                    label="Ticket Tiers"
                    value={wiz.tiers.map((t) => `${t.name} (${t.price === 0 ? 'Free' : formatNaira(t.price)} × ${t.capacity})`).join(', ')}
                  />
                  <DetailKv label="Attendee Fields" value={wiz.attendeeFields.join(', ')} />
                </dl>
              </div>
            )}
          </DialogBody>

          <DialogFooter className="justify-between">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => {
                setWizardError('')
                setStep((s) => Math.max(0, s - 1))
              }}
              className="inline-flex h-9 items-center rounded-lg border border-border bg-surface px-3.5 text-[13px] font-medium hover:bg-tonal disabled:opacity-40"
            >
              Previous
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                className="inline-flex h-9 items-center rounded-lg border border-border bg-surface px-3.5 text-[13px] font-medium hover:bg-tonal"
              >
                Cancel
              </button>
              {step < WIZARD_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={nextStep}
                  className="inline-flex h-9 items-center rounded-lg bg-lime px-4 text-[13px] font-semibold text-on-lime hover:bg-lime/85"
                >
                  Next
                </button>
              ) : (
                <button
                  type="button"
                  onClick={submitWizard}
                  className="inline-flex h-9 items-center rounded-lg bg-lime px-4 text-[13px] font-semibold text-on-lime hover:bg-lime/85"
                >
                  {editingEventId ? 'Save Changes' : 'Submit for Approval'}
                </button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Public PASS Tickets Preview Modal */}
      <Dialog open={!!previewEvent} onOpenChange={(o) => !o && setPreviewEvent(null)}>
        <DialogContent className="max-w-xl">
          {previewEvent && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <StatusPill tone="lime">PASS Tickets Public Preview</StatusPill>
                  <span className="font-mono text-[11px] text-subtle">{previewEvent.publicUrl}</span>
                </div>
                <DialogTitle className="mt-2">{previewEvent.title}</DialogTitle>
                <DialogDescription>
                  Organised by {previewEvent.organiserName}
                </DialogDescription>
              </DialogHeader>
              <DialogBody className="flex flex-col gap-4">
                <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-border">
                  <Image src={previewEvent.poster} alt={previewEvent.title} fill className="object-cover" />
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><CalendarDays className="size-3.5" /> {previewEvent.date} · {previewEvent.time}</span>
                  <span className="flex items-center gap-1.5"><MapPin className="size-3.5" /> {previewEvent.venue}, {previewEvent.location}</span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{previewEvent.description}</p>
                <div className="flex flex-col gap-2">
                  {previewEvent.tiers.map((t) => (
                    <div key={t.id} className="flex items-center justify-between rounded-xl border border-border bg-tonal/60 px-3.5 py-2.5 text-xs">
                      <span className="font-semibold text-foreground">{t.name}</span>
                      <span className="font-display font-bold tabular">
                        {t.price === 0 ? 'Free' : formatNaira(t.price)}
                      </span>
                    </div>
                  ))}
                </div>
              </DialogBody>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirm Event Action (Directory level) */}
      <ConfirmDialog
        open={!!confirmAction}
        onOpenChange={(o) => !o && setConfirmAction(null)}
        title={
          confirmAction?.kind === 'approve_publish'
            ? `Approve & publish ${confirmAction.event.title}?`
            : confirmAction?.kind === 'pause'
              ? `Pause ticket sales for ${confirmAction.event.title}?`
              : confirmAction?.kind === 'resume'
                ? `Resume ticket sales for ${confirmAction.event.title}?`
                : confirmAction?.kind === 'close'
                  ? `Close sales for ${confirmAction.event.title}?`
                  : confirmAction?.kind === 'postpone'
                    ? `Postpone ${confirmAction.event.title}?`
                    : `Cancel ${confirmAction?.event.title ?? ''}?`
        }
        description={
          confirmAction?.kind === 'approve_publish'
            ? 'Approves the event for public listing on PASS Tickets and enables ticket sales.'
            : 'This lifecycle change takes effect across PASS Operations and PASS Tickets immediately.'
        }
        tone={confirmAction?.kind === 'approve_publish' || confirmAction?.kind === 'resume' ? 'lime' : confirmAction?.kind === 'cancel' ? 'danger' : 'warning'}
        requireReason={confirmAction?.kind === 'pause' || confirmAction?.kind === 'postpone' || confirmAction?.kind === 'cancel'}
        onConfirm={handleConfirmedEventAction}
      />
    </div>
  )
}

'use client'

import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Ticket,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import type { Organisation } from '@/lib/command-types'

const SUGGESTED_CATEGORIES = [
  'Regular',
  'VIP',
  'VVIP',
  'Early Bird',
  'Premium',
  'Student',
  'Corporate',
  'Table for 5',
  'Table for 10',
]

interface DraftTicketCategory {
  id: string
  name: string
  description: string
  priceNgn: string
  capacity: string
  minPerOrder: string
  perOrderLimit: string
  salesOpenDate: string
  salesOpenTime: string
  salesCloseDate: string
  salesCloseTime: string
}

function emptyCategory(name = ''): DraftTicketCategory {
  return {
    id: `draft-${Math.random().toString(36).slice(2, 9)}`,
    name,
    description: '',
    priceNgn: '0',
    capacity: '100',
    minPerOrder: '1',
    perOrderLimit: '6',
    salesOpenDate: '',
    salesOpenTime: '',
    salesCloseDate: '',
    salesCloseTime: '',
  }
}

function formatReadableDateTime(date: string, time: string): string {
  if (!date) return 'Not set'
  const dt = new Date(`${date}T${time || '00:00'}:00`)
  if (Number.isNaN(dt.getTime())) return 'Invalid date'
  return dt.toLocaleString('en-NG', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function buildEmbedUrl(lat: number, lng: number): string {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  if (apiKey) {
    return `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(apiKey)}&q=${lat},${lng}&zoom=16`
  }
  const delta = 0.008
  const bbox = `${lng - delta},${lat - delta},${lng + delta},${lat + delta}`
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat},${lng}`
}

export function CreateEventModal({
  organisation,
  performedByStaff,
  onClose,
  onCreated,
}: {
  organisation: Organisation
  performedByStaff?: string
  onClose: () => void
  onCreated: (eventId: string) => void
}) {
  const today = new Date().toISOString().slice(0, 10)

  // 1. Basic Event Information
  const [name, setName] = useState('')
  const [category, setCategory] = useState('Business')
  const [eventType, setEventType] = useState<'Physical' | 'Virtual' | 'Hybrid'>('Physical')
  const [description, setDescription] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')

  // 2. Event Dates & Times (explicitly separated from Ticket Sales Period)
  const [eventStartDate, setEventStartDate] = useState('')
  const [eventStartTime, setEventStartTime] = useState('09:00')
  const [eventEndDate, setEventEndDate] = useState('')
  const [eventEndTime, setEventEndTime] = useState('17:00')

  const [salesOpenDate, setSalesOpenDate] = useState(today)
  const [salesOpenTime, setSalesOpenTime] = useState('00:00')
  const [salesCloseDate, setSalesCloseDate] = useState('')
  const [salesCloseTime, setSalesCloseTime] = useState('23:59')

  // 3. Venue Information & Google Maps Location
  const [venue, setVenue] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('Port Harcourt')
  const [state, setState] = useState('Rivers State')
  const [country, setCountry] = useState('Nigeria')
  const [googleMapsUrl, setGoogleMapsUrl] = useState('')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [locationConfirmed, setLocationConfirmed] = useState(false)
  const [resolvingMap, setResolvingMap] = useState(false)
  const [mapError, setMapError] = useState('')

  // 4. Planning & Feasibility (strictly two fields)
  const [expectedAttendance, setExpectedAttendance] = useState('500')
  const [estimatedCapacity, setEstimatedCapacity] = useState('500')

  // 5. Designated Event Contact (no separate login)
  const [contactName, setContactName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactResponsibility, setContactResponsibility] = useState('Event Day Coordination')

  // 6. Dynamic Ticket Categories
  const [categories, setCategories] = useState<DraftTicketCategory[]>([])
  const [editingCat, setEditingCat] = useState<DraftTicketCategory | null>(null)
  const [allowCapacityOverflow, setAllowCapacityOverflow] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  const parsedLat = latitude !== '' ? Number(latitude) : null
  const parsedLng = longitude !== '' ? Number(longitude) : null
  const hasValidCoords =
    parsedLat !== null &&
    parsedLng !== null &&
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180

  const attendanceNum = Number(expectedAttendance) || 0
  const capacityNum = Number(estimatedCapacity) || 0
  const attendanceExceedsCapacity = capacityNum > 0 && attendanceNum > capacityNum
  const totalTicketInventory = useMemo(
    () => categories.reduce((sum, c) => sum + (Number(c.capacity) || 0), 0),
    [categories],
  )
  const inventoryExceedsCapacity = capacityNum > 0 && totalTicketInventory > capacityNum

  const dateValidationError = useMemo(() => {
    if (eventStartDate && eventEndDate) {
      const start = new Date(`${eventStartDate}T${eventStartTime || '00:00'}:00`)
      const end = new Date(`${eventEndDate}T${eventEndTime || '23:59'}:00`)
      if (end.getTime() <= start.getTime()) {
        return 'Event End date & time must be after the Event Start date & time.'
      }
    }
    if (salesOpenDate && salesCloseDate) {
      const open = new Date(`${salesOpenDate}T${salesOpenTime || '00:00'}:00`)
      const close = new Date(`${salesCloseDate}T${salesCloseTime || '23:59'}:00`)
      if (close.getTime() <= open.getTime()) {
        return 'Ticket Sales Closing date & time must be after the Ticket Sales Opening date & time.'
      }
    }
    return ''
  }, [eventStartDate, eventStartTime, eventEndDate, eventEndTime, salesOpenDate, salesOpenTime, salesCloseDate, salesCloseTime])

  async function handleResolveMap() {
    if (!googleMapsUrl.trim()) {
      setMapError('Paste a Google Maps share link or coordinates first.')
      return
    }
    setResolvingMap(true)
    setMapError('')
    setLocationConfirmed(false)
    try {
      const res = await fetch('/api/maps/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: googleMapsUrl.trim() }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.ok) {
        setMapError(json.error || 'Could not extract coordinates from that link.')
        return
      }
      setLatitude(String(json.latitude))
      setLongitude(String(json.longitude))
      toast.success('Venue coordinates extracted from Google Maps link.')
    } catch {
      setMapError('Network error while resolving Google Maps link.')
    } finally {
      setResolvingMap(false)
    }
  }

  function saveCategoryDraft() {
    if (!editingCat) return
    const trimmedName = editingCat.name.trim()
    const price = Number(editingCat.priceNgn)
    const qty = Number(editingCat.capacity)
    const minQty = Number(editingCat.minPerOrder)
    const maxQty = Number(editingCat.perOrderLimit)

    if (!trimmedName) return toast.error('Category name is required.')
    if (!Number.isFinite(price) || price < 0) return toast.error('Price cannot be negative (use 0 for free tickets).')
    if (!Number.isFinite(qty) || qty < 1) return toast.error('Available quantity must be at least 1.')
    if (!Number.isFinite(minQty) || minQty < 1 || !Number.isFinite(maxQty) || maxQty < minQty) {
      return toast.error('Maximum purchase quantity must be greater than or equal to minimum quantity.')
    }

    setCategories((prev) => {
      const exists = prev.some((c) => c.id === editingCat.id)
      if (exists) return prev.map((c) => (c.id === editingCat.id ? { ...editingCat, name: trimmedName } : c))
      return [...prev, { ...editingCat, name: trimmedName }]
    })
    setEditingCat(null)
  }

  function moveCategory(index: number, direction: -1 | 1) {
    setCategories((prev) => {
      const target = index + direction
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      const temp = next[index]
      next[index] = next[target]
      next[target] = temp
      return next
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')

    if (!name.trim()) return setFormError('Event name is required.')
    if (!venue.trim()) return setFormError('Venue name is required.')
    if (!eventStartDate || !eventEndDate) {
      return setFormError('Please set both Event Start Date and Event End Date.')
    }
    if (!salesCloseDate) {
      return setFormError('Please set a Ticket Sales Closing Date.')
    }
    if (dateValidationError) {
      return setFormError(dateValidationError)
    }
    if (inventoryExceedsCapacity && !allowCapacityOverflow) {
      return setFormError(
        `Total ticket inventory (${totalTicketInventory.toLocaleString()}) exceeds estimated venue capacity (${capacityNum.toLocaleString()}). Confirm the checkbox under Ticketing to continue.`,
      )
    }

    setSubmitting(true)
    try {
      const ticketTiers = categories.map((c) => ({
        name: c.name.trim(),
        description: c.description.trim(),
        priceNgn: Math.max(0, Number(c.priceNgn) || 0),
        capacity: Math.max(1, Math.floor(Number(c.capacity) || 1)),
        minPerOrder: Math.max(1, Math.floor(Number(c.minPerOrder) || 1)),
        perOrderLimit: Math.max(1, Math.floor(Number(c.perOrderLimit) || 6)),
        salesOpenAt: c.salesOpenDate
          ? new Date(`${c.salesOpenDate}T${c.salesOpenTime || '00:00'}:00`).toISOString()
          : undefined,
        salesCloseAt: c.salesCloseDate
          ? new Date(`${c.salesCloseDate}T${c.salesCloseTime || '23:59'}:00`).toISOString()
          : undefined,
      }))

      const res = await fetch(`/api/org/${encodeURIComponent(organisation.id)}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          category,
          eventType,
          description: description.trim(),
          websiteUrl: websiteUrl.trim(),
          eventStartDate,
          eventStartTime,
          eventEndDate,
          eventEndTime,
          salesOpenDate,
          salesOpenTime,
          salesCloseDate,
          salesCloseTime,
          venue: venue.trim(),
          address: address.trim(),
          city: city.trim(),
          state: state.trim(),
          country: country.trim(),
          googleMapsUrl: googleMapsUrl.trim(),
          latitude: hasValidCoords ? parsedLat : null,
          longitude: hasValidCoords ? parsedLng : null,
          expectedAttendance: attendanceNum,
          capacity: capacityNum || 500,
          contactName: contactName.trim(),
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim(),
          contactResponsibility: contactResponsibility.trim(),
          ticketTiers,
          performedByStaff: performedByStaff?.trim() || undefined,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setFormError(json.error || 'Could not create event.')
        return
      }
      toast.success(`Event "${json.event.name}" created with ${json.ticketTypes?.length ?? 0} ticket category/categories.`)
      onCreated(json.event.id)
    } catch {
      setFormError('Network error while creating event.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/45 p-3 backdrop-blur-xs sm:p-5">
      <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-border bg-surface shadow-2xl">
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-border bg-surface/95 px-6 py-4 backdrop-blur-sm">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-ink">
              {organisation.name} ({organisation.orgCode})
            </p>
            <h2 className="mt-0.5 font-display text-xl font-extrabold text-foreground">
              Create Event
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-tonal"
            aria-label="Close create event modal"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-7 px-6 py-6 text-xs">
          {/* 1. Basic Event Information */}
          <section className="flex flex-col gap-3">
            <div>
              <h3 className="font-display text-sm font-extrabold text-foreground">
                1. Basic Event Information
              </h3>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Core identity displayed on the public event page and internal workspace.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold">Event Name *</label>
                <input required placeholder="e.g. Africa Energy Summit 2027" value={name} onChange={(e) => setName(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Event Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface">
                  {['Business', 'Music', 'Technology', 'Faith', 'Sports', 'Arts & Culture', 'Education', 'Community'].map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Event Type</label>
                <select value={eventType} onChange={(e) => setEventType(e.target.value as 'Physical' | 'Virtual' | 'Hybrid')} className="h-9 w-full rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface">
                  <option value="Physical">Physical</option>
                  <option value="Virtual">Virtual</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold">Event Description</label>
                <textarea rows={3} placeholder="Describe what attendees should expect, keynote highlights, dress code, or schedule." value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-border bg-tonal p-3 outline-none focus:border-brand focus:bg-surface" />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold">Event Website / Public Link (optional)</label>
                <input placeholder="https://example.com" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface" />
              </div>
            </div>
          </section>

          {/* 2. Event Dates & Times */}
          <section className="flex flex-col gap-4 border-t border-border pt-6">
            <div className="flex items-start gap-2.5">
              <CalendarDays className="mt-0.5 size-4 shrink-0 text-brand-ink" />
              <div>
                <h3 className="font-display text-sm font-extrabold text-foreground">
                  2. Event Dates &amp; Times
                </h3>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Keep the event schedule separate from when attendees are allowed to purchase tickets. Timezone: <strong>{organisation.settings.timezone || 'Africa/Lagos'}</strong>.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-tonal/30 p-3.5">
                <p className="font-display text-xs font-bold text-foreground">A. Event Start</p>
                <p className="mb-2.5 text-[11px] text-muted-foreground">When the event officially begins.</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-subtle">Start Date *</label>
                    <input required type="date" value={eventStartDate} onChange={(e) => {
                      setEventStartDate(e.target.value)
                      if (!eventEndDate) setEventEndDate(e.target.value)
                      if (!salesCloseDate) setSalesCloseDate(e.target.value)
                    }} className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-subtle">Start Time *</label>
                    <input required type="time" value={eventStartTime} onChange={(e) => setEventStartTime(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 outline-none focus:border-brand" />
                  </div>
                </div>
                <p className="mt-2 text-[10.5px] font-medium text-brand-ink">
                  {formatReadableDateTime(eventStartDate, eventStartTime)}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-tonal/30 p-3.5">
                <p className="font-display text-xs font-bold text-foreground">B. Event End</p>
                <p className="mb-2.5 text-[11px] text-muted-foreground">When the event is scheduled to finish.</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-subtle">End Date *</label>
                    <input required type="date" value={eventEndDate} onChange={(e) => setEventEndDate(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-subtle">End Time *</label>
                    <input required type="time" value={eventEndTime} onChange={(e) => setEventEndTime(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-surface px-2.5 outline-none focus:border-brand" />
                  </div>
                </div>
                <p className="mt-2 text-[10.5px] font-medium text-brand-ink">
                  {formatReadableDateTime(eventEndDate, eventEndTime)}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-brand/35 bg-lime/10 p-4">
              <p className="font-display text-xs font-bold text-foreground">C. Ticket Sales Period</p>
              <p className="mb-3 text-[11px] text-muted-foreground">
                Controls when online ticket purchasing is allowed. Sales can open before the event date and close before the event starts.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="mb-1 text-[11px] font-semibold text-foreground">Ticket Sales Opening</p>
                  <p className="mb-2 text-[10.5px] text-muted-foreground">When attendees can begin purchasing tickets.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input required type="date" value={salesOpenDate} onChange={(e) => setSalesOpenDate(e.target.value)} className="h-9 rounded-lg border border-border bg-surface px-2.5 outline-none focus:border-brand" />
                    <input required type="time" value={salesOpenTime} onChange={(e) => setSalesOpenTime(e.target.value)} className="h-9 rounded-lg border border-border bg-surface px-2.5 outline-none focus:border-brand" />
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-[11px] font-semibold text-foreground">Ticket Sales Closing</p>
                  <p className="mb-2 text-[10.5px] text-muted-foreground">The deadline after which ticket purchases will no longer be accepted.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input required type="date" value={salesCloseDate} onChange={(e) => setSalesCloseDate(e.target.value)} className="h-9 rounded-lg border border-border bg-surface px-2.5 outline-none focus:border-brand" />
                    <input required type="time" value={salesCloseTime} onChange={(e) => setSalesCloseTime(e.target.value)} className="h-9 rounded-lg border border-border bg-surface px-2.5 outline-none focus:border-brand" />
                  </div>
                </div>
              </div>
              {dateValidationError && (
                <p className="mt-3 flex items-center gap-1.5 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-[11px] font-semibold text-error">
                  <AlertTriangle className="size-3.5 shrink-0" /> {dateValidationError}
                </p>
              )}
            </div>
          </section>

          {/* 3. Venue Information & Google Maps Location */}
          <section className="flex flex-col gap-4 border-t border-border pt-6">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-brand-ink" />
              <div>
                <h3 className="font-display text-sm font-extrabold text-foreground">
                  3. Venue Information
                </h3>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Specify the venue address and link its exact geographic location via Google Maps.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input required placeholder="Venue Name *" value={venue} onChange={(e) => setVenue(e.target.value)} className="h-9 rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface" />
              <input placeholder="Full Venue Address" value={address} onChange={(e) => setAddress(e.target.value)} className="h-9 rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface" />
              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} className="h-9 rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface" />
                <input placeholder="State" value={state} onChange={(e) => setState(e.target.value)} className="h-9 rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface" />
                <input placeholder="Country" value={country} onChange={(e) => setCountry(e.target.value)} className="h-9 rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface" />
              </div>
            </div>

            <div className="rounded-xl border border-border bg-tonal/30 p-4">
              <p className="font-display text-xs font-bold text-foreground">Google Maps Location</p>
              <p className="mb-3 text-[11px] text-muted-foreground">
                Paste a Google Maps share link (including shortened `maps.app.goo.gl` links) or enter latitude &amp; longitude coordinates directly.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  placeholder="Google Maps Link (e.g. https://maps.app.goo.gl/... or 4.8156, 7.0498)"
                  value={googleMapsUrl}
                  onChange={(e) => {
                    setGoogleMapsUrl(e.target.value)
                    setMapError('')
                    setLocationConfirmed(false)
                  }}
                  className="h-9 flex-1 rounded-lg border border-border bg-surface px-3 outline-none focus:border-brand"
                />
                <button
                  type="button"
                  onClick={handleResolveMap}
                  disabled={resolvingMap}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 font-semibold hover:bg-elevated disabled:opacity-50"
                >
                  {resolvingMap ? <Loader2 className="size-3.5 animate-spin" /> : <MapPin className="size-3.5" />}
                  Resolve Link
                </button>
              </div>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Latitude (e.g. 4.8156)"
                  value={latitude}
                  onChange={(e) => {
                    setLatitude(e.target.value)
                    setLocationConfirmed(false)
                  }}
                  className="h-8 rounded-lg border border-border bg-surface px-3 font-mono text-[11px] outline-none focus:border-brand"
                />
                <input
                  type="text"
                  placeholder="Longitude (e.g. 7.0498)"
                  value={longitude}
                  onChange={(e) => {
                    setLongitude(e.target.value)
                    setLocationConfirmed(false)
                  }}
                  className="h-8 rounded-lg border border-border bg-surface px-3 font-mono text-[11px] outline-none focus:border-brand"
                />
              </div>

              {mapError && (
                <p className="mt-2 text-[11px] font-medium text-error">{mapError}</p>
              )}

              {hasValidCoords && parsedLat !== null && parsedLng !== null && (
                <div className="mt-3 flex flex-col gap-2">
                  <div className="overflow-hidden rounded-xl border border-border bg-surface">
                    <iframe
                      title="Venue map preview"
                      src={buildEmbedUrl(parsedLat, parsedLng)}
                      className="h-44 w-full border-0"
                      loading="lazy"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono text-muted-foreground">
                      Pin: {parsedLat.toFixed(5)}, {parsedLng.toFixed(5)}
                    </span>
                    <div className="flex items-center gap-2">
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${parsedLat},${parsedLng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-brand-ink hover:underline"
                      >
                        Verify on Google Maps <ExternalLink className="size-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setLocationConfirmed(true)}
                        className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 font-semibold ${
                          locationConfirmed
                            ? 'bg-success/15 text-success'
                            : 'bg-lime text-on-lime'
                        }`}
                      >
                        <CheckCircle2 className="size-3" />
                        {locationConfirmed ? 'Location Confirmed' : 'Confirm Location'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 4. Planning and Feasibility (Strictly 2 fields) */}
          <section className="flex flex-col gap-3 border-t border-border pt-6">
            <div>
              <h3 className="font-display text-sm font-extrabold text-foreground">
                4. Planning &amp; Feasibility
              </h3>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Compare anticipated crowd size against the safe maximum capacity of the venue.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-tonal/30 p-3.5">
                <label className="block font-semibold text-foreground">Expected Attendance</label>
                <p className="mb-2 text-[11px] text-muted-foreground">
                  The number of people the organisers anticipate attending.
                </p>
                <input type="number" min="0" value={expectedAttendance} onChange={(e) => setExpectedAttendance(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-surface px-3 tabular outline-none focus:border-brand" />
              </div>
              <div className="rounded-xl border border-border bg-tonal/30 p-3.5">
                <label className="block font-semibold text-foreground">Estimated Venue Capacity</label>
                <p className="mb-2 text-[11px] text-muted-foreground">
                  The estimated maximum number of people the venue can safely accommodate.
                </p>
                <input type="number" min="1" value={estimatedCapacity} onChange={(e) => setEstimatedCapacity(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-surface px-3 tabular outline-none focus:border-brand" />
              </div>
            </div>
            {attendanceExceedsCapacity && (
              <p className="flex items-center gap-1.5 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[11px] font-medium text-warning">
                <AlertTriangle className="size-3.5 shrink-0" />
                Warning: Expected attendance ({attendanceNum.toLocaleString()}) exceeds estimated venue capacity ({capacityNum.toLocaleString()}).
              </p>
            )}
          </section>

          {/* 5. Designated Event Contact */}
          <section className="flex flex-col gap-3 border-t border-border pt-6">
            <div>
              <h3 className="font-display text-sm font-extrabold text-foreground">
                5. Designated Event Contact
              </h3>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Event-day contact information only — does not create a separate PASS login account.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-tonal/40 px-3 py-2 text-[11px] text-muted-foreground">
              Organisation reference: <strong className="text-foreground">{organisation.contactName}</strong> · {organisation.email} · {organisation.phone}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input placeholder="Contact Person's Name" value={contactName} onChange={(e) => setContactName(e.target.value)} className="h-9 rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface" />
              <input type="email" placeholder="Email Address" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="h-9 rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface" />
              <input placeholder="Phone Number" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="h-9 rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface" />
              <input placeholder="Operational Responsibility" value={contactResponsibility} onChange={(e) => setContactResponsibility(e.target.value)} className="h-9 rounded-lg border border-border bg-tonal px-3 outline-none focus:border-brand focus:bg-surface" />
            </div>
          </section>

          {/* 6. Dynamic Initial Ticketing Configuration */}
          <section className="flex flex-col gap-4 border-t border-border pt-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <Ticket className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                <div>
                  <h3 className="font-display text-sm font-extrabold text-foreground">
                    6. Initial Ticketing Configuration
                  </h3>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Add custom ticket categories or pick a suggested label. Use <strong>₦0</strong> for free tickets.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingCat(emptyCategory())}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-lime px-3 text-xs font-semibold text-on-lime hover:bg-lime/85"
              >
                <Plus className="size-3.5" /> Add Ticket Category
              </button>
            </div>

            {/* Optional Suggestion Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10.5px] font-medium text-subtle">Quick suggestions:</span>
              {SUGGESTED_CATEGORIES.map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setEditingCat(emptyCategory(label))}
                  className="rounded-full border border-border bg-tonal px-2.5 py-0.5 text-[11px] font-medium text-foreground hover:border-brand hover:bg-lime/20"
                >
                  + {label}
                </button>
              ))}
            </div>

            {/* Category Editor */}
            {editingCat && (
              <div className="rounded-xl border border-brand/40 bg-lime/10 p-4">
                <p className="mb-3 font-display text-xs font-bold text-foreground">
                  {categories.some((c) => c.id === editingCat.id) ? 'Edit Ticket Category' : 'New Ticket Category'}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input placeholder="Category Name *" value={editingCat.name} onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })} className="h-9 rounded-lg border border-border bg-surface px-3 outline-none focus:border-brand" />
                  <input placeholder="Ticket Description (optional)" value={editingCat.description} onChange={(e) => setEditingCat({ ...editingCat, description: e.target.value })} className="h-9 rounded-lg border border-border bg-surface px-3 outline-none focus:border-brand" />
                  <div>
                    <label className="mb-1 block text-[10.5px] text-subtle">Ticket Price (₦, 0 = Free)</label>
                    <input type="number" min="0" value={editingCat.priceNgn} onChange={(e) => setEditingCat({ ...editingCat, priceNgn: e.target.value })} className="h-9 w-full rounded-lg border border-border bg-surface px-3 tabular outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] text-subtle">Available Quantity / Inventory</label>
                    <input type="number" min="1" value={editingCat.capacity} onChange={(e) => setEditingCat({ ...editingCat, capacity: e.target.value })} className="h-9 w-full rounded-lg border border-border bg-surface px-3 tabular outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] text-subtle">Min Qty per Order</label>
                    <input type="number" min="1" value={editingCat.minPerOrder} onChange={(e) => setEditingCat({ ...editingCat, minPerOrder: e.target.value })} className="h-9 w-full rounded-lg border border-border bg-surface px-3 tabular outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] text-subtle">Max Qty per Order</label>
                    <input type="number" min="1" value={editingCat.perOrderLimit} onChange={(e) => setEditingCat({ ...editingCat, perOrderLimit: e.target.value })} className="h-9 w-full rounded-lg border border-border bg-surface px-3 tabular outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] text-subtle">Sales Open Override (optional)</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input type="date" value={editingCat.salesOpenDate} onChange={(e) => setEditingCat({ ...editingCat, salesOpenDate: e.target.value })} className="h-8 rounded-lg border border-border bg-surface px-2 text-[11px]" />
                      <input type="time" value={editingCat.salesOpenTime} onChange={(e) => setEditingCat({ ...editingCat, salesOpenTime: e.target.value })} className="h-8 rounded-lg border border-border bg-surface px-2 text-[11px]" />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] text-subtle">Sales Close Override (optional)</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input type="date" value={editingCat.salesCloseDate} onChange={(e) => setEditingCat({ ...editingCat, salesCloseDate: e.target.value })} className="h-8 rounded-lg border border-border bg-surface px-2 text-[11px]" />
                      <input type="time" value={editingCat.salesCloseTime} onChange={(e) => setEditingCat({ ...editingCat, salesCloseTime: e.target.value })} className="h-8 rounded-lg border border-border bg-surface px-2 text-[11px]" />
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" onClick={() => setEditingCat(null)} className="h-8 rounded-lg border border-border bg-surface px-3 font-semibold hover:bg-tonal">
                    Cancel
                  </button>
                  <button type="button" onClick={saveCategoryDraft} className="h-8 rounded-lg bg-lime px-3 font-semibold text-on-lime">
                    Save Category
                  </button>
                </div>
              </div>
            )}

            {/* Configured Categories Summary */}
            {categories.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border py-6 text-center text-muted-foreground">
                No ticket categories added yet. Click <strong>Add Ticket Category</strong> or choose a suggestion chip above.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {categories.map((cat, idx) => (
                  <div
                    key={cat.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-tonal/30 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">{cat.name}</p>
                      <p className="text-[11px] text-muted-foreground tabular">
                        {Number(cat.priceNgn) === 0 ? 'Free' : `₦${Number(cat.priceNgn).toLocaleString('en-NG')}`} · {Number(cat.capacity).toLocaleString()} tickets · Order {cat.minPerOrder}–{cat.perOrderLimit}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => moveCategory(idx, -1)} disabled={idx === 0} className="rounded p-1 hover:bg-surface disabled:opacity-30" title="Move up"><ArrowUp className="size-3.5" /></button>
                      <button type="button" onClick={() => moveCategory(idx, 1)} disabled={idx === categories.length - 1} className="rounded p-1 hover:bg-surface disabled:opacity-30" title="Move down"><ArrowDown className="size-3.5" /></button>
                      <button type="button" onClick={() => setEditingCat(cat)} className="rounded p-1 hover:bg-surface" title="Edit category"><Pencil className="size-3.5" /></button>
                      <button type="button" onClick={() => setCategories((prev) => prev.filter((c) => c.id !== cat.id))} className="rounded p-1 text-error hover:bg-error/10" title="Remove category"><Trash2 className="size-3.5" /></button>
                    </div>
                  </div>
                ))}
                <p className="text-right text-[11px] text-muted-foreground tabular">
                  Total configured inventory: <strong className="text-foreground">{totalTicketInventory.toLocaleString()}</strong> / {capacityNum.toLocaleString()} venue capacity
                </p>
              </div>
            )}

            {inventoryExceedsCapacity && (
              <label className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-[11px] font-medium text-warning">
                <input
                  type="checkbox"
                  checked={allowCapacityOverflow}
                  onChange={(e) => setAllowCapacityOverflow(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Total ticket inventory ({totalTicketInventory.toLocaleString()}) exceeds estimated venue capacity ({capacityNum.toLocaleString()}). I confirm this is intentional.
                </span>
              </label>
            )}
          </section>

          {formError && (
            <p className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-xs font-medium text-error">
              {formError}
            </p>
          )}

          <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-surface pt-4">
            <button type="button" onClick={onClose} className="h-9 rounded-lg border border-border px-4 font-semibold hover:bg-tonal">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(dateValidationError)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-5 font-semibold text-on-lime hover:bg-lime/85 disabled:opacity-50"
            >
              {submitting && <Loader2 className="size-3.5 animate-spin" />}
              Create Event
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

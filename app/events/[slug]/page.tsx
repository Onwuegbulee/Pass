'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import {
  CalendarDays,
  Check,
  ExternalLink,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { PassLogo } from '@/components/layout/pass-logo'
import { StatusPill } from '@/components/dashboard/panel'

interface PublicTier {
  id: string
  name: string
  priceNgn: number
  capacity: number
  available: number
  perOrderLimit: number
  salesOpenAt: string
  salesCloseAt: string
  soldOut: boolean
}

interface PublicEventPayload {
  slug: string
  publicUrl: string
  name: string
  description: string
  category: string
  poster: string
  eventType: string
  websiteUrl: string | null
  venue: string
  address: string
  city: string
  state: string
  country: string
  mapsUrl: string
  startAt: string
  endAt: string
  salesOpenAt: string
  salesCloseAt: string
  timezone: string
  publicationStatus: string
  serviceFeePct: number
  ticketCategories: PublicTier[]
}

function formatNgn(amount: number) {
  return amount === 0 ? 'Free' : `₦${amount.toLocaleString('en-NG')}`
}

export default function PublicEventPage() {
  const params = useParams<{ slug: string }>()
  const searchParams = useSearchParams()
  const router = useRouter()
  const slug = params?.slug ?? ''
  const isPreview = searchParams.get('preview') === '1'

  const [event, setEvent] = useState<PublicEventPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [step, setStep] = useState<'select' | 'details'>('select')
  const [selectedTierId, setSelectedTierId] = useState<string>('')
  const [quantity, setQuantity] = useState<number>(1)
  const [primaryName, setPrimaryName] = useState('')
  const [primaryEmail, setPrimaryEmail] = useState('')
  const [primaryPhone, setPrimaryPhone] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [companyEmail, setCompanyEmail] = useState('')
  const [companyPhone, setCompanyPhone] = useState('')
  const [companyAddress, setCompanyAddress] = useState('')
  const [attendees, setAttendees] = useState<Array<{ fullName: string; email: string; phone: string }>>([])
  const [submitting, setSubmitting] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')

  const loadEvent = useCallback(async () => {
    if (!slug) return
    try {
      const url = `/api/public/events/${encodeURIComponent(slug)}${isPreview ? '?preview=1' : ''}`
      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        setError(json.error || 'This event is not currently published.')
        setLoading(false)
        return
      }
      const json = (await res.json()) as PublicEventPayload
      setEvent(json)
      const firstOpen = json.ticketCategories.find((t) => !t.soldOut)
      if (firstOpen) setSelectedTierId((prev) => prev || firstOpen.id)
      setError('')
    } catch {
      setError('Unable to load event details right now.')
    } finally {
      setLoading(false)
    }
  }, [slug, isPreview])

  useEffect(() => {
    loadEvent()
  }, [loadEvent])

  const selectedTier = useMemo(
    () => event?.ticketCategories.find((t) => t.id === selectedTierId) ?? null,
    [event, selectedTierId],
  )

  const salesOpen = event?.publicationStatus === 'SALES_OPEN'
  const maxQty = selectedTier ? Math.min(50, selectedTier.available) : 1
  const subtotal = selectedTier ? selectedTier.priceNgn * quantity : 0
  const isFree = selectedTier?.priceNgn === 0
  const serviceFee = selectedTier && !isFree ? Math.round(subtotal * ((event?.serviceFeePct ?? 5) / 100)) : 0
  const gatewayFee = selectedTier && !isFree ? Math.round(subtotal * 0.015) : 0
  const total = subtotal + serviceFee + gatewayFee

  function openCheckout(tierId?: string) {
    if (tierId) setSelectedTierId(tierId)
    setQuantity(1)
    setStep('select')
    setCheckoutError('')
    setCheckoutOpen(true)
  }

  function goToDetails() {
    if (!selectedTier || selectedTier.soldOut) return
    setAttendees(
      Array.from({ length: quantity }, (_, i) => ({
        fullName: i === 0 ? primaryName : '',
        email: i === 0 ? primaryEmail : '',
        phone: i === 0 ? primaryPhone : '',
      })),
    )
    setStep('details')
  }

  async function handleShare() {
    if (!event) return
    const shareUrl = window.location.href.split('?')[0]
    if (navigator.share) {
      try {
        await navigator.share({ title: event.name, text: event.description.slice(0, 120), url: shareUrl })
        return
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard?.writeText(shareUrl)
    toast.success('Event link copied to clipboard.')
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedTier) return
    setCheckoutError('')
    setSubmitting(true)
    try {
      const mergedAttendees = attendees.map((a) => ({
        fullName: a.fullName.trim(),
        email: a.email.trim(),
        phone: a.phone.trim(),
      }))

      const res = await fetch(`/api/public/events/${encodeURIComponent(slug)}/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketTypeId: selectedTier.id,
          quantity,
          customerName: primaryName.trim(),
          customerEmail: primaryEmail.trim(),
          customerPhone: primaryPhone.trim(),
          companyName: companyName.trim() || undefined,
          companyEmail: companyEmail.trim() || undefined,
          companyPhone: companyPhone.trim() || undefined,
          companyAddress: companyAddress.trim() || undefined,
          attendees: mergedAttendees,
        }),
      })
      const json = await res.json().catch(() => ({}))

      if (res.status === 503 && json.redirectTo) {
        toast.warning('Order reserved! Paystack secret key not configured in this environment.')
        router.push(json.redirectTo)
        return
      }

      if (!res.ok) {
        setCheckoutError(json.error || 'Could not complete checkout. Please check your details.')
        return
      }

      if (json.requiresPayment && json.authorizationUrl) {
        window.location.href = json.authorizationUrl
        return
      }

      router.push(json.redirectTo || `/orders/${encodeURIComponent(json.orderRef)}`)
    } catch {
      setCheckoutError('Network error while submitting your order.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F6F4EE]">
        <Loader2 className="size-6 animate-spin text-[#4D6300]" />
      </div>
    )
  }

  if (error || !event) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F6F4EE] px-4 text-center">
        <PassLogo />
        <h1 className="mt-6 font-display text-2xl font-extrabold text-[#14171C]">Event Not Available</h1>
        <p className="mt-2 max-w-md text-sm text-[#5A606B]">{error || 'This event page is unavailable.'}</p>
      </div>
    )
  }

  const startDate = new Date(event.startAt)
  const endDate = new Date(event.endAt)

  return (
    <div className="min-h-dvh bg-[#F6F4EE] text-[#14171C]">
      {isPreview && (
        <div className="bg-[#14171C] px-4 py-2 text-center text-xs font-medium text-[#C8F53C]">
          Internal Preview Mode — Publication Status: <strong>{event.publicationStatus}</strong>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-[#DEDCD5] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <PassLogo subtitle="Tickets" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DEDCD5] bg-white px-3 text-xs font-semibold text-[#14171C] hover:bg-[#F6F4EE]"
            >
              <Share2 className="size-3.5" /> Share
            </button>
            <button
              type="button"
              disabled={!salesOpen}
              onClick={() => openCheckout()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C8F53C] px-4 text-xs font-bold text-[#14171C] hover:bg-[#b8e52e] disabled:opacity-50"
            >
              <Ticket className="size-3.5" /> {salesOpen ? 'Get Tickets' : 'Sales Closed'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Hero Banner */}
        <div className="overflow-hidden rounded-3xl border border-[#DEDCD5] bg-[#14171C]">
          <div className="relative aspect-[16/9] max-h-[440px] w-full">
            <img
              src={event.poster || '/events/business-summit.png'}
              alt={event.name}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#14171C]/90 via-[#14171C]/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#C8F53C] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#14171C]">
                  {event.category}
                </span>
                <span className="rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                  {event.eventType}
                </span>
                <StatusPill tone={salesOpen ? 'lime' : 'neutral'}>
                  {salesOpen ? 'Tickets On Sale' : event.publicationStatus.replace('_', ' ')}
                </StatusPill>
              </div>
              <h1 className="max-w-3xl font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                {event.name}
              </h1>
            </div>
          </div>
        </div>

        {/* Details & Tickets Grid */}
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <div className="flex flex-col gap-6 lg:col-span-2">
            <section className="rounded-2xl border border-[#DEDCD5] bg-white p-6">
              <h2 className="font-display text-lg font-extrabold">About this event</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#2A2F37]">
                {event.description || 'Event details coming soon.'}
              </p>
            </section>

            <section className="grid gap-4 rounded-2xl border border-[#DEDCD5] bg-white p-6 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F6F4EE] text-[#4D6300]">
                  <CalendarDays className="size-5" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8F98]">Date & Time</p>
                  <p className="mt-0.5 text-sm font-bold text-[#14171C]">
                    {startDate.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
                  </p>
                  <p className="text-xs text-[#5A606B]">
                    {startDate.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })} –{' '}
                    {endDate.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })} ({event.timezone})
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F6F4EE] text-[#4D6300]">
                  <MapPin className="size-5" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8F98]">Venue</p>
                  <p className="mt-0.5 text-sm font-bold text-[#14171C]">{event.venue}</p>
                  <p className="text-xs text-[#5A606B]">
                    {[event.address, event.city, event.state, event.country].filter(Boolean).join(', ')}
                  </p>
                  <a
                    href={event.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#4D6300] hover:underline"
                  >
                    Open in Google Maps <ExternalLink className="size-3" />
                  </a>
                </div>
              </div>
            </section>
          </div>

          {/* Ticket Selection Sidebar */}
          <aside className="flex flex-col gap-4">
            <div className="rounded-2xl border border-[#DEDCD5] bg-white p-5">
              <div className="flex items-center justify-between border-b border-[#DEDCD5] pb-3">
                <h2 className="font-display text-base font-extrabold">Tickets</h2>
                <span className="text-[11px] text-[#5A606B]">
                  Sales close {new Date(event.salesCloseAt).toLocaleDateString('en-NG')}
                </span>
              </div>

              <ul className="mt-4 flex flex-col gap-3">
                {event.ticketCategories.map((tier) => {
                  const unavailable = tier.soldOut || !salesOpen
                  return (
                    <li
                      key={tier.id}
                      className="rounded-xl border border-[#DEDCD5] bg-[#F6F4EE]/60 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#14171C]">{tier.name}</p>
                          <p className="mt-0.5 text-xs text-[#5A606B]">
                            {tier.soldOut ? 'Sold out' : `${tier.available.toLocaleString()} available`}
                          </p>
                        </div>
                        <p className="font-display text-base font-extrabold text-[#14171C]">
                          {formatNgn(tier.priceNgn)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={unavailable}
                        onClick={() => openCheckout(tier.id)}
                        className="mt-3 h-9 w-full rounded-lg bg-[#C8F53C] text-xs font-bold text-[#14171C] hover:bg-[#b8e52e] disabled:bg-[#DEDCD5] disabled:text-[#8A8F98]"
                      >
                        {tier.soldOut ? 'Sold Out' : salesOpen ? 'Get Tickets' : 'Sales Not Open'}
                      </button>
                    </li>
                  )
                })}
              </ul>

              <div className="mt-4 flex items-center gap-2 border-t border-[#DEDCD5] pt-3 text-[11px] text-[#5A606B]">
                <ShieldCheck className="size-4 shrink-0 text-[#4D6300]" />
                Secure guest checkout — no PASS account required.
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Checkout Modal */}
      {checkoutOpen && selectedTier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14171C]/60 p-4 backdrop-blur-xs">
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#DEDCD5] bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setCheckoutOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-[#5A606B] hover:bg-[#F6F4EE]"
              aria-label="Close checkout"
            >
              <X className="size-4" />
            </button>

            <p className="text-[11px] font-bold uppercase tracking-wider text-[#4D6300]">
              {event.name}
            </p>
            <h2 className="mt-0.5 font-display text-xl font-extrabold text-[#14171C]">
              {step === 'select' ? 'Select Tickets' : 'Attendee Information'}
            </h2>

            {step === 'select' ? (
              <div className="mt-4 flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  {event.ticketCategories.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      disabled={t.soldOut}
                      onClick={() => {
                        setSelectedTierId(t.id)
                        setQuantity(1)
                      }}
                      className={`flex items-center justify-between rounded-xl border p-3 text-left ${
                        selectedTier.id === t.id
                          ? 'border-[#4D6300] bg-[#C8F53C]/20'
                          : 'border-[#DEDCD5] hover:bg-[#F6F4EE]'
                      } disabled:opacity-40`}
                    >
                      <div>
                        <p className="text-sm font-bold">{t.name}</p>
                        <p className="text-[11px] text-[#5A606B]">{t.available} left (max {t.perOrderLimit}/order)</p>
                      </div>
                      <span className="font-display text-sm font-extrabold">{formatNgn(t.priceNgn)}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#DEDCD5] bg-[#F6F4EE] px-4 py-3">
                  <span className="text-xs font-semibold">Quantity</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="flex size-7 items-center justify-center rounded-md border border-[#DEDCD5] bg-white"
                    >
                      <Minus className="size-3" />
                    </button>
                    <span className="w-6 text-center text-sm font-bold tabular">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                      className="flex size-7 items-center justify-center rounded-md border border-[#DEDCD5] bg-white"
                    >
                      <Plus className="size-3" />
                    </button>
                  </div>
                </div>

                <dl className="flex flex-col gap-1.5 border-t border-[#DEDCD5] pt-3 text-xs">
                  <div className="flex justify-between"><dt className="text-[#5A606B]">Subtotal</dt><dd className="font-semibold tabular">{formatNgn(subtotal)}</dd></div>
                  {!isFree && <div className="flex justify-between"><dt className="text-[#5A606B]">PASS Service Fee ({event.serviceFeePct}%)</dt><dd className="tabular">{formatNgn(serviceFee)}</dd></div>}
                  {!isFree && <div className="flex justify-between"><dt className="text-[#5A606B]">Gateway Processing Fee</dt><dd className="tabular">{formatNgn(gatewayFee)}</dd></div>}
                  <div className="mt-1 flex justify-between border-t border-[#DEDCD5] pt-2 text-sm font-extrabold"><dt>Total Payable</dt><dd className="tabular">{formatNgn(total)}</dd></div>
                </dl>

                <button
                  type="button"
                  onClick={goToDetails}
                  className="h-10 w-full rounded-lg bg-[#C8F53C] text-xs font-bold text-[#14171C] hover:bg-[#b8e52e]"
                >
                  Continue to Attendee Information
                </button>
              </div>
            ) : (
              <form onSubmit={handleCheckoutSubmit} className="mt-4 flex flex-col gap-4 text-xs">
                <div className="rounded-xl border border-[#DEDCD5] bg-[#F6F4EE]/60 p-3.5">
                  <p className="mb-2 font-bold">Primary Contact (Purchaser)</p>
                  <div className="grid gap-2.5">
                    <input required placeholder="Full Name" value={primaryName} onChange={(e) => setPrimaryName(e.target.value)} className="h-9 rounded-lg border border-[#DEDCD5] bg-white px-3" />
                    <input required type="email" placeholder="Email Address" value={primaryEmail} onChange={(e) => setPrimaryEmail(e.target.value)} className="h-9 rounded-lg border border-[#DEDCD5] bg-white px-3" />
                    <input required type="tel" placeholder="Phone Number" value={primaryPhone} onChange={(e) => setPrimaryPhone(e.target.value)} className="h-9 rounded-lg border border-[#DEDCD5] bg-white px-3" />
                  </div>
                </div>

                <div className="rounded-xl border border-[#DEDCD5] bg-white p-3.5">
                  <p className="mb-1 font-bold">Company / Organisation Details (Optional)</p>
                  <p className="mb-2 text-[11px] text-[#5A606B]">For group or corporate purchases (up to 50 tickets per order).</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input placeholder="Company / Organisation Name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="h-8 rounded-lg border border-[#DEDCD5] px-2.5 sm:col-span-2" />
                    <input type="email" placeholder="Company Email" value={companyEmail} onChange={(e) => setCompanyEmail(e.target.value)} className="h-8 rounded-lg border border-[#DEDCD5] px-2.5" />
                    <input type="tel" placeholder="Company Phone" value={companyPhone} onChange={(e) => setCompanyPhone(e.target.value)} className="h-8 rounded-lg border border-[#DEDCD5] px-2.5" />
                    <input placeholder="Company Address" value={companyAddress} onChange={(e) => setCompanyAddress(e.target.value)} className="h-8 rounded-lg border border-[#DEDCD5] px-2.5 sm:col-span-2" />
                  </div>
                </div>

                {quantity > 1 && (
                  <div className="rounded-xl border border-[#DEDCD5] bg-[#F6F4EE]/40 p-3.5">
                    <p className="font-bold">Attendee Details (Optional)</p>
                    <p className="mt-0.5 text-[11px] text-[#5A606B]">
                      All {quantity} tickets will receive unique QR codes and remain valid even if you leave attendee names blank and assign them later.
                    </p>
                  </div>
                )}

                {checkoutError && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-700">
                    {checkoutError}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-2">
                  <button type="button" onClick={() => setStep('select')} className="h-10 rounded-lg border border-[#DEDCD5] px-4 font-semibold">
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#C8F53C] px-4 font-bold text-[#14171C] hover:bg-[#b8e52e] disabled:opacity-50"
                  >
                    {submitting ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                    {isFree ? 'Complete Free Registration' : `Pay ${formatNgn(total)}`}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

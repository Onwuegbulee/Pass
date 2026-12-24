import { randomUUID } from 'node:crypto'
import type {
  CheckoutAttendeeInput,
  CommandCheckIn,
  CommandGate,
  CommandOrder,
  CommandPayment,
  CommandTicket,
  PassCommandDatabase,
  TicketTypeRecord,
} from '@/lib/command-types'
import { signTicketQrPayload, verifyTicketQrPayload } from './qr'
import { RESERVATION_TTL_MINUTES, releaseExpiredReservationsInDb } from './publishing'
import { addAudit } from './store'

export function ensureArrays(db: PassCommandDatabase) {
  if (!db.tickets) db.tickets = []
  if (!db.gates) db.gates = []
  if (!db.checkIns) db.checkIns = []
  if (!db.webhookEvents) db.webhookEvents = []
}

export function issueTicketsForOrder(
  db: PassCommandDatabase,
  order: CommandOrder,
  ticketType: TicketTypeRecord,
): CommandTicket[] {
  ensureArrays(db)
  const existing = db.tickets!.filter((t) => t.orderRef === order.reference)
  if (existing.length > 0) return existing

  const nowIso = new Date().toISOString()
  const event = db.events.find((e) => e.id === order.eventId)
  const prefix = event?.eventCode.replace(/[^A-Z0-9]/g, '').slice(-6) || 'EVT'
  const issued: CommandTicket[] = []

  for (let i = 0; i < order.quantity; i++) {
    const attendeeInfo = order.attendees?.[i]
    const rawName = attendeeInfo?.fullName?.trim() || ''
    const rawEmail = attendeeInfo?.email?.trim().toLowerCase() || ''
    const rawPhone = attendeeInfo?.phone?.trim() || ''
    // Do NOT duplicate purchaser details across unassigned bulk tickets.
    const attendeeProvided = Boolean(rawName || rawEmail)
    const holderName = rawName
    const holderEmail = rawEmail
    const holderPhone = rawPhone

    const ticketCode = `TKT-${prefix}-${randomUUID().slice(0, 6).toUpperCase()}`
    const qrPayload = signTicketQrPayload(order.eventId, ticketCode)
    const ticket: CommandTicket = {
      id: `tkt-${randomUUID().slice(0, 8)}`,
      ticketCode,
      qrPayload,
      eventId: order.eventId,
      ticketTypeId: ticketType.id,
      ticketTypeName: ticketType.name,
      orderRef: order.reference,
      holderName,
      holderEmail,
      holderPhone,
      attendeeProvided,
      status: 'Issued',
      issuedAt: nowIso,
    }
    db.tickets!.unshift(ticket)
    db.attendees.unshift({
      id: `att-${randomUUID().slice(0, 8)}`,
      eventId: order.eventId,
      name: attendeeProvided ? holderName : 'Attendee details not provided.',
      email: holderEmail,
      phone: holderPhone,
      ticketCode: ticket.ticketCode,
      ticketType: ticket.ticketTypeName,
      checkedIn: false,
      checkedInAt: null,
      gateName: null,
    })
    issued.push(ticket)
  }

  return issued
}

export function createOrderAndReserveInDb(
  db: PassCommandDatabase,
  params: {
    eventId: string
    ticketTypeId: string
    quantity: number
    customerName: string
    customerEmail: string
    customerPhone?: string
    companyName?: string
    companyEmail?: string
    companyPhone?: string
    companyAddress?: string
    attendees?: CheckoutAttendeeInput[]
    allowBulkUpTo50?: boolean
    now?: Date
  },
):
  | { ok: true; order: CommandOrder; issuedTickets: CommandTicket[]; requiresPayment: boolean }
  | { ok: false; status: number; error: string } {
  ensureArrays(db)
  const now = params.now ?? new Date()
  releaseExpiredReservationsInDb(db, now)

  const event = db.events.find((e) => e.id === params.eventId)
  if (!event) return { ok: false, status: 404, error: 'Event not found.' }
  if (event.status === 'Cancelled' || event.status === 'Archived' || event.status === 'Completed') {
    return { ok: false, status: 400, error: `Ticket sales are closed because event is ${event.status}.` }
  }

  const tier = db.ticketTypes.find((t) => t.id === params.ticketTypeId && t.eventId === params.eventId)
  if (!tier) return { ok: false, status: 404, error: 'Ticket category not found for this event.' }
  if (tier.published === false) {
    return { ok: false, status: 400, error: 'This ticket category is not currently available.' }
  }

  const qty = Math.floor(Number(params.quantity))
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, status: 400, error: 'Quantity must be at least 1.' }
  }
  const perOrderLimit = params.allowBulkUpTo50
    ? 50
    : Math.min(50, tier.perOrderLimit ?? 6)
  if (qty > perOrderLimit) {
    return { ok: false, status: 400, error: `Maximum ${perOrderLimit} tickets allowed per order.` }
  }

  const openTime = new Date(tier.salesOpenAt).getTime()
  const closeTime = new Date(tier.salesCloseAt).getTime()
  if (Number.isFinite(openTime) && now.getTime() < openTime) {
    return { ok: false, status: 400, error: 'Sales for this ticket category have not opened yet.' }
  }
  if (Number.isFinite(closeTime) && now.getTime() > closeTime) {
    return { ok: false, status: 400, error: 'Sales for this ticket category have closed.' }
  }

  const reserved = tier.reserved ?? 0
  const available = tier.capacity - tier.sold - reserved
  if (qty > available) {
    return {
      ok: false,
      status: 409,
      error: available <= 0 ? 'This ticket category is sold out.' : `Only ${available} ticket(s) remaining.`,
    }
  }

  const isFree = tier.priceNgn === 0
  const subtotal = tier.priceNgn * qty
  const serviceFeePct = db.platformSettings.businessRules.serviceFeePct ?? 5
  const serviceFee = isFree ? 0 : Math.round(subtotal * (serviceFeePct / 100))
  const gatewayFee = isFree ? 0 : Math.round(subtotal * 0.015)
  const total = subtotal + serviceFee + gatewayFee

  const order: CommandOrder = {
    id: `ord-${randomUUID().slice(0, 8)}`,
    reference: `PSS-${randomUUID().slice(0, 4).toUpperCase()}-${Math.floor(10000 + Math.random() * 89999)}`,
    eventId: event.id,
    organisationId: event.organisationId,
    customerName: params.customerName.trim(),
    customerEmail: params.customerEmail.trim().toLowerCase(),
    customerPhone: params.customerPhone?.trim(),
    companyName: params.companyName?.trim() || undefined,
    companyEmail: params.companyEmail?.trim().toLowerCase() || undefined,
    companyPhone: params.companyPhone?.trim() || undefined,
    companyAddress: params.companyAddress?.trim() || undefined,
    attendees: params.attendees,
    quantity: qty,
    ticketTypeName: tier.name,
    subtotalNgn: subtotal,
    serviceFeeNgn: serviceFee,
    gatewayFeeNgn: gatewayFee,
    totalNgn: total,
    status: isFree ? 'Successful' : 'Pending',
    expiresAt: isFree
      ? undefined
      : new Date(now.getTime() + RESERVATION_TTL_MINUTES * 60 * 1000).toISOString(),
    emailDeliveryStatus: 'Pending',
    createdAt: now.toISOString(),
  }

  db.orders.unshift(order)

  if (isFree) {
    tier.sold += qty
    const issuedTickets = issueTicketsForOrder(db, order, tier)
    addAudit(db, {
      actor: order.customerEmail,
      actorType: 'EVENT_ACCOUNT',
      action: `Issued ${qty} free ticket(s) for ${tier.name}`,
      resource: order.reference,
      eventId: event.id,
      ip: '127.0.0.1',
      userAgent: 'PASS Ticketing Engine',
      outcome: 'Success',
    })
    return { ok: true, order, issuedTickets, requiresPayment: false }
  }

  // Paid order: atomically reserve inventory until payment is verified server-side.
  tier.reserved = reserved + qty
  addAudit(db, {
    actor: order.customerEmail,
    actorType: 'EVENT_ACCOUNT',
    action: `Reserved ${qty} ${tier.name} ticket(s) awaiting payment`,
    resource: order.reference,
    eventId: event.id,
    ip: '127.0.0.1',
    userAgent: 'PASS Ticketing Engine',
    outcome: 'Success',
  })
  return { ok: true, order, issuedTickets: [], requiresPayment: true }
}

export function confirmPaymentAndIssueInDb(
  db: PassCommandDatabase,
  params: {
    orderRef: string
    providerRef: string
    amountNgn: number
    channel: string
    webhookEventKey?: string
  },
):
  | { ok: true; idempotent: boolean; order: CommandOrder; issuedTickets: CommandTicket[] }
  | { ok: false; status: number; error: string } {
  ensureArrays(db)

  if (params.webhookEventKey) {
    const already = db.webhookEvents!.find((w) => w.eventKey === params.webhookEventKey)
    if (already) {
      const order = db.orders.find((o) => o.reference === params.orderRef)
      const tickets = order ? db.tickets!.filter((t) => t.orderRef === order.reference) : []
      if (order) return { ok: true, idempotent: true, order, issuedTickets: tickets }
    }
    db.webhookEvents!.unshift({
      id: `wh-${randomUUID().slice(0, 8)}`,
      provider: 'Paystack',
      eventKey: params.webhookEventKey,
      eventType: 'charge.success',
      reference: params.orderRef,
      processedAt: new Date().toISOString(),
    })
  }

  const order = db.orders.find((o) => o.reference === params.orderRef)
  if (!order) return { ok: false, status: 404, error: 'Order not found.' }

  if (order.status === 'Successful') {
    const existingTickets = db.tickets!.filter((t) => t.orderRef === order.reference)
    return { ok: true, idempotent: true, order, issuedTickets: existingTickets }
  }

  if (Math.round(params.amountNgn) < order.totalNgn) {
    return { ok: false, status: 400, error: 'Verified payment amount is less than the order total.' }
  }

  const tier = db.ticketTypes.find((t) => t.eventId === order.eventId && t.name === order.ticketTypeName)
  if (!tier) return { ok: false, status: 404, error: 'Ticket category not found.' }

  tier.reserved = Math.max(0, (tier.reserved ?? 0) - order.quantity)
  tier.sold += order.quantity
  order.status = 'Successful'

  const existingPayment = db.payments.find((p) => p.orderRef === order.reference)
  if (!existingPayment) {
    const payment: CommandPayment = {
      id: `pay-${randomUUID().slice(0, 8)}`,
      transactionRef: `TXN-${Math.floor(10000 + Math.random() * 89999)}`,
      orderRef: order.reference,
      eventId: order.eventId,
      customerName: order.customerName,
      amountNgn: params.amountNgn,
      provider: 'Paystack',
      method: params.channel.toLowerCase().includes('bank') ? 'Bank Transfer' : params.channel.toLowerCase().includes('ussd') ? 'USSD' : 'Card',
      status: 'Successful',
      providerRef: params.providerRef,
      webhookStatus: 'Verified',
      idempotencyKey: `idem-${order.reference}`,
      createdAt: new Date().toISOString(),
    }
    db.payments.unshift(payment)
  } else {
    existingPayment.status = 'Successful'
    existingPayment.webhookStatus = 'Verified'
    existingPayment.providerRef = params.providerRef
  }

  const issuedTickets = issueTicketsForOrder(db, order, tier)
  addAudit(db, {
    actor: 'Paystack Verified Webhook',
    actorType: 'SYSTEM',
    action: `Confirmed payment and issued ${issuedTickets.length} QR ticket(s)`,
    resource: order.reference,
    eventId: order.eventId,
    ip: 'Paystack',
    userAgent: 'Server Verification',
    outcome: 'Success',
  })

  return { ok: true, idempotent: false, order, issuedTickets }
}

export function verifyAndCheckInInDb(
  db: PassCommandDatabase,
  params: {
    eventId: string
    qrOrCode: string
    gateName: string
    scannedBy: string
  },
):
  | { ok: true; checkIn: CommandCheckIn; ticket: CommandTicket }
  | { ok: false; code: 'INVALID_SIGNATURE' | 'WRONG_EVENT' | 'NOT_FOUND' | 'INVALID_STATUS' | 'DUPLICATE'; error: string; previousCheckIn?: CommandCheckIn } {
  ensureArrays(db)
  const raw = params.qrOrCode.trim()
  let lookupCode = raw

  if (raw.startsWith('PASS1.')) {
    const verified = verifyTicketQrPayload(raw)
    if (!verified.valid || !verified.ticketCode || !verified.eventId) {
      return { ok: false, code: 'INVALID_SIGNATURE', error: 'QR credential signature is invalid or tampered.' }
    }
    if (verified.eventId !== params.eventId) {
      return { ok: false, code: 'WRONG_EVENT', error: 'This ticket belongs to a different event.' }
    }
    lookupCode = verified.ticketCode
  }

  const ticket = db.tickets!.find((t) => t.ticketCode.toUpperCase() === lookupCode.toUpperCase())
  if (!ticket) {
    return { ok: false, code: 'NOT_FOUND', error: 'Ticket credential not found.' }
  }
  if (ticket.eventId !== params.eventId) {
    return { ok: false, code: 'WRONG_EVENT', error: 'This ticket belongs to a different event.' }
  }
  if (ticket.status === 'CheckedIn') {
    const prev = db.checkIns!.find((c) => c.ticketId === ticket.id)
    return {
      ok: false,
      code: 'DUPLICATE',
      error: `Duplicate scan blocked — ticket was already checked in${prev ? ` at ${prev.gateName}` : ''}.`,
      previousCheckIn: prev,
    }
  }
  if (ticket.status !== 'Issued') {
    return {
      ok: false,
      code: 'INVALID_STATUS',
      error: `Ticket cannot be admitted because its status is ${ticket.status}.`,
    }
  }

  const nowIso = new Date().toISOString()
  ticket.status = 'CheckedIn'

  const attendee = db.attendees.find((a) => a.ticketCode === ticket.ticketCode)
  if (attendee) {
    attendee.checkedIn = true
    attendee.checkedInAt = nowIso
    attendee.gateName = params.gateName
  }

  const checkIn: CommandCheckIn = {
    id: `chk-${randomUUID().slice(0, 8)}`,
    eventId: params.eventId,
    ticketId: ticket.id,
    ticketCode: ticket.ticketCode,
    gateName: params.gateName || 'Main Gate',
    scannedBy: params.scannedBy,
    checkedAt: nowIso,
  }
  db.checkIns!.unshift(checkIn)

  addAudit(db, {
    actor: params.scannedBy,
    actorType: 'EVENT_ACCOUNT',
    action: `Admitted ticket ${ticket.ticketCode} at ${checkIn.gateName}`,
    resource: ticket.ticketCode,
    eventId: params.eventId,
    ip: 'Gate Terminal',
    userAgent: 'PASS Scan',
    outcome: 'Success',
  })

  return { ok: true, checkIn, ticket }
}

export function createGateInDb(
  db: PassCommandDatabase,
  eventId: string,
  name: string,
  location: string,
): CommandGate {
  ensureArrays(db)
  const gate: CommandGate = {
    id: `gate-${randomUUID().slice(0, 8)}`,
    eventId,
    name: name.trim(),
    location: location.trim(),
    active: true,
    createdAt: new Date().toISOString(),
  }
  db.gates!.push(gate)
  return gate
}

/**
 * Real finance calculation strictly from database records.
 * Pending/Failed/Abandoned orders are NEVER counted as revenue.
 */
export function computeEventFinance(db: PassCommandDatabase, eventId: string) {
  const paidOrders = db.orders.filter((o) => o.eventId === eventId && o.status === 'Successful')
  const refundedOrders = db.orders.filter((o) => o.eventId === eventId && o.status === 'Refunded')
  const eventRefunds = db.refunds.filter(
    (r) => r.eventId === eventId && (r.status === 'Processed' || r.status === 'Approved'),
  )
  const eventSettlements = db.settlements.filter((s) => s.eventId === eventId)

  const tierGross = db.ticketTypes
    .filter((t) => t.eventId === eventId)
    .reduce((sum, t) => sum + t.sold * t.priceNgn, 0)
  const orderGross = paidOrders.reduce((sum, o) => sum + o.subtotalNgn, 0)
  const grossSalesNgn = Math.max(tierGross, orderGross)
  const serviceFeePct = db.platformSettings.businessRules.serviceFeePct ?? 5
  const serviceFeesNgn = Math.round(grossSalesNgn * (serviceFeePct / 100))
  const gatewayFeesNgn = Math.round(grossSalesNgn * 0.015)
  const refundsNgn = Math.max(
    refundedOrders.reduce((s, o) => s + o.totalNgn, 0),
    eventRefunds.reduce((s, r) => s + r.amountNgn, 0),
  )
  const netRevenueNgn = Math.max(0, grossSalesNgn - serviceFeesNgn - gatewayFeesNgn - refundsNgn)
  const settledNgn = eventSettlements
    .filter((s) => s.status === 'Paid')
    .reduce((s, x) => s + x.netPayableNgn, 0)
  const pendingSettlementNgn = eventSettlements
    .filter((s) => s.status !== 'Paid')
    .reduce((s, x) => s + x.netPayableNgn, 0)

  return {
    grossSalesNgn,
    serviceFeesNgn,
    gatewayFeesNgn,
    refundsNgn,
    netRevenueNgn,
    settledNgn,
    pendingSettlementNgn,
    outstandingPayableNgn: Math.max(0, netRevenueNgn - settledNgn),
  }
}

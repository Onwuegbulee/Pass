import { BadgeCheck, CalendarClock, Landmark, ScanLine, Scale } from 'lucide-react'
import type {
  Activity,
  AttentionItem,
  Metric,
  NotificationItem,
  PassEvent,
  ReportingPeriod,
  SalesPoint,
  TicketTier,
  Transaction,
} from './types'

export const currentUser = {
  name: 'Daniel Onwuegbule',
  firstName: 'Daniel',
  role: 'Operations Lead',
  email: 'daniel@pass.ng',
  initials: 'DO',
}

export const TODAY = new Date('2026-12-23T14:20:00+01:00')

/* ---------- Metrics ---------- */

const baseMetrics: Metric[] = [
  {
    id: 'gross',
    label: 'Gross Ticket Sales',
    value: 18_450_000,
    format: 'naira',
    change: 12.4,
    trend: [9, 11, 10, 13, 12, 15, 14, 17, 16, 19, 18, 21],
  },
  {
    id: 'tickets',
    label: 'Tickets Issued',
    value: 12_840,
    format: 'number',
    change: 8.1,
    trend: [6, 7, 7, 8, 9, 8, 10, 11, 10, 12, 12, 13],
  },
  {
    id: 'events',
    label: 'Active Events',
    value: 24,
    format: 'number',
    change: 4.3,
    trend: [18, 19, 19, 20, 21, 21, 22, 22, 23, 23, 24, 24],
    hint: '6 go live this week',
  },
  {
    id: 'organisers',
    label: 'Organisers',
    value: 186,
    format: 'number',
    change: 2.7,
    trend: [170, 172, 173, 175, 176, 178, 179, 181, 182, 184, 185, 186],
    hint: '3 awaiting verification',
  },
  {
    id: 'revenue',
    label: 'Platform Revenue',
    value: 1_240_000,
    format: 'naira',
    change: -1.8,
    trend: [12, 13, 12, 14, 13, 12, 13, 12, 11, 12, 12, 11],
    hint: '6.7% blended take rate',
  },
  {
    id: 'checkins',
    label: 'Checked-in Attendees',
    value: 8_420,
    format: 'number',
    change: 15.6,
    trend: [3, 4, 4, 5, 6, 6, 7, 7, 8, 8, 9, 9],
  },
]

const periodScale: Record<ReportingPeriod, { factor: number; changeShift: number }> = {
  today: { factor: 0.041, changeShift: -6.2 },
  week: { factor: 0.27, changeShift: -2.4 },
  month: { factor: 1, changeShift: 0 },
  quarter: { factor: 2.86, changeShift: 5.1 },
}

const stableIds = new Set(['events', 'organisers'])

export function getMetrics(period: ReportingPeriod): Metric[] {
  const { factor, changeShift } = periodScale[period]
  return baseMetrics.map((m) => ({
    ...m,
    value: stableIds.has(m.id) ? m.value : Math.round(m.value * factor),
    change: Math.round((m.change + changeShift * (m.change >= 0 ? 0.5 : -0.3)) * 10) / 10,
  }))
}

export const periodLabels: Record<ReportingPeriod, { label: string; comparison: string }> = {
  today: { label: 'Today', comparison: 'vs yesterday' },
  week: { label: 'This week', comparison: 'vs last week' },
  month: { label: 'This month', comparison: 'vs last month' },
  quarter: { label: 'This quarter', comparison: 'vs last quarter' },
}

/* ---------- Sales series (deterministic) ---------- */

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function buildSalesSeries(days: number): SalesPoint[] {
  const rand = seeded(42)
  const points: SalesPoint[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(TODAY)
    d.setDate(d.getDate() - i)
    const progress = (days - i) / days
    const weekday = d.getDay()
    const weekendLift = weekday === 5 || weekday === 6 ? 1.35 : weekday === 0 ? 1.1 : 1
    const wave = 1 + Math.sin(progress * Math.PI * 3) * 0.12
    const base = 380_000 + progress * 420_000
    const revenue = Math.round(base * weekendLift * wave * (0.82 + rand() * 0.36))
    const previousRevenue = Math.round(base * 0.84 * (weekday === 6 ? 1.2 : 1) * (0.8 + rand() * 0.3))
    points.push({
      date: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      revenue,
      previousRevenue,
      tickets: Math.round(revenue / (1_350 + rand() * 300)),
    })
  }
  return points
}

export const salesSeries: SalesPoint[] = buildSalesSeries(90)

export function aggregateWeekly(points: SalesPoint[]): SalesPoint[] {
  const weeks: SalesPoint[] = []
  for (let i = 0; i < points.length; i += 7) {
    const chunk = points.slice(i, i + 7)
    weeks.push({
      date: chunk[0].date,
      label: `Wk of ${chunk[0].label}`,
      revenue: chunk.reduce((s, p) => s + p.revenue, 0),
      previousRevenue: chunk.reduce((s, p) => s + p.previousRevenue, 0),
      tickets: chunk.reduce((s, p) => s + p.tickets, 0),
    })
  }
  return weeks
}

export const ticketTiers: TicketTier[] = [
  { name: 'Regular', share: 52.4, tickets: 6_728, tone: 'lime' },
  { name: 'VIP', share: 28.1, tickets: 3_608, tone: 'neutral' },
  { name: 'Table & Group', share: 12.3, tickets: 1_579, tone: 'muted' },
  { name: 'Early Bird', share: 7.2, tickets: 925, tone: 'muted' },
]

/* ---------- Events ---------- */

export const events: PassEvent[] = [
  {
    id: 'phbs-2027',
    title: 'Port Harcourt Business Summit',
    location: 'Port Harcourt, Rivers State',
    venue: 'Hotel Presidential',
    date: '18 Feb 2027',
    ticketsSold: 2_450,
    capacity: 3_000,
    revenue: 7_200_000,
    status: 'Live',
    poster: '/events/business-summit.png',
    category: 'Business',
  },
  {
    id: 'ommw-2027',
    title: 'One Million Man Worship',
    location: 'Port Harcourt, Rivers State',
    venue: 'Adokiye Amiesimaka Stadium',
    date: '28 Feb 2027',
    ticketsSold: 4_200,
    capacity: 10_000,
    revenue: null,
    status: 'Upcoming',
    poster: '/events/worship.png',
    category: 'Faith',
  },
  {
    id: 'rtic-2027',
    title: 'Rivers Tech & Innovation Conference',
    location: 'Port Harcourt, Rivers State',
    venue: 'Obi Wali Cultural Centre',
    date: '14 Mar 2027',
    ticketsSold: 1_180,
    capacity: 1_800,
    revenue: 3_800_000,
    status: 'Live',
    poster: '/events/tech-conference.png',
    category: 'Technology',
  },
  {
    id: 'ndmf-2027',
    title: 'Niger Delta Music Festival',
    location: 'Port Harcourt, Rivers State',
    venue: 'Port Harcourt Pleasure Park',
    date: '22 Mar 2027',
    ticketsSold: 3_100,
    capacity: 5_000,
    revenue: 9_500_000,
    status: 'Upcoming',
    poster: '/events/music-festival.png',
    category: 'Music',
  },
]

/* ---------- Needs attention ---------- */

export const attentionItems: AttentionItem[] = [
  {
    id: 'reconciliation',
    title: 'Payment reconciliation issue',
    description: 'Paystack settlement batch #PS-2291 is short by ₦48,500.',
    count: 1,
    priority: 'high',
    action: 'Investigate',
    icon: Scale,
  },
  {
    id: 'settlement',
    title: 'Settlement requires review',
    description: 'Payout of ₦2.1M to Delta Live Events is on hold.',
    count: 1,
    priority: 'high',
    action: 'Review',
    icon: Landmark,
  },
  {
    id: 'verification',
    title: 'Organiser verification',
    description: 'KYC documents submitted and awaiting approval.',
    count: 3,
    priority: 'medium',
    action: 'Verify',
    icon: BadgeCheck,
  },
  {
    id: 'publishing',
    title: 'Events awaiting approval',
    description: 'Submitted for publishing in the last 24 hours.',
    count: 2,
    priority: 'medium',
    action: 'Approve',
    icon: CalendarClock,
  },
  {
    id: 'scanners',
    title: 'Scanner devices unassigned',
    description: 'Gate devices need assignment before Friday.',
    count: 4,
    priority: 'low',
    action: 'Assign',
    icon: ScanLine,
  },
]

/* ---------- Transactions ---------- */

export const transactions: Transaction[] = [
  { reference: 'PSS-7Q4K-20931', buyer: 'Chiamaka Okafor', email: 'chiamaka.o@gmail.com', event: 'Port Harcourt Business Summit', amount: 45_000, method: 'Card', status: 'Successful', date: '23 Dec, 14:12' },
  { reference: 'PSS-7Q4J-20930', buyer: 'Tamuno Briggs', email: 'tbriggs@yahoo.com', event: 'Niger Delta Music Festival', amount: 30_000, method: 'Bank Transfer', status: 'Pending', date: '23 Dec, 14:05' },
  { reference: 'PSS-7Q4H-20929', buyer: 'Emeka Nwosu', email: 'emeka.nwosu@outlook.com', event: 'Rivers Tech & Innovation Conference', amount: 25_000, method: 'Card', status: 'Successful', date: '23 Dec, 13:48' },
  { reference: 'PSS-7Q4G-20928', buyer: 'Ibiere Dappa', email: 'ibiere.d@gmail.com', event: 'One Million Man Worship', amount: 0, method: 'Wallet', status: 'Successful', date: '23 Dec, 13:31' },
  { reference: 'PSS-7Q4F-20927', buyer: 'Adaeze Eze', email: 'adaeze.eze@gmail.com', event: 'Niger Delta Music Festival', amount: 60_000, method: 'USSD', status: 'Failed', date: '23 Dec, 13:02' },
  { reference: 'PSS-7Q4D-20926', buyer: 'Kelechi Amadi', email: 'k.amadi@proton.me', event: 'Port Harcourt Business Summit', amount: 90_000, method: 'Card', status: 'Refunded', date: '23 Dec, 12:40' },
  { reference: 'PSS-7Q4C-20925', buyer: 'Soala Georgewill', email: 'soala.g@gmail.com', event: 'Rivers Tech & Innovation Conference', amount: 50_000, method: 'Bank Transfer', status: 'Successful', date: '23 Dec, 12:17' },
  { reference: 'PSS-7Q4B-20924', buyer: 'Funmilayo Adebayo', email: 'funmi.adebayo@gmail.com', event: 'Niger Delta Music Festival', amount: 15_000, method: 'Card', status: 'Successful', date: '23 Dec, 11:56' },
  { reference: 'PSS-7Q4A-20923', buyer: 'Ngozi Ihekwaba', email: 'ngozi.ih@yahoo.com', event: 'Port Harcourt Business Summit', amount: 45_000, method: 'USSD', status: 'Pending', date: '23 Dec, 11:20' },
  { reference: 'PSS-7Q49-20922', buyer: 'Boma Jack', email: 'bomajack@gmail.com', event: 'One Million Man Worship', amount: 0, method: 'Wallet', status: 'Successful', date: '23 Dec, 10:58' },
  { reference: 'PSS-7Q48-20921', buyer: 'Oluwaseun Bello', email: 'seun.bello@gmail.com', event: 'Rivers Tech & Innovation Conference', amount: 25_000, method: 'Card', status: 'Failed', date: '23 Dec, 10:31' },
  { reference: 'PSS-7Q47-20920', buyer: 'Tonye Harry', email: 'tonye.harry@outlook.com', event: 'Niger Delta Music Festival', amount: 120_000, method: 'Bank Transfer', status: 'Successful', date: '23 Dec, 09:47' },
  { reference: 'PSS-7Q46-20919', buyer: 'Ifeoma Chukwu', email: 'ifeoma.c@gmail.com', event: 'Port Harcourt Business Summit', amount: 45_000, method: 'Card', status: 'Successful', date: '23 Dec, 09:12' },
  { reference: 'PSS-7Q45-20918', buyer: 'Daerego Wokoma', email: 'daerego.w@gmail.com', event: 'Niger Delta Music Festival', amount: 30_000, method: 'Card', status: 'Refunded', date: '22 Dec, 21:40' },
]

/* ---------- Activity ---------- */

export const activities: Activity[] = [
  { id: 'a1', actor: 'Amaka Obi', action: 'approved organiser', target: 'Garden City Live Ltd', time: '6 min ago', kind: 'approval' },
  { id: 'a2', actor: 'Paystack', action: 'payment received', target: '₦120,000', event: 'Niger Delta Music Festival', time: '18 min ago', kind: 'payment' },
  { id: 'a3', actor: 'Tobi Alabi', action: 'assigned scanner', target: 'Gate B · Device SC-014', event: 'Port Harcourt Business Summit', time: '42 min ago', kind: 'device' },
  { id: 'a4', actor: 'Delta Live Events', action: 'created event', target: 'Bonny Island Beach Party', time: '1 hr ago', kind: 'create' },
  { id: 'a5', actor: 'Ruth Ekpo', action: 'updated ticket category', target: 'VIP Table · capacity 120', event: 'Rivers Tech & Innovation Conference', time: '2 hrs ago', kind: 'update' },
  { id: 'a6', actor: 'Daniel Onwuegbule', action: 'refunded ticket', target: 'PSS-7Q4D-20926', event: 'Port Harcourt Business Summit', time: '3 hrs ago', kind: 'refund' },
]

/* ---------- Notifications ---------- */

export const notifications: NotificationItem[] = [
  { id: 'n1', title: 'Reconciliation mismatch', body: 'Settlement batch #PS-2291 is short by ₦48,500.', time: '4m', unread: true },
  { id: 'n2', title: 'Ticket milestone', body: 'Business Summit just crossed 2,400 tickets sold.', time: '22m', unread: true },
  { id: 'n3', title: 'New event request', body: 'Bonny Island Beach Party submitted for approval.', time: '1h', unread: true },
  { id: 'n4', title: 'Scanner online', body: 'Device SC-014 connected at Gate B.', time: '3h', unread: false },
]

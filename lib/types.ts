import type { LucideIcon } from 'lucide-react'

export type ReportingPeriod = 'today' | 'week' | 'month' | 'quarter'

export interface NavItem {
  id: string
  label: string
  href: string
  icon: LucideIcon
  badge?: number
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

export interface Metric {
  id: string
  label: string
  value: number
  format: 'naira' | 'number'
  change: number
  trend: number[]
  hint?: string
}

export interface SalesPoint {
  date: string
  label: string
  revenue: number
  tickets: number
  previousRevenue: number
}

export interface TicketTier {
  name: string
  share: number
  tickets: number
  tone: 'lime' | 'neutral' | 'muted'
}

export type EventStatus = 'Live' | 'Upcoming'

export interface PassEvent {
  id: string
  title: string
  location: string
  venue: string
  date: string
  ticketsSold: number
  capacity: number
  revenue: number | null
  status: EventStatus
  poster: string
  category: string
}

export type AttentionPriority = 'high' | 'medium' | 'low'

export interface AttentionItem {
  id: string
  title: string
  description: string
  count: number
  priority: AttentionPriority
  action: string
  icon: LucideIcon
}

export type TransactionStatus = 'Successful' | 'Pending' | 'Failed' | 'Refunded'

export interface Transaction {
  reference: string
  buyer: string
  email: string
  event: string
  amount: number
  method: 'Card' | 'Bank Transfer' | 'USSD' | 'Wallet'
  status: TransactionStatus
  date: string
}

export interface Activity {
  id: string
  actor: string
  action: string
  target: string
  event?: string
  time: string
  kind: 'approval' | 'create' | 'update' | 'payment' | 'refund' | 'device'
}

export interface NotificationItem {
  id: string
  title: string
  body: string
  time: string
  unread: boolean
}

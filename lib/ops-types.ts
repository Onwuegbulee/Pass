export type OrganiserType =
  | 'Event Promoter'
  | 'Corporate / Summit'
  | 'Faith & Community'
  | 'Festival & Concert'
  | 'Tech & Innovation'
  | 'Venue Partner'

export type VerificationStatus =
  | 'Verified'
  | 'Pending Verification'
  | 'Documents Requested'
  | 'Rejected'

export type OrganiserAccountStatus = 'Active' | 'Suspended' | 'Onboarding'

export interface OrganiserDoc {
  id: string
  name: string
  type: string
  uploadedAt: string
  status: 'Approved' | 'Pending' | 'Needs Re-upload'
}

export interface VerificationHistoryEntry {
  id: string
  date: string
  actor: string
  action: string
  note: string
}

export interface StaffNote {
  id: string
  author: string
  createdAt: string
  body: string
}

export interface Organiser {
  id: string
  name: string
  type: OrganiserType
  contactPerson: string
  email: string
  phone: string
  address: string
  registrationNumber: string
  description: string
  verificationStatus: VerificationStatus
  accountStatus: OrganiserAccountStatus
  dateOnboarded: string
  onboardedThisMonth: boolean
  eventsCount: number
  ticketsSold: number
  grossSales: number
  netPayable: number
  settledAmount: number
  documents: OrganiserDoc[]
  verificationHistory: VerificationHistoryEntry[]
  notes: StaffNote[]
  recentActivity: string[]
}

export type ManagedEventStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Published'
  | 'Live'
  | 'Sales Paused'
  | 'Sales Closed'
  | 'Upcoming'
  | 'Completed'
  | 'Postponed'
  | 'Cancelled'

export interface EventTicketTier {
  id: string
  name: string
  price: number
  capacity: number
  sold: number
  salesStart: string
  salesEnd: string
  perOrderLimit: number
}

export interface ManagedEvent {
  id: string
  title: string
  organiserId: string
  organiserName: string
  category: string
  venue: string
  location: string
  date: string
  isoDate: string
  time: string
  description: string
  poster: string
  status: ManagedEventStatus
  approvalStatus: 'Approved' | 'Pending Review' | 'Draft'
  publicUrl: string
  tiers: EventTicketTier[]
  attendeeFields: string[]
  refundPolicy: string
  transferPolicy: string
  recentActivity: string[]
}

export type EventRequestStatus =
  | 'New'
  | 'Under Review'
  | 'Awaiting Organiser'
  | 'Approved'
  | 'Rejected'
  | 'Converted'

export interface RequestFollowUp {
  id: string
  date: string
  author: string
  channel: 'Email' | 'Phone' | 'WhatsApp' | 'Meeting'
  summary: string
}

export interface EventRequest {
  id: string
  reference: string
  eventName: string
  organiserId?: string
  organiserName: string
  contactPerson: string
  email: string
  phone: string
  category: string
  proposedDate: string
  proposedVenue: string
  expectedAttendance: number
  ticketingArrangement: string
  expectedTicketPrices: string
  additionalRequirements: string
  requestDate: string
  assignedStaff: string
  status: EventRequestStatus
  documents: string[]
  notes: StaffNote[]
  followUps: RequestFollowUp[]
  timeline: { date: string; label: string; actor: string }[]
  convertedEventId?: string
}

export type PaymentState =
  | 'Initiated'
  | 'Pending'
  | 'Successful'
  | 'Failed'
  | 'Abandoned'
  | 'Reversed'
  | 'Refunded'
  | 'Partially Refunded'
  | 'Disputed'

export interface OrderRecord {
  reference: string
  buyerName: string
  buyerEmail: string
  buyerPhone: string
  eventId: string
  eventTitle: string
  organiserId: string
  organiserName: string
  ticketQuantity: number
  ticketCategory: string
  subtotal: number
  serviceFee: number
  gatewayFee: number
  totalAmount: number
  paymentMethod: 'Card' | 'Bank Transfer' | 'USSD' | 'Wallet'
  paymentProvider: 'Paystack' | 'PASS Wallet'
  providerReference: string
  paymentStatus: PaymentState
  issuanceStatus: 'Issued' | 'Awaiting Payment' | 'Not Issued' | 'Revoked' | 'Refunded'
  orderDate: string
  notes: StaffNote[]
  timeline: { time: string; label: string }[]
}

export interface PaymentTransactionRecord {
  transactionRef: string
  orderReference: string
  provider: 'Paystack' | 'PASS Wallet'
  method: 'Card' | 'Bank Transfer' | 'USSD' | 'Wallet'
  amount: number
  status: PaymentState
  providerRef: string
  timestamp: string
  eventTitle: string
}

export type TicketStatus =
  | 'Pending'
  | 'Reserved'
  | 'Paid'
  | 'Issued'
  | 'Checked in'
  | 'Expired'
  | 'Cancelled'
  | 'Refunded'
  | 'Voided'
  | 'Revoked'

export type CheckinStatus = 'Checked in' | 'Not checked in' | 'Blocked'

export interface TicketRecord {
  reference: string
  credentialToken: string
  holderName: string
  holderEmail: string
  holderPhone: string
  eventId: string
  eventTitle: string
  organiserId: string
  organiserName: string
  category: string
  orderReference: string
  paymentStatus: PaymentState
  issueDate: string
  status: TicketStatus
  checkinStatus: CheckinStatus
  checkinTime?: string
  scannerId?: string
  gateName?: string
  checkinHistory: { time: string; gate: string; scanner: string; outcome: string }[]
  auditHistory: { time: string; actor: string; action: string }[]
}

export interface ScannerDevice {
  id: string
  label: string
  model: string
  assignedEventId: string | null
  assignedEventTitle: string | null
  gateName: string | null
  operatorName: string | null
  status: 'Online' | 'Offline' | 'Unassigned'
  batteryPct: number
  offlinePackageReady: boolean
  scansToday: number
  duplicateBlocked: number
  lastSync: string
}

export type ReadinessItemStatus =
  | 'Not started'
  | 'In progress'
  | 'Completed'
  | 'Needs attention'
  | 'Blocked'

export interface ReadinessChecklistItem {
  id: string
  category:
    | 'Organiser verification'
    | 'Event setup'
    | 'Ticketing'
    | 'Payments'
    | 'Gate operations'
    | 'Support and communication'
  label: string
  status: ReadinessItemStatus
  criticalBlocker?: boolean
  owner: string
  verifiedAt?: string
  note?: string
}

export interface EventReadinessRecord {
  eventId: string
  eventTitle: string
  organiserName: string
  eventDate: string
  salesStatus: string
  assignedOfficer: string
  lastUpdated: string
  items: ReadinessChecklistItem[]
  notes: StaffNote[]
}

export type SupportCategory =
  | 'Organiser onboarding'
  | 'Event setup'
  | 'Ticket purchase'
  | 'Payment issue'
  | 'Ticket delivery'
  | 'Refund request'
  | 'Duplicate ticket'
  | 'Scanner issue'
  | 'Gate access'
  | 'Event-day incident'
  | 'General enquiry'

export type SupportStatus = 'Open' | 'In progress' | 'Awaiting response' | 'Resolved'
export type SupportPriority = 'Low' | 'Medium' | 'High' | 'Critical'

export interface SupportMessage {
  id: string
  author: string
  kind: 'requester' | 'staff' | 'internal'
  time: string
  body: string
}

export interface SupportCase {
  id: string
  reference: string
  subject: string
  description: string
  requesterName: string
  requesterEmail: string
  requesterType: 'Organiser' | 'Attendee' | 'Gate Staff' | 'Internal'
  relatedEventId?: string
  relatedEventTitle?: string
  relatedOrderRef?: string
  relatedTicketRef?: string
  category: SupportCategory
  priority: SupportPriority
  assignedStaff: string | null
  createdAt: string
  updatedAt: string
  status: SupportStatus
  isEventDayIncident: boolean
  severity?: 'SEV-1' | 'SEV-2' | 'SEV-3'
  attachments: string[]
  messages: SupportMessage[]
}

export interface LedgerEntry {
  reference: string
  date: string
  eventTitle: string
  organiserName: string
  entryType:
    | 'Ticket Sale'
    | 'Platform Commission'
    | 'Buyer Service Fee'
    | 'Gateway Fee'
    | 'Refund'
    | 'Settlement'
  description: string
  debit: number
  credit: number
  balance: number
  status: 'Posted' | 'Pending' | 'Reversed'
}

export interface SettlementRecord {
  reference: string
  organiserId: string
  organiserName: string
  eventTitle: string
  amount: number
  period: string
  destination: string
  settlementDate: string
  approvalStatus: 'Pending Review' | 'Approved' | 'Rejected' | 'On Hold'
  paymentStatus: 'Paid' | 'Scheduled' | 'Held' | 'Cancelled'
  history: { date: string; actor: string; note: string }[]
}

export interface RefundRecord {
  reference: string
  orderReference: string
  eventTitle: string
  buyerName: string
  amount: number
  reason: string
  requestDate: string
  approvalStatus: 'Pending Review' | 'Approved' | 'Rejected'
  processingStatus: 'Pending' | 'Processed' | 'Declined'
  history: { date: string; actor: string; note: string }[]
}

export type StaffRole =
  | 'Super Admin'
  | 'Operations Manager'
  | 'Operations Officer'
  | 'Organiser Onboarding Officer'
  | 'Ticketing Officer'
  | 'Finance Officer'
  | 'Event Support Officer'
  | 'Scanner/Gate Supervisor'

export interface StaffMember {
  id: string
  name: string
  email: string
  phone: string
  role: StaffRole
  department: string
  status: 'Active' | 'Inactive' | 'Pending Invitation'
  lastLogin: string
  dateAdded: string
  recentActivity: string[]
}

export type PermissionAction = 'view' | 'create' | 'edit' | 'approve' | 'export' | 'manage'

export interface AuditLogRecord {
  reference: string
  timestamp: string
  actor: string
  role: string
  action: string
  actionType: 'Approval' | 'Create' | 'Update' | 'Financial' | 'Security' | 'Device'
  module: string
  relatedRecord: string
  relatedEvent?: string
  ipOrDevice: string
  outcome: 'Success' | 'Blocked' | 'Failed'
  previousValue?: string
  newValue?: string
  context: string
  isSecurityEvent?: boolean
}

export interface PlatformSettingsState {
  general: {
    platformName: string
    supportEmail: string
    supportPhone: string
    defaultCurrency: 'NGN'
    defaultTimezone: 'Africa/Lagos'
    officeAddress: string
  }
  ticketing: {
    referencePrefix: string
    qrShowHolderName: boolean
    autoSendEmail: boolean
    autoSendSms: boolean
    expiryHoursAfterEnd: number
    cancellationPolicy: string
    defaultAttendeeFields: string[]
  }
  events: {
    requireApprovalBeforePublish: boolean
    defaultEventStatus: 'Draft' | 'Pending Approval'
    categories: string[]
    requirePosterBeforeApproval: boolean
    requireVenueConfirmation: boolean
  }
  financial: {
    platformCommissionPct: number
    buyerServiceFeePct: number
    flatFeeNgn: number
    refundWindowHours: number
    requireDualFinanceApproval: boolean
    settlementHoldDays: number
  }
  notifications: {
    newEventRequests: boolean
    organiserVerification: boolean
    eventApprovals: boolean
    successfulTransactions: boolean
    failedTransactions: boolean
    refundRequests: boolean
    settlementUpdates: boolean
    supportIncidents: boolean
    scannerDeviceAlerts: boolean
  }
  security: {
    sessionTimeoutMinutes: number
    minPasswordLength: number
    requireTwoFactorForAdmins: boolean
    enforceIpAllowlistForFinance: boolean
    activeSessions: { id: string; user: string; device: string; location: string; lastActive: string }[]
  }
}

export type PrincipalType = 'SUPER_ADMIN' | 'ORGANISATION_ACCOUNT' | 'EVENT_ACCOUNT'
export type OrganisationAccountStatus = 'Active' | 'Suspended' | 'Disabled'
export type ReadinessStatus = 'Draft' | 'In Review' | 'Feasible' | 'Conditional' | 'Ready' | 'On Hold'

export type PublicationStatus =
  | 'DRAFT'
  | 'READY_TO_PUBLISH'
  | 'PUBLISHED'
  | 'SALES_OPEN'
  | 'SALES_CLOSED'
  | 'SOLD_OUT'
  | 'CANCELLED'
  | 'UNPUBLISHED'

export type CommandEventStatus =
  | 'Draft'
  | 'Created'
  | 'Setup'
  | 'Pending Publication'
  | 'Published'
  | 'On Sale'
  | 'Sold Out'
  | 'Live'
  | 'Completed'
  | 'Cancelled'
  | 'Archived'

export type EventAccountStatus = 'Invitation Pending' | 'Active' | 'Suspended' | 'Disabled'
export type WorkspaceStatus = 'Setup' | 'Active' | 'Live' | 'Suspended' | 'Archived'
export type EventType = 'Physical' | 'Virtual' | 'Hybrid'
export type EventVisibility = 'Public' | 'Private'

export interface SuperAdminUser {
  id: string
  username: string
  email: string
  fullName: string
  role: 'Platform Owner' | 'Super Admin'
  permissions: string[]
  mustChangePassword: boolean
  passwordHash: string
  twoFactorEnabled: boolean
  sessionVersion?: number
  active?: boolean
  lastLoginAt: string | null
  createdAt: string
  loginHistory: { at: string; ip: string; userAgent: string; outcome: 'Success' | 'Failed' }[]
}

export interface SessionRecord {
  id: string
  tokenHash: string
  principalType: PrincipalType
  principalId: string
  organisationId?: string
  eventId?: string
  createdAt: string
  expiresAt: string
  lastActiveAt: string
  ip: string
  userAgent: string
  rememberMe: boolean
  revokedAt: string | null
}

export interface PasswordResetToken {
  id: string
  tokenHash: string
  principalType: PrincipalType
  principalId: string
  email: string
  createdAt: string
  expiresAt: string
  usedAt: string | null
}

export interface OrganisationSettings {
  timezone: string
  currency: 'NGN'
  defaultServiceFeePct: number
  notifyOnOrder: boolean
  notifyOnDispute: boolean
  notifyOnRefund: boolean
  internalNotes: string
}

/** Client organisation record — owns one internal PASS account and zero or more events. */
export interface Organisation {
  id: string
  orgCode: string // e.g. ORG-2027-001
  name: string
  contactName: string
  email: string
  phone: string
  settings: OrganisationSettings
  createdAt: string
  updatedAt: string
}

/** Organisation-owned account used internally by PASS staff. One org = one account = one dashboard. */
export interface OrganisationAccount {
  id: string
  accountCode: string // e.g. ACC-ORG-2027-001
  organisationId: string
  username: string
  status: OrganisationAccountStatus
  passwordHash: string | null
  sessionVersion?: number
  failedLoginAttempts: number
  lastLoginAt: string | null
  createdAt: string
  loginHistory: { at: string; ip: string; userAgent: string; outcome: 'Success' | 'Failed' }[]
}

/** Designated event-specific contact record (NEVER creates a separate PASS login). */
export interface EventContact {
  name: string
  email: string
  phone: string
  responsibility: string
}

/** Internal client record only — clients have NO accounts, NO logins, NO dashboards. */
export interface ClientRecord {
  id: string
  name: string
  contactName: string
  email: string
  phone: string
  notes: string
  createdAt: string
}

export interface CommandEvent {
  id: string
  eventCode: string // e.g. EVT-2027-001
  slug?: string // permanent public slug e.g. africa-energy-summit-2027
  publicationStatus?: PublicationStatus
  publishedAt?: string | null
  organisationId?: string
  clientId: string
  name: string
  description: string
  category: string
  poster: string
  websiteUrl?: string
  eventType: EventType
  visibility: EventVisibility
  featuredOnHomepage: boolean
  hiddenFromPublic: boolean
  venue: string
  address: string
  city: string
  state: string
  country: string
  locationDetails?: string
  googleMapsUrl?: string
  latitude?: number | null
  longitude?: number | null
  capacity: number
  expectedAttendance?: number
  objectives?: string
  requirements?: string
  operationalRequirements?: string
  feasibilityAssessment?: string
  readinessStatus?: ReadinessStatus
  startAt: string
  endAt: string
  salesOpenAt: string
  salesCloseAt: string
  timezone: string
  status: CommandEventStatus
  operationsContactName: string
  operationsContactEmail: string
  operationsContactPhone: string
  designatedContact?: EventContact
  createdAt: string
  updatedAt: string
}

/** Event-owned account (belongs to ONE event, never to an individual employee). */
export interface EventAccount {
  id: string
  accountCode: string // e.g. ACC-EVT-2027-001
  eventId: string
  loginIdentifier: string // e.g. evt-phbs-2027@ops.pass.ng
  designatedContactName: string
  designatedContactEmail: string
  designatedContactPhone: string
  status: EventAccountStatus
  passwordHash: string | null
  sessionVersion?: number
  failedLoginAttempts: number
  lastLoginAt: string | null
  createdAt: string
  activatedAt: string | null
  loginHistory: { at: string; ip: string; userAgent: string; outcome: 'Success' | 'Failed' }[]
}

export interface EventWorkspace {
  id: string
  eventId: string
  accountId: string
  status: WorkspaceStatus
  ticketingProgressPct: number
  setupChecklist: { id: string; label: string; done: boolean }[]
  lastActivityAt: string
  createdAt: string
}

export interface EventInvitation {
  id: string
  eventId: string
  accountId: string
  tokenHash: string
  /** Dev-only preview link kept strictly for controlled demo display when no SMTP server is configured. */
  devPreviewToken?: string
  sentToEmail: string
  createdAt: string
  expiresAt: string
  usedAt: string | null
  revokedAt: string | null
}

export interface MonitoringVisibility {
  eventDetails: boolean
  ticketSales: boolean
  ticketAvailability: boolean
  eventStatus: boolean
  attendeeStats: boolean
  checkInStats: boolean
  revenue: boolean
}

export interface EventMonitoringToken {
  id: string
  eventId: string
  title: string
  tokenHash: string
  devPreviewToken?: string
  passwordHash: string | null
  visibility: MonitoringVisibility
  expiresAt: string
  revokedAt: string | null
  createdBy: string
  createdAt: string
  viewCount: number
}

export interface TicketTypeRecord {
  id: string
  eventId: string
  name: string
  description?: string
  priceNgn: number
  capacity: number
  sold: number
  reserved?: number
  minPerOrder?: number
  perOrderLimit?: number
  sortOrder?: number
  published?: boolean
  salesOpenAt: string
  salesCloseAt: string
}

export type DisputeStatus = 'Open' | 'Investigating' | 'Resolved' | 'Refunded' | 'Closed'

export interface CommandDispute {
  id: string
  reference: string
  eventId: string
  orderRef?: string
  customerName: string
  customerEmail: string
  subject: string
  description: string
  evidenceNotes: string[]
  status: DisputeStatus
  resolution?: string
  associatedRefundRef?: string
  handledByStaff?: string
  createdAt: string
  updatedAt: string
}

export interface CommandTicket {
  id: string
  ticketCode: string
  qrPayload: string
  eventId: string
  ticketTypeId: string
  ticketTypeName: string
  orderRef: string
  holderName: string
  holderEmail: string
  holderPhone?: string
  attendeeProvided?: boolean
  status: 'Issued' | 'CheckedIn' | 'Cancelled' | 'Refunded' | 'Revoked'
  issuedAt: string
}

export interface CommandGate {
  id: string
  eventId: string
  name: string
  location: string
  active: boolean
  createdAt: string
}

export interface CommandCheckIn {
  id: string
  eventId: string
  ticketId: string
  ticketCode: string
  gateId?: string
  gateName: string
  scannedBy: string
  checkedAt: string
}

export interface WebhookEventRecord {
  id: string
  provider: 'Paystack' | 'Flutterwave'
  eventKey: string
  eventType: string
  reference?: string
  processedAt: string
}

export interface CheckoutAttendeeInput {
  ticketTypeId?: string
  ticketTypeName?: string
  fullName: string
  email: string
  phone: string
}

export interface CommandOrder {
  id: string
  reference: string
  eventId: string
  organisationId?: string
  customerName: string
  customerEmail: string
  customerPhone?: string
  companyName?: string
  companyEmail?: string
  companyPhone?: string
  companyAddress?: string
  attendees?: CheckoutAttendeeInput[]
  quantity: number
  ticketTypeName: string
  subtotalNgn: number
  serviceFeeNgn: number
  gatewayFeeNgn: number
  totalNgn: number
  status: 'Successful' | 'Pending' | 'Failed' | 'Refunded' | 'Abandoned' | 'Expired' | 'Cancelled'
  expiresAt?: string
  emailDeliveryStatus?: 'Sent' | 'Failed' | 'Unconfigured' | 'Pending'
  emailDeliveryReason?: string
  createdAt: string
}

export interface CommandPayment {
  id: string
  transactionRef: string
  orderRef: string
  eventId: string
  customerName: string
  amountNgn: number
  provider: 'Paystack' | 'Flutterwave'
  method: 'Card' | 'Bank Transfer' | 'USSD' | 'Wallet'
  status: 'Successful' | 'Pending' | 'Failed' | 'Refunded' | 'Disputed'
  providerRef: string
  webhookStatus: 'Verified' | 'Pending' | 'Failed'
  idempotencyKey: string
  createdAt: string
}

export interface CommandRefund {
  id: string
  reference: string
  orderRef: string
  eventId: string
  customerName: string
  amountNgn: number
  reason: string
  status: 'Pending Review' | 'Approved' | 'Rejected' | 'Processed'
  createdAt: string
}

export interface CommandAttendee {
  id: string
  eventId: string
  name: string
  email: string
  phone: string
  ticketCode: string
  ticketType: string
  checkedIn: boolean
  checkedInAt: string | null
  gateName: string | null
}

export interface CommandSettlement {
  id: string
  reference: string
  eventId: string
  grossSalesNgn: number
  serviceFeeNgn: number
  gatewayFeeNgn: number
  refundsNgn: number
  netPayableNgn: number
  status: 'Review' | 'Prepared' | 'Approved' | 'Paid' | 'On Hold'
  externalPaymentRef: string | null
  proofOfPaymentFile: string | null
  periodLabel: string
  updatedAt: string
  history: { at: string; actor: string; note: string }[]
}

export type EnquiryStatus =
  | 'New'
  | 'Contacted'
  | 'Discussion'
  | 'Proposal Sent'
  | 'Negotiation'
  | 'Converted'
  | 'Declined'

export interface CommandEnquiry {
  id: string
  reference: string
  clientName: string
  organisation: string
  email: string
  phone: string
  proposedEvent: string
  eventDate: string
  eventLocation: string
  estimatedAttendance: number
  category: string
  requirements: string
  internalNotes: string[]
  status: EnquiryStatus
  convertedEventId: string | null
  createdAt: string
  history: { at: string; actor: string; note: string }[]
}

export interface PublicPlatformConfig {
  featuredEventIds: string[]
  announcementText: string
  announcementActive: boolean
  banners: { id: string; title: string; subtitle: string; active: boolean; ctaLabel: string }[]
  categories: string[]
  homepageSections: { id: string; label: string; enabled: boolean }[]
}

export interface CommandAuditLog {
  id: string
  reference: string
  actor: string
  actorType: PrincipalType | 'SYSTEM'
  performedByStaff?: string
  action: string
  resource: string
  eventId?: string
  beforeValue?: string
  afterValue?: string
  ip: string
  userAgent: string
  outcome: 'Success' | 'Failed' | 'Blocked'
  timestamp: string
}

export interface CommandNotification {
  id: string
  title: string
  body: string
  read: boolean
  createdAt: string
  href?: string
}

export interface CommandPlatformSettings {
  general: {
    platformName: string
    supportEmail: string
    supportPhone: string
    currency: 'NGN'
    timezone: 'Africa/Lagos'
  }
  businessRules: {
    serviceFeePct: number
    flatTicketingFeeNgn: number
    refundPolicySummary: string
    settlementWindowDays: number
    termsSummary: string
  }
  notifications: {
    emailTemplateWelcome: string
    smsTemplateTicket: string
    notifyOnNewEnquiry: boolean
    notifyOnPaymentFailure: boolean
    notifyOnSettlementReview: boolean
    notifyOnSecurityAlert: boolean
  }
  integrations: {
    paystackMode: 'Test' | 'Live'
    paystackPublicKeyPreview: string
    flutterwaveReady: boolean
    emailProvider: string
    smsProvider: string
    mapsProvider: string
    analyticsProvider: string
  }
  security: {
    minPasswordLength: number
    sessionExpiryHours: number
    rememberMeDays: number
    requireTwoFactorForSuperAdmin: boolean
    maxFailedLoginsBeforeLock: number
  }
}

export interface SystemHealthService {
  id: string
  name: string
  status: 'Operational' | 'Degraded' | 'Outage'
  latencyMs: number
  detail: string
  lastChecked: string
}

export interface PassCommandDatabase {
  superAdminUsers: SuperAdminUser[]
  sessions: SessionRecord[]
  passwordResetTokens: PasswordResetToken[]
  organisations?: Organisation[]
  organisationAccounts?: OrganisationAccount[]
  clientRecords: ClientRecord[]
  events: CommandEvent[]
  eventAccounts: EventAccount[]
  eventWorkspaces: EventWorkspace[]
  eventInvitations: EventInvitation[]
  eventMonitoringTokens: EventMonitoringToken[]
  ticketTypes: TicketTypeRecord[]
  tickets?: CommandTicket[]
  gates?: CommandGate[]
  checkIns?: CommandCheckIn[]
  disputes?: CommandDispute[]
  webhookEvents?: WebhookEventRecord[]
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

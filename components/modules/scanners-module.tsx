'use client'

import { useMemo, useState } from 'react'
import {
  BatteryCharging,
  CheckCircle2,
  HardDriveDownload,
  ScanLine,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { toast } from 'sonner'
import { usePassOps } from '@/components/providers/pass-ops-provider'
import { Panel, PanelHeader, StatusPill, type StatusTone } from '@/components/dashboard/panel'
import {
  DetailKv,
  FilterSelect,
  FormField,
  KpiGrid,
  OpsPageHeader,
  SearchField,
  fieldInputClass,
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
import { formatNumber } from '@/lib/format'
import type { ScannerDevice } from '@/lib/ops-types'

function deviceTone(status: ScannerDevice['status']): StatusTone {
  switch (status) {
    case 'Online':
      return 'success'
    case 'Offline':
      return 'warning'
    case 'Unassigned':
      return 'neutral'
  }
}

export function ScannersModule() {
  const { scanners, setScanners, events, appendAuditLog } = usePassOps()

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [assignDevice, setAssignDevice] = useState<ScannerDevice | null>(null)
  const [assignEventId, setAssignEventId] = useState(events[0]?.id ?? '')
  const [assignGate, setAssignGate] = useState('Gate A · General Entry')
  const [assignOperator, setAssignOperator] = useState('Tobi Alabi')

  const kpis = useMemo(() => {
    const online = scanners.filter((s) => s.status === 'Online').length
    const unassigned = scanners.filter((s) => s.status === 'Unassigned').length
    const scans = scanners.reduce((acc, s) => acc + s.scansToday, 0)
    const blocked = scanners.reduce((acc, s) => acc + s.duplicateBlocked, 0)

    return [
      { id: 'total', label: 'Fleet devices', value: formatNumber(scanners.length), icon: ScanLine },
      { id: 'online', label: 'Online at gates', value: formatNumber(online), accent: 'success' as const, icon: Wifi },
      { id: 'unassigned', label: 'Unassigned depot', value: formatNumber(unassigned), accent: 'warning' as const, icon: WifiOff },
      { id: 'scans', label: 'Scans logged today', value: formatNumber(scans), accent: 'lime' as const, icon: CheckCircle2 },
      { id: 'dups', label: 'Duplicates blocked', value: formatNumber(blocked), accent: 'error' as const, icon: ShieldAlert },
    ]
  }, [scanners])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return scanners.filter((s) => {
      if (statusFilter !== 'All' && s.status !== statusFilter) return false
      if (!q) return true
      return (
        s.id.toLowerCase().includes(q) ||
        s.label.toLowerCase().includes(q) ||
        (s.assignedEventTitle ?? '').toLowerCase().includes(q) ||
        (s.gateName ?? '').toLowerCase().includes(q)
      )
    })
  }, [scanners, query, statusFilter])

  function submitAssignment(e: React.FormEvent) {
    e.preventDefault()
    if (!assignDevice) return
    const targetEvent = events.find((ev) => ev.id === assignEventId)
    if (!targetEvent) return

    setScanners((prev) =>
      prev.map((s) =>
        s.id === assignDevice.id
          ? {
              ...s,
              assignedEventId: targetEvent.id,
              assignedEventTitle: targetEvent.title,
              gateName: assignGate.trim() || 'Main Gate',
              operatorName: assignOperator.trim() || 'Gate Staff',
              status: 'Online',
              offlinePackageReady: true,
              lastSync: 'Just now',
            }
          : s,
      ),
    )

    appendAuditLog({
      actor: 'Tobi Alabi',
      role: 'Scanner/Gate Supervisor',
      action: `Assigned ${assignDevice.id} to ${assignGate}`,
      actionType: 'Device',
      module: 'Scanners & Gates',
      relatedRecord: assignDevice.id,
      relatedEvent: targetEvent.title,
      ipOrDevice: 'PASS Ops Web',
      outcome: 'Success',
      context: `Operator: ${assignOperator}`,
    })
    toast.success(`Assigned ${assignDevice.id} to ${targetEvent.title}`)
    setAssignDevice(null)
  }

  function stageOfflineBundle(device: ScannerDevice) {
    setScanners((prev) =>
      prev.map((s) => (s.id === device.id ? { ...s, offlinePackageReady: true, lastSync: 'Synced just now' } : s)),
    )
    toast.success(`Offline QR manifest synced to ${device.id}`)
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Event Operations · Access Hardware"
        title="Scanners & Gates"
        description="Assign PASS Scan terminals to event gates, stage offline credential bundles, and monitor live entry telemetry."
      />

      <KpiGrid items={kpis} columns={5} />

      <Panel>
        <PanelHeader
          icon={ScanLine}
          title="Scanner Device Fleet"
          description="Devices connected with PASS Scan credential verification"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SearchField value={query} onChange={setQuery} placeholder="Device ID, gate, event…" className="w-56" />
              <FilterSelect
                label="Device status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: 'All', label: 'All statuses' },
                  { value: 'Online', label: 'Online' },
                  { value: 'Offline', label: 'Offline' },
                  { value: 'Unassigned', label: 'Unassigned' },
                ]}
              />
            </div>
          }
        />

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-[13px]">
            <thead>
              <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                <th className="px-5 py-2.5 font-medium">Device</th>
                <th className="px-3 py-2.5 font-medium">Assigned Event</th>
                <th className="px-3 py-2.5 font-medium">Gate & Operator</th>
                <th className="px-3 py-2.5 font-medium">Offline Manifest</th>
                <th className="px-3 py-2.5 text-right font-medium">Scans / Blocked</th>
                <th className="px-3 py-2.5 text-right font-medium">Battery</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-b border-border last:border-0 hover:bg-tonal">
                  <td className="px-5 py-3">
                    <span className="font-mono text-xs font-bold text-foreground">{s.id}</span>
                    <span className="block text-xs text-muted-foreground">{s.model}</span>
                  </td>
                  <td className="px-3 py-3">{s.assignedEventTitle ?? <span className="text-subtle">Unassigned</span>}</td>
                  <td className="px-3 py-3">
                    <span className="block text-foreground">{s.gateName ?? '—'}</span>
                    <span className="block text-xs text-muted-foreground">{s.operatorName ?? 'Depot inventory'}</span>
                  </td>
                  <td className="px-3 py-3">
                    <StatusPill tone={s.offlinePackageReady ? 'lime' : 'neutral'}>
                      {s.offlinePackageReady ? 'Offline Ready' : 'Not Staged'}
                    </StatusPill>
                  </td>
                  <td className="px-3 py-3 text-right tabular">
                    <span className="font-display font-bold">{formatNumber(s.scansToday)}</span>{' '}
                    <span className="text-xs text-error">/ {s.duplicateBlocked}</span>
                  </td>
                  <td className="px-3 py-3 text-right tabular">
                    <span className="inline-flex items-center gap-1 text-xs">
                      <BatteryCharging className="size-3.5 text-muted-foreground" /> {s.batteryPct}%
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <StatusPill tone={deviceTone(s.status)} dot>{s.status}</StatusPill>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => stageOfflineBundle(s)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-semibold hover:bg-tonal"
                      >
                        <HardDriveDownload className="size-3.5" /> Sync
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAssignDevice(s)
                          setAssignEventId(s.assignedEventId ?? events[0]?.id ?? '')
                          setAssignGate(s.gateName ?? 'Gate A · General Entry')
                          setAssignOperator(s.operatorName ?? 'Tobi Alabi')
                        }}
                        className="inline-flex h-8 items-center rounded-lg bg-lime px-3 text-xs font-semibold text-on-lime hover:bg-lime/85"
                      >
                        {s.status === 'Unassigned' ? 'Assign' : 'Reassign'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Dialog open={!!assignDevice} onOpenChange={(o) => !o && setAssignDevice(null)}>
        <DialogContent className="max-w-md">
          {assignDevice && (
            <>
              <DialogHeader>
                <DialogTitle>Assign {assignDevice.id}</DialogTitle>
                <DialogDescription>{assignDevice.label} ({assignDevice.model})</DialogDescription>
              </DialogHeader>
              <form onSubmit={submitAssignment}>
                <DialogBody className="flex flex-col gap-3.5">
                  <dl className="grid grid-cols-2 gap-2.5">
                    <DetailKv label="Battery" value={`${assignDevice.batteryPct}%`} />
                    <DetailKv label="Last Sync" value={assignDevice.lastSync} />
                  </dl>
                  <FormField label="Target Event" required>
                    <select value={assignEventId} onChange={(e) => setAssignEventId(e.target.value)} className={fieldInputClass}>
                      {events.map((ev) => (
                        <option key={ev.id} value={ev.id}>{ev.title}</option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label="Gate Name" required>
                    <input type="text" value={assignGate} onChange={(e) => setAssignGate(e.target.value)} className={fieldInputClass} />
                  </FormField>
                  <FormField label="Gate Operator" required>
                    <input type="text" value={assignOperator} onChange={(e) => setAssignOperator(e.target.value)} className={fieldInputClass} />
                  </FormField>
                </DialogBody>
                <DialogFooter>
                  <button type="button" onClick={() => setAssignDevice(null)} className="h-9 rounded-lg border border-border px-3.5 text-xs font-medium">Cancel</button>
                  <button type="submit" className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime hover:bg-lime/85">Save Assignment</button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

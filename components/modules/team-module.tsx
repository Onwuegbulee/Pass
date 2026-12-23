'use client'

import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Mail,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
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
import { permissionModules, roleNames } from '@/lib/ops-data'
import { formatNumber } from '@/lib/format'
import type { PermissionAction, StaffMember, StaffRole } from '@/lib/ops-types'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 7
const ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'approve', 'export', 'manage']

function staffTone(status: StaffMember['status']): StatusTone {
  switch (status) {
    case 'Active':
      return 'success'
    case 'Pending Invitation':
      return 'warning'
    case 'Inactive':
      return 'error'
  }
}

export function TeamModule() {
  const { staff, setStaff, rolePermissions, setRolePermissions, appendAuditLog } = usePassOps()

  const [tab, setTab] = useState<'directory' | 'matrix'>('directory')
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [page, setPage] = useState(0)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [matrixRole, setMatrixRole] = useState<StaffRole>('Operations Manager')

  const [inviteOpen, setInviteOpen] = useState(false)
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null)
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'Operations Officer' as StaffRole,
    department: 'Operations',
  })

  const [confirmSensitive, setConfirmSensitive] = useState<{
    title: string
    description: string
    tone: 'warning' | 'danger' | 'lime'
    onApply: () => void
  } | null>(null)

  const selected = useMemo(
    () => staff.find((s) => s.id === selectedId) ?? null,
    [staff, selectedId],
  )

  const kpis = useMemo(() => {
    const active = staff.filter((s) => s.status === 'Active').length
    const inactive = staff.filter((s) => s.status === 'Inactive').length
    const pending = staff.filter((s) => s.status === 'Pending Invitation').length
    const rolesUsed = new Set(staff.map((s) => s.role)).size

    return [
      { id: 'total', label: 'Total staff', value: formatNumber(staff.length), icon: Users },
      { id: 'active', label: 'Active staff', value: formatNumber(active), accent: 'success' as const, icon: UserCheck },
      { id: 'inactive', label: 'Inactive staff', value: formatNumber(inactive), accent: 'error' as const, icon: UserX },
      { id: 'pending', label: 'Pending invitations', value: formatNumber(pending), accent: 'warning' as const, icon: Mail },
      { id: 'roles', label: 'Roles represented', value: formatNumber(rolesUsed), accent: 'lime' as const, icon: ShieldCheck },
    ]
  }, [staff])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return staff.filter((s) => {
      if (roleFilter !== 'All' && s.role !== roleFilter) return false
      if (statusFilter !== 'All' && s.status !== statusFilter) return false
      if (!q) return true
      return (
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q)
      )
    })
  }, [staff, query, roleFilter, statusFilter])

  const paged = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  function openInvite() {
    setEditingMember(null)
    setForm({ name: '', email: '', phone: '', role: 'Operations Officer', department: 'Operations' })
    setInviteOpen(true)
  }

  function openEdit(member: StaffMember) {
    setEditingMember(member)
    setForm({
      name: member.name,
      email: member.email,
      phone: member.phone,
      role: member.role,
      department: member.department,
    })
    setInviteOpen(true)
  }

  function submitStaffForm(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim() || !form.email.trim()) {
      toast.error('Staff name and email are required')
      return
    }
    const grantsPrivileged =
      form.role === 'Super Admin' || form.role === 'Finance Officer' || form.role === 'Operations Manager'

    const executeSave = () => {
      if (editingMember) {
        setStaff((prev) =>
          prev.map((m) =>
            m.id === editingMember.id
              ? {
                  ...m,
                  name: form.name.trim(),
                  email: form.email.trim(),
                  phone: form.phone.trim(),
                  role: form.role,
                  department: form.department.trim(),
                }
              : m,
          ),
        )
        appendAuditLog({
          actor: 'Daniel Onwuegbule',
          role: 'Operations Manager',
          action: `Updated staff profile & role (${form.role})`,
          actionType: 'Security',
          module: 'Team',
          relatedRecord: form.name.trim(),
          ipOrDevice: 'PASS Ops Web',
          outcome: 'Success',
          previousValue: editingMember.role,
          newValue: form.role,
          context: 'Staff role/profile updated in frontend permissions view.',
          isSecurityEvent: true,
        })
        toast.success('Staff member updated')
      } else {
        const created: StaffMember = {
          id: `st-${Date.now()}`,
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || '+234 803 000 0000',
          role: form.role,
          department: form.department.trim(),
          status: 'Pending Invitation',
          lastLogin: 'Never',
          dateAdded: '23 Dec 2026',
          recentActivity: ['Invitation sent 23 Dec 2026'],
        }
        setStaff((prev) => [created, ...prev])
        appendAuditLog({
          actor: 'Daniel Onwuegbule',
          role: 'Operations Manager',
          action: `Invited staff member (${form.role})`,
          actionType: 'Security',
          module: 'Team',
          relatedRecord: created.email,
          ipOrDevice: 'PASS Ops Web',
          outcome: 'Success',
          context: 'Invitation created (frontend demonstration).',
          isSecurityEvent: true,
        })
        toast.success('Staff invitation queued', { description: created.email })
      }
      setInviteOpen(false)
    }

    if (grantsPrivileged && (!editingMember || editingMember.role !== form.role)) {
      setConfirmSensitive({
        title: `Grant ${form.role} privileges to ${form.name.trim()}?`,
        description:
          'Warning: This role grants financial, administrative, or operational approval permissions across PASS Operations.',
        tone: 'warning',
        onApply: executeSave,
      })
      return
    }
    executeSave()
  }

  function togglePermission(role: StaffRole, mod: string, action: PermissionAction) {
    const current = rolePermissions[role]?.[mod] ?? []
    const adding = !current.includes(action)
    const isSensitive =
      mod === 'Finance' ||
      mod === 'Team' ||
      mod === 'Settings' ||
      action === 'approve' ||
      action === 'manage'

    const applyToggle = () => {
      setRolePermissions((prev) => {
        const prevActions = prev[role]?.[mod] ?? []
        const nextActions = adding
          ? [...prevActions, action]
          : prevActions.filter((a) => a !== action)
        return {
          ...prev,
          [role]: {
            ...prev[role],
            [mod]: nextActions,
          },
        }
      })
      appendAuditLog({
        actor: 'Kemi Adebisi',
        role: 'Super Admin',
        action: `${adding ? 'Granted' : 'Revoked'} ${role} ${mod}:${action}`,
        actionType: 'Security',
        module: 'Team',
        relatedRecord: `${role} · ${mod}`,
        ipOrDevice: 'PASS Ops Web',
        outcome: 'Success',
        context: 'Permission matrix updated in frontend governance workspace.',
        isSecurityEvent: true,
      })
      toast.success(`${adding ? 'Granted' : 'Revoked'} ${mod} → ${action}`)
    }

    if (isSensitive && adding) {
      setConfirmSensitive({
        title: `Grant ${mod}:${action} to ${role}?`,
        description:
          'Warning: Granting approval, financial, administrative, or configuration permissions increases operational risk.',
        tone: 'warning',
        onApply: applyToggle,
      })
      return
    }
    applyToggle()
  }

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <OpsPageHeader
        eyebrow="Administration · Access Governance"
        title="Team & Permissions"
        description="Manage internal PASS staff accounts, role assignments, and module-level permission boundaries."
        actions={
          <button
            type="button"
            onClick={openInvite}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-lime px-3.5 text-[13px] font-semibold text-on-lime hover:bg-lime/85"
          >
            <Plus className="size-4" />
            Invite staff member
          </button>
        }
      />

      <KpiGrid items={kpis} columns={5} />

      <Panel>
        <div className="px-5 pt-2">
          <SectionTabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'directory', label: 'Staff Directory', badge: staff.length },
              { id: 'matrix', label: 'Role & Permission Matrix', badge: roleNames.length },
            ]}
          />
        </div>

        {tab === 'directory' ? (
          <>
            <PanelHeader
              icon={Users}
              title="Internal Staff"
              description="Least-privilege role assignments across Operations, Finance, Support, and Field Gates"
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <SearchField
                    value={query}
                    onChange={(v) => {
                      setQuery(v)
                      setPage(0)
                    }}
                    placeholder="Name, email, department…"
                    className="w-56"
                  />
                  <FilterSelect
                    label="Role"
                    value={roleFilter}
                    onChange={(v) => {
                      setRoleFilter(v)
                      setPage(0)
                    }}
                    options={[
                      { value: 'All', label: 'All roles' },
                      ...roleNames.map((r) => ({ value: r, label: r })),
                    ]}
                  />
                  <FilterSelect
                    label="Status"
                    value={statusFilter}
                    onChange={(v) => {
                      setStatusFilter(v)
                      setPage(0)
                    }}
                    options={[
                      { value: 'All', label: 'All statuses' },
                      { value: 'Active', label: 'Active' },
                      { value: 'Pending Invitation', label: 'Pending Invitation' },
                      { value: 'Inactive', label: 'Inactive' },
                    ]}
                  />
                </div>
              }
            />

            <div className="mt-4 overflow-x-auto">
              {paged.length === 0 ? (
                <EmptyState icon={Users} title="No staff members found" description="Reset search or filters." />
              ) : (
                <table className="w-full min-w-[980px] text-left text-[13px]">
                  <thead>
                    <tr className="border-y border-border text-[11px] uppercase tracking-[0.08em] text-subtle">
                      <th className="px-5 py-2.5 font-medium">Staff Member</th>
                      <th className="px-3 py-2.5 font-medium">Phone</th>
                      <th className="px-3 py-2.5 font-medium">Assigned Role</th>
                      <th className="px-3 py-2.5 font-medium">Department</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-3 py-2.5 font-medium">Last Login</th>
                      <th className="px-3 py-2.5 font-medium">Added</th>
                      <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.map((m) => (
                      <tr
                        key={m.id}
                        onClick={() => setSelectedId(m.id)}
                        className="cursor-pointer border-b border-border last:border-0 hover:bg-tonal"
                      >
                        <td className="px-5 py-3">
                          <span className="block font-medium text-foreground">{m.name}</span>
                          <span className="block text-xs text-muted-foreground">{m.email}</span>
                        </td>
                        <td className="px-3 py-3 text-xs text-muted-foreground tabular">{m.phone}</td>
                        <td className="px-3 py-3">
                          <StatusPill tone={m.role === 'Super Admin' ? 'lime' : 'neutral'}>{m.role}</StatusPill>
                        </td>
                        <td className="px-3 py-3 text-muted-foreground">{m.department}</td>
                        <td className="px-3 py-3"><StatusPill tone={staffTone(m.status)} dot>{m.status}</StatusPill></td>
                        <td className="px-3 py-3 text-xs text-muted-foreground">{m.lastLogin}</td>
                        <td className="px-3 py-3 text-xs text-subtle">{m.dateAdded}</td>
                        <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:bg-tonal">
                              <MoreHorizontal className="size-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuItem onClick={() => setSelectedId(m.id)}><Eye /> View profile</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openEdit(m)}><Pencil /> Edit / assign role</DropdownMenuItem>
                              {m.status === 'Pending Invitation' && (
                                <DropdownMenuItem onClick={() => toast.success('Invitation re-sent', { description: m.email })}>
                                  <Mail /> Resend invitation
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              {m.status === 'Active' ? (
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() =>
                                    setConfirmSensitive({
                                      title: `Deactivate ${m.name}?`,
                                      description: 'Deactivating revokes access across PASS Operations immediately.',
                                      tone: 'danger',
                                      onApply: () => {
                                        setStaff((prev) =>
                                          prev.map((x) => (x.id === m.id ? { ...x, status: 'Inactive' } : x)),
                                        )
                                        toast.success(`${m.name} deactivated`)
                                      },
                                    })
                                  }
                                >
                                  <ShieldAlert /> Deactivate account
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  onClick={() =>
                                    setConfirmSensitive({
                                      title: `Reactivate ${m.name}?`,
                                      description: 'Restores account access under the assigned role.',
                                      tone: 'lime',
                                      onApply: () => {
                                        setStaff((prev) =>
                                          prev.map((x) => (x.id === m.id ? { ...x, status: 'Active' } : x)),
                                        )
                                        toast.success(`${m.name} reactivated`)
                                      },
                                    })
                                  }
                                >
                                  <RefreshCw /> Reactivate account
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
          </>
        ) : (
          <div className="p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-bold">Role & Module Permission Matrix</h2>
                <p className="text-xs text-muted-foreground">
                  Frontend permission blueprint — server-side enforcement happens in the NestJS RBAC guard layer.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {roleNames.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setMatrixRole(r)}
                    className={cn(
                      'rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors',
                      matrixRole === r ? 'bg-lime text-on-lime' : 'border border-border bg-tonal text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
              <AlertTriangle className="size-4 shrink-0" />
              <span>
                Editing <strong className="font-semibold">{matrixRole}</strong>: granting <code className="font-mono">approve</code>, <code className="font-mono">manage</code>, or access to Finance/Team/Settings requires confirmation.
              </span>
            </div>

            <div className="mt-4 overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[680px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-border bg-tonal/50 text-[11px] uppercase tracking-[0.08em] text-subtle">
                    <th className="px-4 py-2.5 font-medium">Module</th>
                    {ACTIONS.map((a) => (
                      <th key={a} className="px-3 py-2.5 text-center font-medium">{a}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {permissionModules.map((mod) => {
                    const activeActions = rolePermissions[matrixRole]?.[mod] ?? []
                    return (
                      <tr key={mod} className="border-b border-border last:border-0 hover:bg-tonal/40">
                        <td className="px-4 py-2.5 font-medium">{mod}</td>
                        {ACTIONS.map((act) => {
                          const checked = activeActions.includes(act)
                          return (
                            <td key={act} className="px-3 py-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={matrixRole === 'Super Admin'}
                                onChange={() => togglePermission(matrixRole, mod, act)}
                                aria-label={`${matrixRole} ${mod} ${act}`}
                                className="size-4 accent-[#C8F53C]"
                              />
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Panel>

      {/* Staff Profile Drawer */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelectedId(null)}>
        <DialogContent variant="drawer">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <StatusPill tone={staffTone(selected.status)} dot>{selected.status}</StatusPill>
                  <StatusPill tone="neutral">{selected.role}</StatusPill>
                </div>
                <DialogTitle className="mt-2">{selected.name}</DialogTitle>
                <DialogDescription>{selected.department} · Added {selected.dateAdded}</DialogDescription>
              </DialogHeader>
              <DialogBody className="flex flex-col gap-5">
                <dl className="grid gap-3 sm:grid-cols-2">
                  <DetailKv label="Email" value={selected.email} />
                  <DetailKv label="Phone" value={selected.phone} />
                  <DetailKv label="Assigned Role" value={selected.role} />
                  <DetailKv label="Last Login" value={selected.lastLogin} />
                </dl>

                <div className="rounded-xl border border-border p-4">
                  <p className="font-display text-sm font-bold">Permissions Summary ({selected.role})</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {permissionModules.map((mod) => {
                      const acts = rolePermissions[selected.role]?.[mod] ?? []
                      return (
                        <div key={mod} className="flex items-center justify-between rounded-lg border border-border bg-tonal/40 px-3 py-2 text-xs">
                          <span className="font-medium">{mod}</span>
                          <span className={acts.length ? 'text-brand-ink font-semibold' : 'text-subtle'}>
                            {acts.length ? acts.join(', ') : 'No access'}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-border p-4">
                  <p className="font-display text-sm font-bold">Recent Login & Operational Activity</p>
                  <ul className="mt-2.5 flex flex-col gap-1.5 text-xs text-muted-foreground">
                    {selected.recentActivity.map((act, i) => (
                      <li key={i} className="rounded-lg bg-tonal px-3 py-2">{act}</li>
                    ))}
                  </ul>
                </div>
              </DialogBody>
              <DialogFooter>
                <button
                  type="button"
                  onClick={() => openEdit(selected)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime"
                >
                  <Pencil className="size-3.5" /> Edit profile & role
                </button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Invite / Edit Staff Modal */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingMember ? 'Edit Staff Member' : 'Invite Staff Member'}</DialogTitle>
            <DialogDescription>Assign role-based permissions carefully before granting access.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitStaffForm}>
            <DialogBody className="grid gap-3.5">
              <FormField label="Full name" required>
                <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={fieldInputClass} />
              </FormField>
              <FormField label="Work email" required>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@pass.ng" className={fieldInputClass} />
              </FormField>
              <FormField label="Phone number">
                <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={fieldInputClass} />
              </FormField>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Assigned role" required>
                  <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })} className={fieldInputClass}>
                    {roleNames.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </FormField>
                <FormField label="Department" required>
                  <input type="text" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className={fieldInputClass} />
                </FormField>
              </div>
            </DialogBody>
            <DialogFooter>
              <button type="button" onClick={() => setInviteOpen(false)} className="h-9 rounded-lg border border-border px-3.5 text-xs font-medium">Cancel</button>
              <button type="submit" className="h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">
                {editingMember ? 'Save changes' : 'Send invitation'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!confirmSensitive}
        onOpenChange={(o) => !o && setConfirmSensitive(null)}
        title={confirmSensitive?.title ?? 'Confirm permission change'}
        description={confirmSensitive?.description ?? ''}
        tone={confirmSensitive?.tone ?? 'warning'}
        confirmLabel="Confirm Change"
        onConfirm={() => confirmSensitive?.onApply()}
      />
    </div>
  )
}

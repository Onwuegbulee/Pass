'use client'

import { useState } from 'react'
import { Globe, Save } from 'lucide-react'
import { toast } from 'sonner'
import { Panel, PanelHeader, StatusPill } from '@/components/dashboard/panel'
import { FormField, OpsPageHeader, fieldInputClass } from '@/components/ops/ops-primitives'
import { useCommand } from './command-provider'

export function CommandPublicPlatform() {
  const { data, refresh } = useCommand()
  const [announcement, setAnnouncement] = useState(data?.publicPlatform.announcementText ?? '')
  const [announcementActive, setAnnouncementActive] = useState(data?.publicPlatform.announcementActive ?? true)

  if (!data) return null

  async function saveAnnouncement() {
    if (!data) return
    const res = await fetch('/api/command/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        publicPlatform: {
          ...data.publicPlatform,
          announcementText: announcement,
          announcementActive,
        },
      }),
    })
    if (res.ok) {
      toast.success('Public platform settings saved')
      await refresh()
    }
  }

  async function toggleEventVisibility(eventId: string, field: 'featuredOnHomepage' | 'hiddenFromPublic', value: boolean) {
    const res = await fetch(`/api/command/events/${eventId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: value }),
    })
    if (res.ok) {
      toast.success('Event visibility updated')
      await refresh()
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <OpsPageHeader
        eyebrow="PASS Command · Storefront Moderation"
        title="Public Platform"
        description="Control featured events, homepage announcements, sections, categories, and Super Admin visibility overrides for PASS Tickets."
      />

      <Panel className="p-5">
        <PanelHeader icon={Globe} title="Homepage Announcement Banner" className="px-0 pt-0" />
        <div className="mt-4 flex flex-col gap-3">
          <FormField label="Announcement copy">
            <input type="text" value={announcement} onChange={(e) => setAnnouncement(e.target.value)} className={fieldInputClass} />
          </FormField>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={announcementActive} onChange={(e) => setAnnouncementActive(e.target.checked)} className="size-4 accent-[#4D6300]" />
              Show announcement publicly
            </label>
            <button type="button" onClick={saveAnnouncement} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">
              <Save className="size-3.5" /> Save Banner
            </button>
          </div>
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Event Visibility & Override Controls" description="Super Admin can feature, hide, or unpublish any event across PASS Tickets" />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-y border-border text-[11px] uppercase tracking-wider text-subtle">
                <th className="px-5 py-2.5">Event</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Visibility</th>
                <th className="px-3 py-2.5">Featured</th>
                <th className="px-5 py-2.5 text-right">Override Hidden</th>
              </tr>
            </thead>
            <tbody>
              {data.events.map((ev) => (
                <tr key={ev.id} className="border-b border-border last:border-0">
                  <td className="px-5 py-3 font-medium">{ev.name}</td>
                  <td className="px-3 py-3"><StatusPill tone="neutral">{ev.status}</StatusPill></td>
                  <td className="px-3 py-3">{ev.visibility}</td>
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={ev.featuredOnHomepage}
                      onChange={(e) => toggleEventVisibility(ev.id, 'featuredOnHomepage', e.target.checked)}
                      className="size-4 accent-[#4D6300]"
                    />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleEventVisibility(ev.id, 'hiddenFromPublic', !ev.hiddenFromPublic)}
                      className="rounded-md border border-border px-2.5 py-1 font-semibold hover:bg-tonal"
                    >
                      {ev.hiddenFromPublic ? 'Restore Public' : 'Hide Event'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}

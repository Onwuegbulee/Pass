import { BadgeCheck, CirclePlus, History, PenLine, Undo2, Wallet, ScanLine } from 'lucide-react'
import { cn } from '@/lib/utils'
import { activities } from '@/lib/data'
import type { Activity } from '@/lib/types'
import { Panel, PanelHeader } from './panel'

const kindIcon: Record<Activity['kind'], typeof History> = {
  approval: BadgeCheck,
  create: CirclePlus,
  update: PenLine,
  payment: Wallet,
  refund: Undo2,
  device: ScanLine,
}

export function ActivityFeed() {
  return (
    <Panel aria-labelledby="activity-heading" className="flex flex-col">
      <PanelHeader
        id="activity-heading"
        icon={History}
        title="Activity Log"
        description="Operational changes by your team"
      />
      <ol className="relative flex flex-col px-5 pb-5 pt-4">
        {activities.map((a, i) => {
          const Icon = kindIcon[a.kind]
          const last = i === activities.length - 1
          return (
            <li key={a.id} className="relative flex gap-3 pb-5 last:pb-0">
              {!last && (
                <span aria-hidden="true" className="absolute left-[13px] top-8 bottom-1 w-px bg-border/60" />
              )}
              <span
                className={cn(
                  'relative flex size-7 shrink-0 items-center justify-center rounded-full border',
                  a.kind === 'payment'
                    ? 'border-brand/40 bg-lime/20 dark:bg-lime/12 text-brand-ink'
                    : 'border-border bg-tonal text-muted-foreground',
                )}
              >
                <Icon className="size-3.5" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-[13px] leading-relaxed text-muted-foreground text-pretty">
                  <span className="font-medium text-foreground">{a.actor}</span> {a.action}{' '}
                  <span className="font-medium text-foreground">{a.target}</span>
                </p>
                <p className="mt-0.5 flex flex-wrap gap-x-1.5 text-[11px] text-subtle">
                  <time>{a.time}</time>
                  {a.event && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{a.event}</span>
                    </>
                  )}
                </p>
              </div>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

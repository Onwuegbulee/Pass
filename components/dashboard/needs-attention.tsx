'use client'

import { useState } from 'react'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { attentionItems } from '@/lib/data'
import type { AttentionPriority } from '@/lib/types'
import { Panel, PanelHeader } from './panel'

const priorityStyle: Record<AttentionPriority, { label: string; dot: string; text: string }> = {
  high: { label: 'High', dot: 'bg-error', text: 'text-error' },
  medium: { label: 'Medium', dot: 'bg-warning', text: 'text-warning' },
  low: { label: 'Low', dot: 'bg-muted-foreground', text: 'text-muted-foreground' },
}

export function NeedsAttention() {
  const [items, setItems] = useState(attentionItems)
  const total = items.reduce((s, i) => s + i.count, 0)

  function resolve(id: string, title: string) {
    setItems((prev) => prev.filter((i) => i.id !== id))
    toast.success('Moved to your queue', { description: title })
  }

  return (
    <Panel aria-labelledby="attention-heading" className="flex flex-col">
      <PanelHeader
        id="attention-heading"
        icon={CircleAlert}
        title="Needs Attention"
        description={total ? `${total} items across ${items.length} queues` : 'All queues are clear'}
        actions={
          total > 0 ? (
            <span className="rounded-md bg-lime px-2 py-0.5 font-display text-xs font-extrabold text-on-lime tabular">
              {total}
            </span>
          ) : null
        }
      />
      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-5 py-12 text-center">
          <CircleCheck className="size-6 text-brand-ink" />
          <p className="text-sm font-medium">{"You're all caught up"}</p>
          <p className="text-xs text-muted-foreground">New issues will appear here as they arrive.</p>
        </div>
      ) : (
        <ul className="flex flex-col px-2 pb-2 pt-3">
          {items.map((item) => {
            const Icon = item.icon
            const p = priorityStyle[item.priority]
            return (
              <li
                key={item.id}
                className="flex items-start gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-tonal"
              >
                <span className="relative mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-tonal">
                  <Icon className="size-4 text-foreground" strokeWidth={1.75} />
                  <span
                    aria-hidden="true"
                    className={cn('absolute -right-0.5 -top-0.5 size-2 rounded-full ring-2 ring-surface', p.dot)}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 text-[13px] font-medium">
                    {item.title}
                    {item.count > 1 && (
                      <span className="text-xs font-semibold text-muted-foreground tabular">×{item.count}</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                  <p className={cn('mt-1 text-[11px] font-medium', p.text)}>
                    <span className="sr-only">Priority: </span>
                    {p.label} priority
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => resolve(item.id, item.title)}
                  className="h-7 shrink-0 rounded-md border border-border px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/60 hover:bg-lime hover:text-on-lime"
                >
                  {item.action}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

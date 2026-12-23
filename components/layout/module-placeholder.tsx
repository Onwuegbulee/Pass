import { ArrowLeft } from 'lucide-react'
import type { NavItem } from '@/lib/types'

export function ModulePlaceholder({
  item,
  onBack,
}: {
  item: NavItem & { group: string }
  onBack: () => void
}) {
  const Icon = item.icon
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start gap-5 px-6 py-24">
      <span className="flex size-11 items-center justify-center rounded-xl border border-border bg-surface">
        <Icon className="size-5 text-foreground" strokeWidth={1.75} />
      </span>
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">{item.group}</p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-balance">
          {item.label}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
          This module is part of the next PASS Operations release. The Overview command centre is
          live and available now.
        </p>
      </div>
      <button
        type="button"
        onClick={onBack}
        className="inline-flex h-9 items-center gap-2 rounded-lg bg-lime px-4 text-[13px] font-semibold text-on-lime hover:bg-lime/85"
      >
        <ArrowLeft className="size-4" />
        Back to Overview
      </button>
    </div>
  )
}

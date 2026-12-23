export function formatNaira(value: number, opts: { compact?: boolean } = {}) {
  if (opts.compact) {
    if (value >= 1_000_000) return `₦${(value / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`
    if (value >= 1_000) return `₦${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  }
  return `₦${value.toLocaleString('en-NG')}`
}

export function formatNumber(value: number) {
  return value.toLocaleString('en-NG')
}

export function formatChange(change: number) {
  const sign = change > 0 ? '+' : ''
  return `${sign}${change.toFixed(1)}%`
}

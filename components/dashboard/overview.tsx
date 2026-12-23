'use client'

import { useState } from 'react'
import { getMetrics, periodLabels } from '@/lib/data'
import type { ReportingPeriod } from '@/lib/types'
import { PageHeading } from './page-heading'
import { MetricOverview } from './metric-overview'
import { SalesPerformance } from './sales-performance'
import { NeedsAttention } from './needs-attention'
import { LiveEvents } from './live-events'
import { RecentTransactions } from './recent-transactions'
import { ActivityFeed } from './activity-feed'

export function Overview() {
  const [period, setPeriod] = useState<ReportingPeriod>('month')
  const [refreshKey, setRefreshKey] = useState(0)
  const metrics = getMetrics(period)

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-4 px-4 py-6 md:px-6 md:py-8 xl:px-8">
      <PageHeading
        period={period}
        onPeriodChange={setPeriod}
        onRefresh={() => setRefreshKey((k) => k + 1)}
      />

      <div key={refreshKey} className="animate-in fade-in flex flex-col gap-4 duration-500">
        <MetricOverview metrics={metrics} comparison={periodLabels[period].comparison} />

        <div className="grid gap-4 xl:grid-cols-12">
          <div className="min-w-0 xl:col-span-8">
            <SalesPerformance />
          </div>
          <div className="min-w-0 xl:col-span-4">
            <NeedsAttention />
          </div>
        </div>

        <LiveEvents />

        <div className="grid gap-4 xl:grid-cols-12">
          <div className="min-w-0 xl:col-span-8">
            <RecentTransactions />
          </div>
          <div className="min-w-0 xl:col-span-4">
            <ActivityFeed />
          </div>
        </div>
      </div>
    </div>
  )
}

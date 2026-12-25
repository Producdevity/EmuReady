'use client'

import { useState } from 'react'
import { AdminPage } from '@/components/admin'
import { SegmentedControl } from '@/components/ui'
import { api } from '@/lib/api'
import { type TimeRange } from '@/schemas/activity'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { DashboardTotals } from './components/DashboardTotals'
import { RecentActivity } from './components/RecentActivity'
import { ReportsPerDay } from './components/ReportsPerDay'
import { WaitingForReview } from './components/WaitingForReview'

const PERIODS: { value: TimeRange; label: string }[] = [
  { value: '24h', label: '24 hours' },
  { value: '48h', label: '48 hours' },
  { value: '7d', label: '7 days' },
]

export function AdminOverview() {
  const [period, setPeriod] = useState<TimeRange>('24h')
  const viewer = api.users.me.useQuery().data
  if (!viewer) return null

  return (
    <AdminPage title="Overview">
      <WaitingForReview viewer={viewer} />
      {hasPermission(viewer.permissions, PERMISSIONS.VIEW_STATISTICS) && (
        <div className="mt-11 grid grid-cols-1 items-start gap-x-11 gap-y-11 desk:grid-cols-2">
          <ReportsPerDay />
          <DashboardTotals />
        </div>
      )}
      <SegmentedControl
        label="Period"
        options={PERIODS}
        value={period}
        onChange={setPeriod}
        className="mt-9"
      />
      <RecentActivity period={period} />
    </AdminPage>
  )
}

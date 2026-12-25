'use client'

import { CalendarCheck } from 'lucide-react'
import { sumBy } from 'remeda'
import * as z from 'zod'
import { type LogEntry } from '@/app/admin/components/log/log.types'
import { LogPage } from '@/app/admin/components/log/LogPage'
import { LogPersonLink } from '@/app/admin/components/log/LogPersonLink'
import { TrustChange } from '@/app/admin/components/TrustChange'
import { Button, FilterSelect, type SelectChoice, useConfirmDialog } from '@/components/ui'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { TRUST_ACTIONS, TRUST_CONFIG } from '@/lib/trust/config'
import { TrustLogSortField } from '@/schemas/trust'
import { type RouterOutput } from '@/types/trpc'
import { runWithToast } from '@/utils/runWithToast'
import { formatCountLabel, pluralize } from '@/utils/text'
import { TrustAction } from '@orm'

type TrustLog = RouterOutput['trust']['getTrustLogs']['logs'][number]

const TRUSTED_SCORE = 250

const FiltersSchema = z.object({ action: z.enum(TrustAction).nullable().catch(null) })

const ACTION_OPTIONS: SelectChoice<TrustAction | ''>[] = [
  { value: '', label: 'All' },
  ...Object.values(TrustAction).map((value) => ({
    value,
    label: TRUST_ACTIONS[value].description,
  })),
]
const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest' },
  { value: 'createdAt:asc', label: 'Oldest' },
  { value: 'weight:desc', label: 'Most points added' },
  { value: 'weight:asc', label: 'Most points taken' },
  { value: 'user.trustScore:desc', label: 'Highest trust' },
  { value: 'user.trustScore:asc', label: 'Lowest trust' },
  { value: 'action:asc', label: 'By action' },
]

function toEntry(log: TrustLog): LogEntry {
  const person = log.user.name ?? log.user.email ?? 'No name'

  return {
    id: log.id,
    title: TRUST_ACTIONS[log.action].description,
    detail: person,
    person,
    trailing: <TrustChange points={log.weight} />,
    date: log.createdAt,
    facts: [
      { label: 'User', value: <LogPersonLink person={log.user} /> },
      { label: 'Trust now', value: log.user.trustScore.toLocaleString('en') },
    ],
    data: log.metadata,
  }
}

export default function AdminTrustLogsClientPage() {
  const table = useAdminTable({
    sortFields: TrustLogSortField.options,
    defaultLimit: 50,
    defaultSortField: 'createdAt',
    defaultSortDirection: 'desc',
  })
  const { filters, setFilter, clearAll } = useAdminFilters(table, FiltersSchema)
  const utils = api.useUtils()
  const confirm = useConfirmDialog()
  const stats = api.trust.getTrustStats.useQuery({}).data
  const runBonus = api.trust.runMonthlyActiveBonus.useMutation()
  const query = api.trust.getTrustLogs.useQuery(
    {
      page: table.page,
      limit: table.limit,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      search: table.debouncedSearch || undefined,
      action: filters.action ?? undefined,
    },
    { placeholderData: (previous) => previous },
  )

  async function giveBonus() {
    const month = new Date().toLocaleString('en', { month: 'long' })
    const points = TRUST_ACTIONS[TrustAction.MONTHLY_ACTIVE_BONUS].weight
    const confirmed = await confirm({
      title: `Run the monthly bonus for ${month}?`,
      description: `Everyone who was active in the last ${TRUST_CONFIG.MAX_DAYS_INACTIVE_FOR_BONUS} days and joined more than ${TRUST_CONFIG.MIN_ACCOUNT_AGE_DAYS_FOR_BONUS} days ago gets ${points} trust. Users who already got the bonus this month do not get it again.`,
      confirmText: 'Run bonus',
      cancelText: 'Cancel',
    })
    if (!confirmed) return
    await runWithToast(async () => {
      const { processedUsers, errors } = await runBonus.mutateAsync({})
      if (errors.length > 0) {
        toast.error(`The bonus failed for ${formatCountLabel('user', errors.length)}.`)
      }
      return `Bonus given to ${formatCountLabel('user', processedUsers)}`
    }, 'Failed to run the monthly bonus')
    await utils.trust.invalidate()
  }

  return (
    <LogPage
      title="Trust log"
      actions={
        <Button
          variant="secondary"
          icon={CalendarCheck}
          isLoading={runBonus.isPending}
          onClick={() => void giveBonus()}
        >
          Run monthly bonus
        </Button>
      }
      facts={[
        { value: stats?.totalActions, label: 'entries' },
        { value: stats?.totalUsers, label: pluralize('user', stats?.totalUsers) },
        {
          value:
            stats &&
            sumBy(
              stats.levelDistribution.filter((level) => level.minScore >= TRUSTED_SCORE),
              (level) => level.count,
            ),
          label: `with ${TRUSTED_SCORE} trust or more`,
        },
      ]}
      table={table}
      sortFields={TrustLogSortField.options}
      sortOptions={SORT_OPTIONS}
      searchLabel="Search user"
      filters={
        <FilterSelect
          label="Action"
          options={ACTION_OPTIONS}
          value={filters.action ?? ''}
          onChange={(action) => setFilter('action', action || null)}
        />
      }
      hasFilter={filters.action !== null}
      onClearFilters={clearAll}
      entries={query.data?.logs.map(toEntry)}
      query={query}
      pagination={query.data?.pagination}
    />
  )
}

import { DetailList, DetailRow, Section } from '@/components/ui'
import { api } from '@/lib/api'

export function DashboardTotals() {
  const users = api.users.stats.useQuery()
  const handheld = api.listings.stats.useQuery()
  const pc = api.pcListings.stats.useQuery()
  const games = api.games.stats.useQuery()
  const bans = api.userBans.stats.useQuery()

  const totals = [
    { label: 'Users', query: users, value: users.data?.total },
    { label: 'Handheld Reports', query: handheld, value: handheld.data?.total },
    { label: 'PC Reports', query: pc, value: pc.data?.total },
    { label: 'Games', query: games, value: games.data?.total },
    { label: 'Active bans', query: bans, value: bans.data?.active },
  ]

  return (
    <Section title="Totals">
      <DetailList>
        {totals.map((total) => (
          <DetailRow key={total.label} label={total.label}>
            <span className="tabular-nums">
              {total.value?.toLocaleString('en') ??
                (total.query.error ? 'Could not be loaded' : '...')}
            </span>
          </DetailRow>
        ))}
      </DetailList>
    </Section>
  )
}

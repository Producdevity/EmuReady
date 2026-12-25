import { useUser } from '@clerk/nextjs'
import { FilterSwitch } from '@/features/reports/browse/client/column/FilterSwitch'
import { hidesGamesWithoutReports } from '@/features/reports/browse/shared/filter-edits'
import { type GameScope } from '@/features/reports/browse/shared/report-browse.schemas'
import { type ReportFilters } from '@/features/reports/browse/shared/report-filters.schemas'
import { api } from '@/lib/api'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

interface Props {
  filters: ReportFilters
  scope: GameScope
  onChange: (scope: GameScope) => void
}

export function GameScopeSwitches(props: Props) {
  const { filters, scope, onChange } = props
  const { isSignedIn } = useUser()
  const userQuery = api.users.me.useQuery(undefined, { enabled: isSignedIn === true })
  const isModerator = roleIncludesRole(userQuery.data?.role, Role.MODERATOR)
  // Every filter but the system and the search belongs to reports.
  const isDisabled = hidesGamesWithoutReports(filters)
  const detail = isDisabled ? 'Not with these filters' : null

  return (
    <>
      <FilterSwitch
        label="Include games without reports"
        detail={detail}
        disabled={isDisabled}
        checked={!isDisabled && scope !== 'withReports'}
        onChange={(checked) => onChange(checked ? 'all' : 'withReports')}
      />
      {isModerator && (
        <FilterSwitch
          label="Only games without reports"
          detail={detail}
          disabled={isDisabled}
          checked={!isDisabled && scope === 'withoutReports'}
          onChange={(checked) => onChange(checked ? 'withoutReports' : 'withReports')}
        />
      )}
    </>
  )
}

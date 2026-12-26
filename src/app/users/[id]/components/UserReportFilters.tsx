import { type UserProfile } from '@/app/users/[id]/user-profile'
import { type useUserPageState } from '@/app/users/[id]/useUserPageState'
import { Autocomplete, Select } from '@/components/ui'
import { toEmulatorOption } from '@/utils/options'

interface Props {
  id: string
  user: Pick<UserProfile, 'filterOptions' | 'ratings'>
  state: ReturnType<typeof useUserPageState>
}

export function UserReportFilters(props: Props) {
  const { filters, setFilter } = props.state
  const { emulators, emulatorLogos, systems } = props.user.filterOptions

  return (
    <div id={props.id} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Select
        label="Rating"
        hideLabel
        value={filters.rating?.toString()}
        onChange={(value) => setFilter('rating', value)}
        options={[
          { value: '', label: 'All ratings' },
          ...props.user.ratings
            .filter((rating) => rating.count > 0)
            .map((rating) => ({ value: `${rating.rank}`, label: rating.label })),
        ]}
      />
      <Select
        label="System"
        hideLabel
        value={filters.system}
        onChange={(value) => setFilter('system', value)}
        options={[
          { value: '', label: 'All systems' },
          ...systems.map((system) => ({ value: system.id, label: system.name })),
        ]}
      />
      <Autocomplete
        aria-label="Emulator"
        value={filters.emulator}
        onChange={(value) => setFilter('emulator', value ?? '')}
        options={emulators.map((name) =>
          toEmulatorOption({ id: name, name, logo: emulatorLogos[name] ?? null }),
        )}
        placeholder="All emulators"
        searchPlaceholder="Search emulators"
      />
    </div>
  )
}

import { type UserProfile } from '@/app/users/[id]/user-profile'
import { type useUserPageState } from '@/app/users/[id]/useUserPageState'
import { Select } from '@/components/ui'

interface Props {
  user: UserProfile
  state: ReturnType<typeof useUserPageState>
}

export function UserReportFilters(props: Props) {
  const { filters, setFilter } = props.state
  const { devices, emulators, systems } = props.user.filterOptions

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
      <Select
        label="Emulator"
        hideLabel
        value={filters.emulator}
        onChange={(value) => setFilter('emulator', value)}
        options={[
          { value: '', label: 'All emulators' },
          ...emulators.map((name) => ({ value: name, label: name })),
        ]}
      />
      <Select
        label="Device"
        hideLabel
        value={filters.device}
        onChange={(value) => setFilter('device', value)}
        options={[
          { value: '', label: 'All devices' },
          ...devices.map((device) => ({ value: device.id, label: device.label })),
        ]}
      />
    </div>
  )
}

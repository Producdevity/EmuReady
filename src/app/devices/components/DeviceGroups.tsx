import { CatalogRail, type RailItem } from '@/components/catalog/CatalogRail'
import { FilterSelect, SegmentedControl } from '@/components/ui'
import {
  BY_NAME_VIEW,
  type DeviceListAddress,
} from '@/features/reports/hardware-results/shared/device-list-address'
import { type UrlParams } from '@/hooks/useUrlParams'
import { type RouterOutput } from '@/types/trpc'
import { setUrlParam } from '@/utils/url-params'

const GROUPINGS = [
  { value: 'brand', label: 'Brands' },
  { value: 'chip', label: 'Chips' },
] as const
const MOST_REPORTED = 'reported'
const BY_NAME = 'name'

interface Props {
  groups: RouterOutput['hardwareResults']['deviceGroups']
  address: DeviceListAddress
  changeParams: UrlParams['changeParams']
}

/** Brands or chips beside the devices: a list on a wide screen, a picker on a phone. */
export function DeviceGroups(props: Props) {
  const { groups, address, changeParams } = props
  const { grouping } = address
  const chosen = address.chip ?? address.brand
  const chosenGroup = groups.groups.find((group) => group.address === chosen || group.id === chosen)
  const activeId = address.search
    ? null
    : (chosenGroup?.id ?? (address.isByName ? BY_NAME : MOST_REPORTED))

  const items: RailItem[] = [
    { id: MOST_REPORTED, label: 'Most reported', count: groups.ratedDeviceCount },
    { id: BY_NAME, label: 'A to Z', count: groups.deviceCount },
    ...groups.groups.map((group) => ({
      id: group.id,
      label: group.name,
      count: group.deviceCount,
    })),
  ].map((item) => ({ ...item, href: getHref(item.id) }))

  function writeChoice(params: URLSearchParams, id: string) {
    for (const name of ['brand', 'chip', 'view', 'search', 'page', 'by']) params.delete(name)
    const group = groups.groups.find((entry) => entry.id === id)
    if (group) params.set(grouping, group.address)
    else if (grouping === 'chip') params.set('by', grouping)
    if (id === BY_NAME) params.set('view', BY_NAME_VIEW)
  }

  function getHref(id: string) {
    const params = new URLSearchParams()
    writeChoice(params, id)
    const query = params.toString()
    return query ? `/devices?${query}` : '/devices'
  }

  function choose(id: string) {
    changeParams((params) => writeChoice(params, id), { push: true })
  }

  const label = grouping === 'chip' ? 'Chip' : 'Brand'

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:max-desk:grid-cols-2 desk:sticky desk:top-[calc(var(--header-height)+1rem)] desk:h-[calc(100dvh-var(--header-height)-2rem)] desk:grid-rows-[auto_minmax(0,1fr)]">
      <SegmentedControl
        label="List by"
        options={GROUPINGS}
        value={grouping}
        onChange={(next) =>
          changeParams((params) => {
            for (const name of ['brand', 'chip', 'page']) params.delete(name)
            setUrlParam(params, 'by', next === 'chip' ? next : null)
          })
        }
      />
      <CatalogRail
        label={grouping === 'chip' ? 'Chips' : 'Brands'}
        items={items}
        activeId={activeId}
        current="page"
        onPick={choose}
        className="max-desk:hidden"
      />
      <FilterSelect
        label={label}
        options={items.map((item) => ({ value: item.id, label: item.label }))}
        value={activeId ?? MOST_REPORTED}
        onChange={choose}
        className="w-full desk:hidden"
      />
    </div>
  )
}

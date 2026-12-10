'use client'

import { Joystick, Search, Eye, EyeOff, List } from 'lucide-react'
import { type ChangeEvent } from 'react'
import {
  Autocomplete,
  Checkbox,
  Input,
  SegmentedControl,
  type SegmentedControlOption,
} from '@/components/ui'
import { api } from '@/lib/api'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm'

type ListingFilterValue = 'all' | 'withListings' | 'noListings'

interface Props {
  search: string
  systemId: string
  hideGamesWithNoListings: boolean
  listingFilter?: ListingFilterValue
  systems: { id: string; name: string }[] | undefined
  onSearchChange: (ev: ChangeEvent<HTMLInputElement>) => void
  onSystemChange: (value: string | null) => void
  onHideGamesWithNoListingsChange: (hide: boolean) => void
  onListingFilterChange?: (filter: ListingFilterValue) => void
}

function GameFilters(props: Props) {
  const userQuery = api.users.me.useQuery()
  const isModerator = hasRolePermission(userQuery.data?.role, Role.MODERATOR)

  const listingFilterOptions: [
    SegmentedControlOption<ListingFilterValue>,
    SegmentedControlOption<ListingFilterValue>,
    SegmentedControlOption<ListingFilterValue>,
  ] = [
    { value: 'all', label: 'All', icon: <List className="w-4 h-4" /> },
    {
      value: 'withListings',
      label: 'With reports',
      icon: <Eye className="w-4 h-4" />,
    },
    {
      value: 'noListings',
      label: 'No reports',
      icon: <EyeOff className="w-4 h-4" />,
    },
  ]

  // Convert between old checkbox and new filter value
  const currentFilter: ListingFilterValue =
    props.listingFilter || (props.hideGamesWithNoListings ? 'withListings' : 'all')

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-8">
      <Input
        leftIcon={<Search className="w-5 h-5" />}
        type="search"
        aria-label="Search games"
        placeholder="Search games..."
        value={props.search}
        onChange={props.onSearchChange}
        className="flex-1"
      />

      <Autocomplete
        aria-label="System"
        placeholder="All systems"
        searchPlaceholder="Search systems..."
        value={props.systemId}
        onChange={props.onSystemChange}
        options={props.systems ?? []}
        leftIcon={<Joystick className="w-5 h-5" />}
        className="w-full sm:w-64"
      />

      {isModerator && props.onListingFilterChange ? (
        <SegmentedControl
          options={listingFilterOptions}
          value={currentFilter}
          onChange={props.onListingFilterChange}
          className="min-w-fit"
        />
      ) : (
        <Checkbox
          label="Hide games with no reports"
          checked={props.hideGamesWithNoListings}
          onChange={(event) => props.onHideGamesWithNoListingsChange(event.target.checked)}
          className="whitespace-nowrap"
        />
      )}
    </div>
  )
}

export default GameFilters

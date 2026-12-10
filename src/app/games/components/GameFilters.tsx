'use client'

import { Joystick, Search, Filter, Eye, EyeOff, List } from 'lucide-react'
import { type ChangeEvent } from 'react'
import { Input, Autocomplete, SegmentedControl, type SegmentedControlOption } from '@/components/ui'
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
      label: 'With Listings',
      icon: <Eye className="w-4 h-4" />,
    },
    {
      value: 'noListings',
      label: 'No Listings',
      icon: <EyeOff className="w-4 h-4" />,
    },
  ]

  // Convert between old checkbox and new filter value
  const currentFilter: ListingFilterValue =
    props.listingFilter || (props.hideGamesWithNoListings ? 'withListings' : 'all')

  return (
    <div className="flex flex-col sm:flex-row gap-4 mb-8">
      <Input
        leftIcon={<Search className="w-5 h-5" />}
        type="text"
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
        className="w-full md:w-64"
      />

      {isModerator && props.onListingFilterChange ? (
        <SegmentedControl
          options={listingFilterOptions}
          value={currentFilter}
          onChange={props.onListingFilterChange}
          className="min-w-fit"
        />
      ) : (
        <label className="flex items-center gap-2 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-xl bg-white/80 dark:bg-gray-800/80 text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap cursor-pointer hover:bg-gray-50/80 dark:hover:bg-gray-700/80 transition-colors shadow-sm">
          <Filter className="w-4 h-4" />
          <input
            type="checkbox"
            checked={props.hideGamesWithNoListings}
            onChange={(e) => props.onHideGamesWithNoListingsChange(e.target.checked)}
            className="rounded border-gray-300 dark:border-gray-600"
          />
          <span>Hide games with no reports</span>
        </label>
      )}
    </div>
  )
}

export default GameFilters

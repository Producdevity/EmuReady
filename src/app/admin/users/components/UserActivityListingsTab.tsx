'use client'

import { GamepadIcon, Monitor, Search } from 'lucide-react'
import Link from 'next/link'
import { Input, Pagination, Select, type SelectChoice } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { cn } from '@/lib/utils'
import { type RouterOutput } from '@/types/trpc'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'

type UserData = NonNullable<RouterOutput['users']['getUserById']>

interface Props {
  listings: UserData['listings' | 'pcListings']
  totalCount: number
  emulators: string[]
  onPageChange: (page: number) => void
  search: string
  onSearchChange: (search: string) => void
  deviceFilter?: {
    devices: UserData['filterOptions']['devices']
    value: string
    onChange: (value: string) => void
  }
  emulator: string
  onEmulatorChange: (emulator: string) => void
  isFetching: boolean
}

function UserActivityListingsTab(props: Props) {
  const Icon = props.deviceFilter ? GamepadIcon : Monitor
  const hasFilters = props.search || props.deviceFilter?.value || props.emulator

  const deviceOptions: SelectChoice[] = [
    { value: '', label: 'All Devices' },
    ...(props.deviceFilter?.devices ?? []).map((d) => ({ value: d.id, label: d.label })),
  ]

  const emulatorOptions: SelectChoice[] = [
    { value: '', label: 'All Emulators' },
    ...props.emulators.map((name) => ({ value: name, label: name })),
  ]

  return (
    <div className={cn('space-y-3', props.isFetching && 'opacity-60 transition-opacity')}>
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1">
          <Input
            type="text"
            size="sm"
            aria-label="Search reports"
            placeholder="Search reports..."
            value={props.search}
            onChange={(ev) => props.onSearchChange(ev.target.value)}
            leftIcon={<Search className="size-4" />}
          />
        </div>
        {props.deviceFilter && (
          <Select
            label="Device"
            hideLabel
            size="sm"
            options={deviceOptions}
            value={props.deviceFilter.value}
            onChange={props.deviceFilter.onChange}
            className="w-full sm:w-44"
          />
        )}
        <Select
          label="Emulator"
          hideLabel
          size="sm"
          options={emulatorOptions}
          value={props.emulator}
          onChange={props.onEmulatorChange}
          className="w-full sm:w-44"
        />
      </div>

      <div className="text-xs text-gray-500 dark:text-gray-400">
        {hasFilters ? (
          <span>
            {props.listings.pagination.total} of {props.totalCount} reports
          </span>
        ) : (
          <span>{props.totalCount} reports</span>
        )}
      </div>

      {props.listings.items.length > 0 ? (
        <div className="space-y-1">
          {props.listings.items.map((listing) => (
            <Link
              key={listing.id}
              href={reportHref('device' in listing ? 'handheld' : 'pc', listing.id)}
              className="flex items-center justify-between p-2 text-xs rounded-md hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Icon className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                <span className="truncate text-gray-900 dark:text-white">{listing.game.title}</span>
                <span className="text-gray-500 dark:text-gray-400 flex-shrink-0">
                  {'device' in listing
                    ? brandedName(listing.device)
                    : `${brandedName(listing.cpu)} / ${graphicsLabel(listing.gpu)}`}
                </span>
              </div>
              <span className="text-gray-500 dark:text-gray-400 ml-2 flex-shrink-0">
                {listing.performance.label}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-xs text-gray-500 dark:text-gray-400 py-4 text-center">
          {hasFilters ? 'No reports match your filters' : 'No reports yet'}
        </p>
      )}

      {props.listings.pagination.pages > 1 && (
        <Pagination
          page={props.listings.pagination.page}
          totalPages={props.listings.pagination.pages}
          totalItems={props.listings.pagination.total}
          itemsPerPage={props.listings.pagination.limit}
          onPageChange={props.onPageChange}
        />
      )}
    </div>
  )
}

export default UserActivityListingsTab

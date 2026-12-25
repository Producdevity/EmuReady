'use client'

import { BookmarkBrowser } from '@/features/bookmarks/client/components/BookmarkBrowser'
import { useBookmarkBrowser } from '@/features/bookmarks/client/hooks/useBookmarkBrowser'
import CpuMultiSelect from '@/features/hardware/cpu/client/components/CpuMultiSelect'
import DeviceMultiSelect from '@/features/hardware/device/client/components/DeviceMultiSelect'
import GpuMultiSelect from '@/features/hardware/gpu/client/components/GpuMultiSelect'
import SocMultiSelect from '@/features/hardware/soc/client/components/SocMultiSelect'

interface Props {
  userId: string
  handheldCount: number | undefined
  pcCount: number | undefined
  ownProfile?: boolean
}

/** The saved reports of a user, with the hardware filters of the other features. */
export function SavedReportsBrowser(props: Props) {
  const browser = useBookmarkBrowser()
  const filters = browser.filters
  return (
    <BookmarkBrowser {...props} browser={browser}>
      {browser.variant === 'handheld' ? (
        <>
          <DeviceMultiSelect
            label="Device"
            searchPlaceholder="Search devices"
            value={filters.deviceIds}
            onChange={(deviceIds) => browser.changeFilters({ ...filters, deviceIds })}
            maxDisplayed={1}
            placeholder="All devices"
          />
          <SocMultiSelect
            label="Chip"
            searchPlaceholder="Search chips"
            value={filters.socIds}
            onChange={(socIds) => browser.changeFilters({ ...filters, socIds })}
            maxDisplayed={1}
            placeholder="All chips"
          />
        </>
      ) : (
        <>
          <CpuMultiSelect
            label="Processor"
            searchPlaceholder="Search processors"
            value={filters.cpuIds}
            onChange={(cpuIds) => browser.changeFilters({ ...filters, cpuIds })}
            maxDisplayed={1}
            placeholder="All processors"
          />
          <GpuMultiSelect
            label="Graphics card"
            searchPlaceholder="Search graphics cards"
            value={filters.gpuIds}
            onChange={(gpuIds) => browser.changeFilters({ ...filters, gpuIds })}
            maxDisplayed={1}
            placeholder="All graphics cards"
          />
        </>
      )}
    </BookmarkBrowser>
  )
}

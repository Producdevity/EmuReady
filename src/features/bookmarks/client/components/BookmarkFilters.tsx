import { SlidersHorizontal } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { WIDE_QUERY } from '@/components/catalog/CatalogLayout'
import { Button, Dialog, FullScreenDialog, Input, MultiSelect } from '@/components/ui'
import { type useBookmarkBrowser } from '@/features/bookmarks/client/hooks/useBookmarkBrowser'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { api } from '@/lib/api'
import { emulatorOptions, performanceOptions, systemOptions } from '@/utils/options'

interface Props {
  browser: ReturnType<typeof useBookmarkBrowser>
  /** The hardware filters, which belong to other features. */
  children: ReactNode
  /** Stays outside the screen of filters. */
  sort: ReactNode
}

/** Above the list on wide screens, a screen of its own on narrow ones. */
export function BookmarkFilters(props: Props) {
  const { browser } = props
  const { filters, changeFilters } = browser
  const [isOpen, setIsOpen] = useState(false)
  const isWide = useMediaQuery(WIDE_QUERY)
  const systems = api.systems.get.useQuery()
  const emulators = api.emulators.get.useQuery({ limit: 100 })
  const performance = api.listings.performanceScales.useQuery()

  const fields = (
    <>
      <MultiSelect
        label="System"
        value={filters.systemIds}
        options={systemOptions(systems.data ?? [])}
        onChange={(systemIds) => changeFilters({ ...filters, systemIds })}
        maxDisplayed={1}
        placeholder="All systems"
      />
      <MultiSelect
        label="Emulator"
        value={filters.emulatorIds}
        options={emulatorOptions(emulators.data?.emulators ?? [])}
        onChange={(emulatorIds) => changeFilters({ ...filters, emulatorIds })}
        maxDisplayed={1}
        placeholder="All emulators"
      />
      <MultiSelect
        label="Rating"
        value={filters.performanceIds.map(String)}
        options={performanceOptions(performance.data ?? [])}
        onChange={(values) => changeFilters({ ...filters, performanceIds: values.map(Number) })}
        maxDisplayed={1}
        placeholder="All ratings"
      />
      {props.children}
      {browser.variant === 'pc' && (
        <>
          {renderMemoryField('memoryMin', 'Minimum memory in GB')}
          {renderMemoryField('memoryMax', 'Maximum memory in GB')}
        </>
      )}
    </>
  )

  function renderMemoryField(field: 'memoryMin' | 'memoryMax', label: string) {
    const id = `saved-${field}`
    const error = browser.memoryErrors[field]
    return (
      <div>
        <label htmlFor={id} className="mb-2 block font-medium">
          {label}
        </label>
        <Input
          id={id}
          type="number"
          min={1}
          step={1}
          placeholder="Any"
          value={browser.memoryDrafts[field]}
          onChange={(event) => browser.changeMemory(field, event.target.value)}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {error && (
          <p id={`${id}-error`} className="mt-2 px-1 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    )
  }

  const clearButton = browser.hasFilters && (
    <Button variant="secondary" onClick={browser.clearFilters}>
      Clear filters
    </Button>
  )

  if (isWide) {
    return (
      <div className="my-4">
        <div className="grid grid-cols-3 gap-3">
          {fields}
          {props.sort}
        </div>
        {clearButton && <div className="mt-3">{clearButton}</div>}
      </div>
    )
  }

  return (
    <div className="my-4 flex gap-3">
      <Button
        variant="secondary"
        icon={SlidersHorizontal}
        className="h-12"
        onClick={() => setIsOpen(true)}
      >
        Filters
      </Button>
      <div className="min-w-0 flex-1">{props.sort}</div>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <FullScreenDialog title="Filters">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-2">
            {fields}
            {clearButton}
          </div>
          <div className="shrink-0 p-4">
            <Button isFullWidth onClick={() => setIsOpen(false)}>
              Show reports
            </Button>
          </div>
        </FullScreenDialog>
      </Dialog>
    </div>
  )
}

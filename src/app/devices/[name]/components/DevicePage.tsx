'use client'

import { CatalogGames } from '@/components/catalog/CatalogGames'
import { reportCountOf } from '@/components/catalog/good-share'
import { NewestReports } from '@/components/catalog/NewestReports'
import { PartsSkeleton } from '@/components/catalog/PartsSkeleton'
import { LoadError, Skeleton } from '@/components/ui'
import { useFirstPage } from '@/features/reports/browse/client/first-page/useFirstPage'
import { useUrlParams } from '@/hooks/useUrlParams'
import { type DeviceRecord } from '@/server/db/seo-queries'
import { type FirstDevicePage } from '@/types/first-pages'
import { DeviceHero } from './DeviceHero'
import { DeviceResultsPanel } from './DeviceResultsPanel'
import { DeviceSystems } from './DeviceSystems'
import { SameChipDevices } from './SameChipDevices'
import { useComparison } from './useComparison'
import { useDevicePage } from './useDevicePage'

interface Props {
  device: DeviceRecord
  firstPage: Promise<FirstDevicePage | null>
}

export function DevicePage(props: Props) {
  const { device } = props
  const first = useFirstPage(props.firstPage)
  const urlParams = useUrlParams()
  const page = useDevicePage({ deviceId: device.id, urlParams, first })
  const comparison = useComparison(device.id, urlParams)
  const { results, scope } = page
  const hardwareFilter =
    scope === 'chip' && device.chip ? `socIds=${device.chip.id}` : `deviceIds=${device.id}`

  return (
    <div className="page-width space-y-11 pt-5 pb-16 desk:space-y-13 desk:pt-7">
      <DeviceHero
        device={device}
        hasOwnReports={results && reportCountOf(results.own.ratings) > 0}
        hasChipReports={results?.sameChip != null}
      >
        {results ? (
          <DeviceResultsPanel
            results={results}
            scope={scope}
            onScopeChange={page.setScope}
            labels={page.labels}
          />
        ) : page.error ? (
          <LoadError
            title="The reports could not be loaded"
            error={page.error}
            onRetry={page.retry}
            isRetrying={page.isRetrying}
          />
        ) : (
          <Skeleton className="h-104 rounded-card" />
        )}
      </DeviceHero>
      {results && (
        <DeviceSystems
          key={scope}
          results={results}
          scope={scope}
          comparison={comparison}
          hardwareFilter={hardwareFilter}
        />
      )}
      {page.isLoadingParts ? (
        !page.error && <PartsSkeleton />
      ) : (
        <>
          <CatalogGames
            wellRated={page.wellRated}
            withProblems={page.withProblems}
            scope={scope}
            deviceId={scope === 'device' ? device.id : undefined}
            allGamesHref={`/games?${hardwareFilter}`}
          />
          <NewestReports
            reports={page.reports}
            detail="emulator"
            allReportsHref={`/listings?deviceIds=${device.id}`}
          />
          {results?.chip && (
            <SameChipDevices chip={results.chip} devices={results.sameChipDevices} />
          )}
        </>
      )}
    </div>
  )
}

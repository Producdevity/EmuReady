'use client'

import { CatalogGames } from '@/components/catalog/CatalogGames'
import { NewestReports } from '@/components/catalog/NewestReports'
import { PartsSkeleton } from '@/components/catalog/PartsSkeleton'
import { ResultsPanel } from '@/components/catalog/ResultsPanel'
import { ResultsSummary } from '@/components/catalog/ResultsSummary'
import { useResultsFrom } from '@/components/catalog/useResultsFrom'
import { LoadError, Skeleton } from '@/components/ui'
import { FirstView } from '@/features/reports/browse/client/first-page/FirstView'
import { filteredReportsHref } from '@/features/reports/list/shared/report-links'
import { useFirstPage } from '@/hooks/useFirstPage'
import { useUrlParams } from '@/hooks/useUrlParams'
import { type EmulatorRecord } from '@/server/db/seo-queries'
import { type FirstEmulatorPage } from '@/types/first-pages'
import { EmulatorAlternatives } from './EmulatorAlternatives'
import { EmulatorDevices } from './EmulatorDevices'
import { EmulatorHero } from './EmulatorHero'
import { EmulatorSettings } from './EmulatorSettings'
import { ResultsSource } from './ResultsSource'
import { useEmulatorPage } from './useEmulatorPage'
import { VerifiedDevelopers } from './VerifiedDevelopers'

interface Props {
  emulator: EmulatorRecord
  firstPage: Promise<FirstEmulatorPage | null>
}

export function EmulatorPage(props: Props) {
  const { emulator } = props
  const first = useFirstPage(props.firstPage)
  const resultsFrom = useResultsFrom(useUrlParams())
  const page = useEmulatorPage({ emulatorId: emulator.id, resultsFrom, first })
  const { results, chosenId } = page
  const filter = `emulatorIds=${emulator.id}${chosenId ? `&deviceIds=${chosenId}` : ''}`
  const isPending = !first.shownPage && !resultsFrom.myDevices.keepsServerRows
  const total = results?.ratings.reduce((sum, count) => sum + count, 0)
  const panelSkeleton = <Skeleton className="h-104 rounded-card" />

  return (
    <div className="page-width space-y-11 pt-5 pb-16 desk:space-y-13 desk:pt-7">
      <EmulatorHero
        emulator={emulator}
        reportCount={total}
        pcReportCount={results?.pcReportCount ?? 0}
      >
        {page.error ? (
          <LoadError
            title="The reports could not be loaded"
            error={page.error}
            onRetry={page.retry}
            isRetrying={page.isRetrying}
          />
        ) : (
          <FirstView skeleton={panelSkeleton}>
            {results && !isPending ? (
              <ResultsPanel
                control={
                  Boolean(total) && (
                    <ResultsSource
                      hasOwnReports={!page.isSettled || results.onDevice !== null}
                      resultsFrom={resultsFrom}
                    />
                  )
                }
              >
                <ResultsSummary
                  ratings={
                    chosenId && results.onDevice ? results.onDevice.ratings : results.ratings
                  }
                  labels={page.labels}
                  emptyText={
                    <>
                      <p className="text-section">{`No reports for ${emulator.name}`}</p>
                      <p className="mt-1.5 text-soft">Add the first report for this emulator.</p>
                    </>
                  }
                />
              </ResultsPanel>
            ) : (
              panelSkeleton
            )}
          </FirstView>
        )}
      </EmulatorHero>
      {page.isLoadingParts ? (
        !page.error && <PartsSkeleton />
      ) : (
        <>
          {Boolean(total) && (
            <CatalogGames
              wellRated={page.wellRated}
              withProblems={page.withProblems}
              scope={chosenId ? 'device' : 'all'}
              deviceId={chosenId}
              allGamesHref={`/games?${filter}`}
            />
          )}
          <EmulatorSettings settings={page.settings} />
          {results?.alternatives.map((alternatives) => (
            <EmulatorAlternatives
              key={alternatives.system.id}
              alternatives={alternatives}
              emulatorId={emulator.id}
              device={page.device}
            />
          ))}
          {results && (
            <EmulatorDevices
              devices={results.devices}
              chips={results.chips}
              onDevice={results.onDevice}
            />
          )}
          <NewestReports
            reports={page.reports}
            detail="device"
            pcReports={page.pcReports}
            pcReportsHref={filteredReportsHref('pc', 'emulator', emulator.id)}
            allReportsHref={
              filteredReportsHref('handheld', 'emulator', emulator.id) +
              (chosenId ? `&deviceIds=${chosenId}` : '')
            }
          />
          <VerifiedDevelopers developers={page.verifiedDevelopers} />
        </>
      )}
    </div>
  )
}

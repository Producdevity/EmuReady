'use client'

import { keepPreviousData } from '@tanstack/react-query'
import Link from 'next/link'
import { RetroCatalogButton } from '@/components/retrocatalog'
import {
  Button,
  Card,
  DetailList,
  DetailRow,
  EmptyState,
  LoadError,
  Skeleton,
} from '@/components/ui'
import { RatingAnswer } from '@/features/reports/ratings/client/RatingAnswer'
import { RatingOverview } from '@/features/reports/ratings/client/RatingOverview'
import { useReportRatings } from '@/features/reports/ratings/client/useReportRatings'
import { wellRatedTitle } from '@/features/reports/ratings/client/well-rated-title'
import { WellRatedGames } from '@/features/reports/ratings/client/WellRatedGames'
import { runsPoorly, runsWell } from '@/features/reports/shared/good-ratings'
import { api } from '@/lib/api'
import { isRefusedTRPCError } from '@/lib/trpc-client-errors'
import { brandedName } from '@/utils/hardware-label'
import { DeviceSystems } from './DeviceSystems'
import { OwnDeviceButton } from './OwnDeviceButton'

const GAME_COUNT = 5

interface Props {
  deviceId: string
}

export function DeviceDetail(props: Props) {
  const deviceQuery = api.devices.byId.useQuery(
    { id: props.deviceId },
    { placeholderData: keepPreviousData },
  )
  const ratings = useReportRatings({ deviceId: props.deviceId })
  const { data: wellRated } = api.reportRatings.wellRatedGames.useQuery(
    { deviceId: props.deviceId, limit: GAME_COUNT },
    { placeholderData: keepPreviousData },
  )
  const { data: systems = [] } = api.reportRatings.deviceSystems.useQuery(
    { deviceId: props.deviceId },
    { placeholderData: keepPreviousData },
  )

  const device = deviceQuery.data
  if (deviceQuery.isError && !isRefusedTRPCError(deviceQuery.error)) {
    return (
      <LoadError
        title="The device could not be loaded"
        error={deviceQuery.error}
        onRetry={() => deviceQuery.refetch()}
        isRetrying={deviceQuery.isRefetching}
      />
    )
  }
  if (deviceQuery.isError) return <EmptyState title="This device could not be found" />
  if (!device) return <Skeleton className="h-120 rounded-card" />

  const hasReports = ratings.total !== 0

  return (
    <Card>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-section wrap-anywhere">{brandedName(device)}</h2>
          <p className="text-soft">{device.soc?.name ?? 'Chip not known'}</p>
        </div>
        <OwnDeviceButton device={{ id: device.id, name: brandedName(device) }} />
      </div>

      <RatingOverview
        ratings={ratings}
        rows={8}
        dotsPerRow={4}
        className="mt-5 rounded-list bg-well px-4.5 pt-5 pb-4 shadow-sunken desk:px-7"
      />
      <RatingAnswer
        ratings={ratings}
        emptyText="No reports for this device yet."
        className="mt-4"
      />

      <div className="mt-4.5 flex flex-wrap gap-3">
        {hasReports ? (
          <>
            <Button asChild>
              <Link href={`/games?deviceIds=${device.id}`}>View games</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href={`/listings?deviceIds=${device.id}`}>View reports</Link>
            </Button>
          </>
        ) : (
          device.soc && (
            <Button asChild>
              <Link href={`/listings?socIds=${device.soc.id}`}>Reports for the same chip</Link>
            </Button>
          )
        )}
        <Button asChild variant="secondary">
          <Link href="/listings/new">Add report</Link>
        </Button>
        <RetroCatalogButton
          brandName={device.brand.name}
          modelName={device.modelName}
          variant="button"
          analyticsSource="device_view_modal"
          className="h-11.5"
        />
      </div>

      {wellRated && wellRated.games.length > 0 && (
        <section className="mt-7">
          <h3 className="mb-3.5 text-lg font-semibold">
            {wellRated.scope === 'device' ? 'Games that run well' : wellRatedTitle(wellRated)}
          </h3>
          <WellRatedGames
            games={wellRated.games}
            deviceId={device.id}
            className="grid-cols-3 sm:grid-cols-5"
          />
        </section>
      )}

      <DeviceSystems
        title="Systems that run well"
        systems={systems.filter(runsWell)}
        deviceId={device.id}
      />
      <DeviceSystems
        title="Systems that run poorly"
        systems={systems.filter(runsPoorly)}
        deviceId={device.id}
      />

      {device.soc && (
        <section className="mt-7">
          <h3 className="mb-3.5 text-lg font-semibold">Chip</h3>
          <DetailList>
            <DetailRow label="Name">
              <Link
                href={`/devices?socId=${device.soc.id}`}
                className="relative touch-area hover:text-accent"
              >
                {device.soc.name}
              </Link>
            </DetailRow>
            <DetailRow label="Manufacturer">{device.soc.manufacturer}</DetailRow>
            {device.soc.architecture && (
              <DetailRow label="Architecture">{device.soc.architecture}</DetailRow>
            )}
            {device.soc.processNode && (
              <DetailRow label="Process">{device.soc.processNode}</DetailRow>
            )}
          </DetailList>
        </section>
      )}
    </Card>
  )
}

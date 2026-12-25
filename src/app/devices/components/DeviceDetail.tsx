'use client'

import Link from 'next/link'
import { GameTile } from '@/components/games/GameTile'
import { RetroCatalogButton } from '@/components/retrocatalog'
import { Button, Card, DetailList, DetailRow, EmptyState, Skeleton } from '@/components/ui'
import { RatingAnswer } from '@/features/reports/ratings/client/RatingAnswer'
import { RatingOverview } from '@/features/reports/ratings/client/RatingOverview'
import { useReportRatings } from '@/features/reports/ratings/client/useReportRatings'
import { useWellRatedGames } from '@/features/reports/ratings/client/useWellRatedGames'
import { api } from '@/lib/api'
import { OwnDeviceButton } from './OwnDeviceButton'

const GAME_COUNT = 5

interface Props {
  deviceId: string
}

export function DeviceDetail(props: Props) {
  const { data: device, isError } = api.devices.byId.useQuery({ id: props.deviceId })
  const ratings = useReportRatings({ deviceId: props.deviceId })
  const { games } = useWellRatedGames({ deviceId: props.deviceId })

  if (isError) return <EmptyState title="This device could not be found" />
  if (!device) return <Skeleton className="h-120 rounded-card" />

  const name = `${device.brand.name} ${device.modelName}`
  const hasReports = ratings.total !== 0

  return (
    <Card>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-section wrap-anywhere">{name}</h2>
          <p className="text-soft">{device.soc?.name ?? 'Chip not known'}</p>
        </div>
        <OwnDeviceButton deviceId={device.id} />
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
          <Button asChild>
            <Link href={`/listings?deviceIds=${device.id}`}>View reports</Link>
          </Button>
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

      {games.length > 0 && (
        <section className="mt-7">
          <h3 className="mb-3.5 text-lg font-semibold">Games that run well</h3>
          <ul className="grid grid-cols-3 gap-x-3.5 gap-y-5 desk:grid-cols-5">
            {games.slice(0, GAME_COUNT).map((report) => (
              <li key={report.game.id} className="min-w-0">
                <GameTile game={report.game} rating={report.performance} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {device.soc && (
        <section className="mt-7">
          <h3 className="mb-3.5 text-lg font-semibold">Chip</h3>
          <DetailList>
            <DetailRow label="Name">
              <Link href={`/devices?socId=${device.soc.id}`} className="hover:text-accent">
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

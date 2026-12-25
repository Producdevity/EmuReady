'use client'

import { Check, Plus } from 'lucide-react'
import Link from 'next/link'
import { ReportLoadError } from '@/app/listings/components/shared/ReportLoadError'
import { Button, Card, Cover, RatingRail } from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { api } from '@/lib/api'
import { getLoadErrorReason, getServerAnswer } from '@/lib/trpc-client-errors'
import { type ListingType } from '@/schemas/common'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { ReportAddedSkeleton } from './ReportAddedSkeleton'
import { ReportSteps } from './ReportSteps'

interface Props {
  reportType: ListingType
  reportId: string
}

export function ReportAdded(props: Props) {
  const { reportType, reportId } = props
  const isHandheld = reportType === 'handheld'
  const handheldQuery = api.listings.byId.useQuery({ id: reportId }, { enabled: isHandheld })
  const pcQuery = api.pcListings.byId.useQuery({ id: reportId }, { enabled: !isHandheld })
  const query = isHandheld ? handheldQuery : pcQuery

  if (query.isError) {
    return (
      <ReportLoadError
        {...props}
        message={getServerAnswer(query.error) ?? getLoadErrorReason(query.error)}
      />
    )
  }
  if (!query.data) return <ReportAddedSkeleton />

  const report = query.data
  const hardware = 'device' in report ? brandedName(report.device) : graphicsLabel(report.gpu)

  return (
    <div className="page-width py-5 desk:py-9">
      <Card className="mx-auto max-w-205 text-center desk:p-8.5">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-well text-success shadow-sunken">
          <Check
            aria-hidden
            className="size-7.5 transition-[opacity,scale] delay-120 duration-250 ease-spring starting:scale-50 starting:opacity-0"
          />
        </span>
        <h1 className="mt-3.5 text-title">Report submitted</h1>
        <div className="mt-5.5 mb-6.5 flex items-center gap-4 rounded-control bg-well p-4 text-left shadow-sunken">
          <Cover title={report.game.title} src={getGameImageUrl(report.game)} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold wrap-anywhere">{report.game.title}</p>
            <p className="text-sm text-soft">{`${hardware}, ${report.emulator.name}`}</p>
          </div>
          <div className="shrink-0">
            <p className="mb-1.5 font-semibold">{report.performance.label}</p>
            <RatingRail rank={report.performance.rank} />
          </div>
        </div>
        <ReportSteps status={report.status} createdAt={report.createdAt} />
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button asChild icon={Plus}>
            <Link href={`${REPORT_KINDS[reportType].path}/new`}>Add another report</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href={reportHref(reportType, reportId)}>View report</Link>
          </Button>
        </div>
      </Card>
    </div>
  )
}

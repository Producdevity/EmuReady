'use client'

import { MessageSquare } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode } from 'react'
import { EmulatorIcon } from '@/components/icons'
import {
  Badge,
  EditButton,
  LocalizedDate,
  PerformanceBadge,
  SuccessRateBar,
  VerifiedDeveloperBadge,
  ViewButton,
} from '@/components/ui'
import { useEmulatorLogos } from '@/hooks'
import type { GameReportRow } from '../shared/game-report-list.schemas'

interface Hardware {
  name: string
  details: string | null
}

interface Props<Report extends GameReportRow> {
  hardwareLabel: string
  reports: Report[]
  hardwareOf: (report: Report) => Hardware
  detailHref: (id: string) => string
  editHref: ((id: string) => string) | null
}

const headerClass =
  'px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider'

export function GameReportsTable<Report extends GameReportRow>(props: Props<Report>) {
  const emulatorLogos = useEmulatorLogos()
  const showLogos = emulatorLogos.isHydrated && emulatorLogos.showEmulatorLogos

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
        <thead className="bg-gray-50 dark:bg-gray-900">
          <tr>
            <th className={headerClass}>{props.hardwareLabel}</th>
            <th className={headerClass}>Emulator</th>
            <th className={headerClass}>Performance</th>
            <th className={headerClass}>Verified</th>
            <th className={headerClass}>Author</th>
            <th className={`${headerClass} hidden lg:table-cell`}>Posted</th>
            <th className={`${headerClass} text-right`}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
          {props.reports.map((report) => {
            const hardware = props.hardwareOf(report)
            return (
              <tr key={report.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                <td className="px-4 py-3 min-w-48">
                  <Link
                    href={props.detailHref(report.id)}
                    className="font-medium text-gray-900 hover:text-blue-600 hover:underline dark:text-gray-100 dark:hover:text-blue-400"
                  >
                    {hardware.name}
                  </Link>
                  {hardware.details && (
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {hardware.details}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <EmulatorIcon
                      name={report.emulator.name}
                      logo={report.emulator.logo}
                      showLogo={showLogos}
                      size="sm"
                    />
                    {report.isVerifiedDeveloper && <VerifiedDeveloperBadge size="sm" />}
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <PerformanceBadge
                    rank={report.performance.rank}
                    label={report.performance.label}
                    description={report.performance.description}
                  />
                </td>
                <td className="px-4 py-3">
                  <SuccessRateBar
                    rate={report.successRate * 100}
                    voteCount={report.voteCount}
                    compact
                  />
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-sm">
                  <Author author={report.author} />
                </td>
                <td className="hidden lg:table-cell px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                  <LocalizedDate date={report.createdAt} format="date" />
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="flex items-center justify-end gap-2">
                    {report.commentCount > 0 && (
                      <span
                        className="inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400"
                        title={`${report.commentCount} comments`}
                      >
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden />
                        {report.commentCount}
                        <span className="sr-only">comments</span>
                      </span>
                    )}
                    {props.editHref && (
                      <EditButton href={props.editHref(report.id)} title="Edit Report" />
                    )}
                    <ViewButton href={props.detailHref(report.id)} title="View Report" />
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Author(props: { author: GameReportRow['author'] }): ReactNode {
  if (!props.author) return <span className="text-gray-500 dark:text-gray-400">Anonymous</span>
  return (
    <span className="inline-flex items-center gap-2">
      <Link
        href={`/users/${props.author.id}`}
        className="text-blue-600 hover:underline dark:text-indigo-400"
      >
        {props.author.name ?? 'Anonymous'}
      </Link>
      {props.author.isBanned && (
        <Badge variant="danger" size="sm">
          BANNED
        </Badge>
      )}
    </span>
  )
}

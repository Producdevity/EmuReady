import { MessageCircle, ThumbsUp } from 'lucide-react'
import Link from 'next/link'
import { ImageRenderer, LoadingSpinner, PerformanceBadge, SuccessRateBar } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { filteredReportsHref } from '@/features/reports/list/shared/report-links'
import { api } from '@/lib/api'
import getImageUrl from '@/utils/getImageUrl'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'

const linkClass = 'text-blue-600 dark:text-indigo-400 hover:underline'

export function HomeFeaturedContent() {
  const reportsQuery = api.reports.featured.useQuery()

  return (
    <section className="mb-16">
      <div className="text-center mb-12">
        <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">
          Latest Compatibility Reports
        </h2>
        <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
          Discover what&apos;s working well across different devices and emulators
        </p>
      </div>

      {reportsQuery.isPending ? (
        <div className="flex justify-center items-center py-16">
          <LoadingSpinner text="Loading featured content..." />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 px-2 sm:px-4">
          {(reportsQuery.data ?? []).map((report) => (
            <div
              key={`${report.reportType}-${report.id}`}
              className="group bg-white/80 dark:bg-gray-800/80 rounded-2xl overflow-hidden shadow-xl hover:shadow-2xl transition duration-500 transform hover:scale-[1.02] backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50"
            >
              <div className="relative overflow-hidden">
                <ImageRenderer
                  src={getImageUrl(report.game.imageUrl, report.game.title)}
                  alt={report.game.title}
                  width={400}
                  height={200}
                  className="w-full h-48 object-cover transition-transform duration-500 group-hover:scale-110"
                  unoptimized
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              </div>
              <div className="p-4">
                <div className="flex justify-between items-start mb-3 min-h-[3.5rem]">
                  <h3 className="font-semibold text-gray-900 dark:text-white break-words leading-tight min-h-[2.5rem] flex items-center">
                    <Link href={reportHref(report.reportType, report.id)}>{report.game.title}</Link>
                  </h3>
                  <PerformanceBadge
                    rank={report.performance.rank}
                    label={report.performance.label}
                    description={report.performance.description}
                  />
                </div>
                <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400 mb-3">
                  <Link
                    href={filteredReportsHref(report.reportType, 'system', report.game.system.id)}
                    className={linkClass}
                  >
                    {report.game.system.name}
                  </Link>
                  <Link
                    href={filteredReportsHref(report.reportType, 'emulator', report.emulator.id)}
                    className={linkClass}
                  >
                    {report.emulator.name}
                  </Link>
                </div>
                <div className="flex items-center justify-between gap-2 text-sm text-gray-600 dark:text-gray-400 mb-3">
                  {report.reportType === 'handheld' ? (
                    <Link
                      href={filteredReportsHref(report.reportType, 'device', report.device.id)}
                      className={linkClass}
                    >
                      {brandedName(report.device)}
                    </Link>
                  ) : (
                    <span>
                      <Link
                        href={filteredReportsHref(report.reportType, 'cpu', report.cpu.id)}
                        className={linkClass}
                      >
                        {brandedName(report.cpu)}
                      </Link>
                      {' / '}
                      {report.gpu ? (
                        <Link
                          href={filteredReportsHref(report.reportType, 'gpu', report.gpu.id)}
                          className={linkClass}
                        >
                          {graphicsLabel(report.gpu)}
                        </Link>
                      ) : (
                        graphicsLabel(null)
                      )}
                    </span>
                  )}
                  <Link
                    href={filteredReportsHref(
                      report.reportType,
                      'performance',
                      report.performance.id,
                    )}
                    className={linkClass}
                  >
                    {report.performance.label}
                  </Link>
                </div>
                <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400 mb-3">
                  <span>
                    by{' '}
                    {report.author ? (
                      <Link href={`/users/${report.author.id}`} className={linkClass}>
                        {report.author.name ?? 'Anonymous'}
                      </Link>
                    ) : (
                      'Anonymous'
                    )}
                  </span>
                </div>
                <div className="flex flex-col gap-1 mt-4">
                  <SuccessRateBar
                    rate={report.successRate * 100}
                    voteCount={report.voteCount}
                    hideVoteCount={false}
                  />
                </div>
                <div className="flex items-center gap-4 mt-4 text-xs text-gray-500 dark:text-gray-400">
                  <span title="Votes" className="flex items-center gap-1">
                    <ThumbsUp className="inline w-4 h-4 text-blue-400" />
                    {report.voteCount} votes
                  </span>
                  <span title="Comments" className="flex items-center gap-1">
                    <MessageCircle className="inline w-4 h-4 text-indigo-400" />
                    {report._count.comments} comments
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

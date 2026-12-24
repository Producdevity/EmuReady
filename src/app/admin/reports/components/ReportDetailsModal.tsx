'use client'

import { type AdminReportWithDetails } from '@/app/admin/reports/adminReport'
import { Button, Modal, Badge, LocalizedDate } from '@/components/ui'

interface Props {
  isOpen: boolean
  onClose: () => void
  report?: AdminReportWithDetails
}

function ReportDetailsModal(props: Props) {
  if (!props.report) return null

  const report = props.report

  return (
    <Modal isOpen={props.isOpen} onClose={props.onClose} title="Report Details" size="lg">
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
            Report Information
          </h3>
          <dl className="grid grid-cols-2 gap-4">
            <div>
              <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Reason
              </dt>
              <dd>
                <Badge variant="danger">{report.reason.replace(/_/g, ' ')}</Badge>
              </dd>
            </div>
            <div>
              <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Status
              </dt>
              <dd>
                <Badge>{report.status.replace(/_/g, ' ')}</Badge>
              </dd>
            </div>
            <div>
              <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Reported On
              </dt>
              <dd className="text-sm text-gray-600 dark:text-gray-400">
                <LocalizedDate date={report.createdAt} format="dateTime" />
              </dd>
            </div>
            {report.reviewedAt && (
              <div>
                <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Reviewed On
                </dt>
                <dd className="text-sm text-gray-600 dark:text-gray-400">
                  <LocalizedDate date={report.reviewedAt} format="dateTime" />
                </dd>
              </div>
            )}
          </dl>
          {report.description && (
            <dl className="mt-4">
              <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Description
              </dt>
              <dd className="text-sm text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-3 rounded">
                {report.description}
              </dd>
            </dl>
          )}
        </div>

        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">Reported By</h3>
          <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-900 dark:text-white">
                  {report.reportedBy.name || 'Unknown User'}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {report.reportedBy.email}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
            Reported Compatibility Report
          </h3>
          <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded">
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Type
                </dt>
                <dd className="text-sm text-gray-900 dark:text-white">
                  {report.compatibilityReport.reportLabel}
                </dd>
              </div>
              <div>
                <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Game
                </dt>
                <dd className="text-sm text-gray-900 dark:text-white">
                  {report.compatibilityReport.gameTitle}
                </dd>
              </div>
              <div>
                <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {report.compatibilityReport.hardwareFieldLabel}
                </dt>
                <dd className="text-sm text-gray-900 dark:text-white">
                  {report.compatibilityReport.hardwareLabel}
                </dd>
              </div>
              <div>
                <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Emulator
                </dt>
                <dd className="text-sm text-gray-900 dark:text-white">
                  {report.compatibilityReport.emulatorName}
                </dd>
              </div>
              <div>
                <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Author
                </dt>
                <dd className="text-sm text-gray-900 dark:text-white">
                  {report.compatibilityReport.author
                    ? report.compatibilityReport.author.name || 'Unknown'
                    : 'Anonymous'}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {report.reviewNotes && (
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
              Review Notes
            </h3>
            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded">
              <p className="text-sm text-blue-900 dark:text-blue-100">{report.reviewNotes}</p>
              {report.reviewedBy && (
                <p className="text-xs text-blue-700 dark:text-blue-300 mt-2">
                  — {report.reviewedBy.name}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="flex gap-3 justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
          <Button variant="secondary" onClick={props.onClose}>
            Close
          </Button>
          {report.compatibilityReport.author && (
            <Button variant="secondary" asChild>
              <a
                href={`/users/${report.compatibilityReport.author.id}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View User (Public)
              </a>
            </Button>
          )}
          <Button onClick={() => window.open(report.compatibilityReport.href, '_blank')}>
            View Report
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default ReportDetailsModal

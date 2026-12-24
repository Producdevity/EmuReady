'use client'

import Link from 'next/link'
import { RetroCatalogButton } from '@/components/retrocatalog'
import { Button, Modal } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { formatCountLabel } from '@/utils/text'

type DeviceData = RouterOutput['devices']['get']['devices'][number]

interface Props {
  isOpen: boolean
  onClose: () => void
  deviceData: DeviceData | null
}

function DeviceViewModal(props: Props) {
  if (!props.deviceData) return null

  return (
    <Modal isOpen={props.isOpen} onClose={props.onClose} title="Device Details" size="md">
      <div className="space-y-6">
        <dl className="grid grid-cols-1 gap-4">
          <div>
            <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Brand
            </dt>
            <dd className="text-sm text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-700 p-3 rounded-md">
              {props.deviceData.brand.name}
            </dd>
          </div>

          <div>
            <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Model Name
            </dt>
            <dd className="text-sm text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-700 p-3 rounded-md">
              {props.deviceData.modelName}
            </dd>
          </div>

          <div>
            <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              System on Chip (SoC)
            </dt>
            <dd className="text-sm text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-700 p-3 rounded-md">
              {props.deviceData.soc ? (
                <div>
                  <div className="font-medium">{props.deviceData.soc.name}</div>
                  {props.deviceData.soc.manufacturer && (
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Manufacturer: {props.deviceData.soc.manufacturer}
                    </div>
                  )}
                  {props.deviceData.soc.architecture && (
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      Architecture: {props.deviceData.soc.architecture}
                    </div>
                  )}
                  {props.deviceData.soc.processNode && (
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      Process: {props.deviceData.soc.processNode}
                    </div>
                  )}
                </div>
              ) : (
                'Not specified'
              )}
            </dd>
          </div>

          <div>
            <dt className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Compatibility Reports
            </dt>
            <dd className="text-sm text-gray-900 dark:text-gray-100 bg-gray-50 dark:bg-gray-700 p-3 rounded-md">
              <span>
                {formatCountLabel('compatibility report', props.deviceData._count?.listings ?? 0)}
              </span>
              {(props.deviceData._count?.listings ?? 0) > 0 && (
                <div className="mt-2">
                  <Link
                    href={`/listings?deviceIds=${props.deviceData.id}`}
                    className="inline-flex items-center px-3 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-full hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors"
                    onClick={props.onClose}
                  >
                    View Reports
                  </Link>
                </div>
              )}
            </dd>
          </div>
        </dl>

        <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
          <RetroCatalogButton
            brandName={props.deviceData.brand.name}
            modelName={props.deviceData.modelName}
            variant="button"
            analyticsSource="device_view_modal"
          />
          <div className="flex-1" />
          <Button variant="secondary" onClick={props.onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default DeviceViewModal

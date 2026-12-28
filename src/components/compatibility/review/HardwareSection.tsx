import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { type CompatibilityReportReviewHardware } from './reviewItem'

interface Props {
  hardware: CompatibilityReportReviewHardware
}

export function HardwareSection(props: Props) {
  if (props.hardware.type === 'device') {
    return (
      <div>
        <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Device</h3>
        <p className="text-gray-900 dark:text-white">{brandedName(props.hardware.device)}</p>
      </div>
    )
  }

  return (
    <div>
      <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Hardware</h3>
      <div className="space-y-1">
        <p className="text-sm text-gray-900 dark:text-white">
          <span className="font-medium">CPU:</span> {brandedName(props.hardware.cpu)}
        </p>
        <p className="text-sm text-gray-900 dark:text-white">
          <span className="font-medium">GPU:</span> {graphicsLabel(props.hardware.gpu)}
        </p>
      </div>
    </div>
  )
}

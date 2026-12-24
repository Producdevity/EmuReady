import { type CompatibilityReportReviewHardware } from './reviewItem'

interface Props {
  hardware: CompatibilityReportReviewHardware
}

export function HardwareSection(props: Props) {
  if (props.hardware.type === 'device') {
    return (
      <div>
        <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Device</h3>
        <p className="text-gray-900 dark:text-white">
          {props.hardware.device.brand.name} {props.hardware.device.modelName}
        </p>
      </div>
    )
  }

  return (
    <div>
      <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Hardware</h3>
      <div className="space-y-1">
        <p className="text-sm text-gray-900 dark:text-white">
          <span className="font-medium">CPU:</span> {props.hardware.cpu.brand.name}{' '}
          {props.hardware.cpu.modelName}
        </p>
        {props.hardware.gpu && (
          <p className="text-sm text-gray-900 dark:text-white">
            <span className="font-medium">GPU:</span> {props.hardware.gpu.brand.name}{' '}
            {props.hardware.gpu.modelName}
          </p>
        )}
      </div>
    </div>
  )
}

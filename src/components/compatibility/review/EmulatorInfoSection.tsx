import { EmulatorIcon } from '@/components/icons'
import { type CompatibilityReportReviewEmulator } from './reviewItem'

interface Props {
  emulator: CompatibilityReportReviewEmulator
  showLogo: boolean
}

export function EmulatorInfoSection(props: Props) {
  return (
    <div>
      <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Emulator</h3>
      <div className="flex items-center gap-2">
        <EmulatorIcon
          logo={props.emulator.logo}
          name={props.emulator.name}
          size="md"
          showLogo={props.showLogo}
        />
        <span className="text-gray-900 dark:text-white">{props.emulator.name}</span>
      </div>
    </div>
  )
}

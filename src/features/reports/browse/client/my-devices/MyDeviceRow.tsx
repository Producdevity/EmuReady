import { Checkbox } from '@/components/ui'
import { formatCountLabel } from '@/utils/text'

interface Props {
  name: string
  detail: string | null
  reportCount: number
  isSelected: boolean
  isBusy: boolean
  onToggle: () => void
}

export function MyDeviceRow(props: Props) {
  return (
    <li>
      <label className="flex min-h-14.5 cursor-pointer items-center gap-3.5 px-4 py-2 hover:bg-accent/5 desk:px-5">
        <Checkbox
          checked={props.isSelected}
          aria-disabled={props.isBusy}
          onChange={props.onToggle}
        />
        <span className="min-w-0 flex-1">
          <span className="block leading-5 font-medium wrap-anywhere">{props.name}</span>
          {props.detail && (
            <span className="block text-sm leading-5 text-soft">{props.detail}</span>
          )}
        </span>
        <span className="text-soft tabular-nums">
          {props.reportCount > 0 ? formatCountLabel('report', props.reportCount) : 'No reports'}
        </span>
      </label>
    </li>
  )
}

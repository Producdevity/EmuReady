import { ChevronRight } from 'lucide-react'
import { joinNames } from '@/features/reports/browse/client/filters/filter-text'
import { type SettingField } from '@/features/reports/browse/shared/report-browse.schemas'
import { formatCountLabel } from '@/utils/text'

interface Props {
  field: SettingField
  chosen: string[]
  onOpen: () => void
}

export function SettingFieldRow(props: Props) {
  const { field, chosen } = props

  return (
    <li>
      <button
        type="button"
        onClick={props.onOpen}
        className="flex min-h-12.5 w-full cursor-pointer items-center gap-3 px-4 py-2 text-left hover:bg-accent/5"
      >
        <span className="min-w-0 flex-1 text-[0.9375rem] font-medium wrap-anywhere">
          {field.label}
        </span>
        {chosen.length > 0 ? (
          <span className="max-w-1/2 text-right text-[0.9375rem] font-semibold text-accent">
            {joinNames(chosen)}
          </span>
        ) : (
          <span className="text-[0.9375rem] text-soft">
            {field.isToggle ? 'On or Off' : formatCountLabel('value', field.valueCount)}
          </span>
        )}
        <ChevronRight aria-hidden className="size-4.5 shrink-0" />
      </button>
    </li>
  )
}

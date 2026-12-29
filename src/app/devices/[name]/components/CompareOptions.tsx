import { countReports } from '@/features/reports/browse/client/filters/rating-totals'
import { panelHeadingClassName } from '@/features/reports/browse/client/panels/panel-classes'
import { type FilterOption } from '@/features/reports/browse/shared/report-browse.schemas'
import { formatCountLabel } from '@/utils/text'

interface Props {
  title: string
  options: readonly FilterOption[]
  onPick: (deviceId: string) => void
}

export function CompareOptions(props: Props) {
  if (props.options.length === 0) return null

  return (
    <section aria-label={props.title}>
      <h3 className={panelHeadingClassName}>{props.title}</h3>
      <ul>
        {props.options.map((option) => (
          <li key={option.id}>
            <button
              type="button"
              onClick={() => props.onPick(option.id)}
              className="flex min-h-14.5 w-full cursor-pointer items-center gap-3.5 px-4 py-2 text-left hover:bg-accent/5 desk:px-5"
            >
              <span className="min-w-0 flex-1">
                <span className="block leading-5 font-medium wrap-anywhere">{option.name}</span>
                {option.detail && (
                  <span className="block text-sm leading-5 text-soft">{option.detail}</span>
                )}
              </span>
              <span className="text-soft tabular-nums">
                {formatCountLabel('report', countReports(option.ratings))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

import { RATING_COUNT } from '@/data/ratings'
import { useRatingLabels } from '@/features/reports/browse/client/filters/useRatingLabels'

interface Props {
  title: string
}

export function OptionColumnHeader(props: Props) {
  const labels = useRatingLabels()

  return (
    <div
      aria-hidden
      className="sticky top-0 z-10 grid grid-cols-[minmax(0,1fr)_11rem_3.625rem] items-end gap-3 bg-surface px-5 py-2 text-[0.8125rem] leading-4 text-soft max-desk:hidden"
    >
      <span>{props.title}</span>
      <span className="flex justify-between">
        <span>{labels.get(RATING_COUNT)}</span>
        <span>{labels.get(1)}</span>
      </span>
      <span className="text-right">Reports</span>
    </div>
  )
}

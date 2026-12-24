import { Button } from '@/components/ui'

interface Props {
  name: string
  detail: string | null
  onUseSameChip?: () => void
}

export function OptionWithoutReports(props: Props) {
  return (
    <li className="flex min-h-13 items-center gap-3 px-4 py-1.5 desk:px-5">
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] leading-5 font-medium text-soft wrap-anywhere">
          {props.name}
        </span>
        {props.detail && (
          <span className="block text-[0.8125rem] leading-4.5 text-soft">{props.detail}</span>
        )}
      </span>
      {props.onUseSameChip ? (
        <Button
          variant="link"
          size="sm"
          aria-label={`Use the same chip as ${props.name}`}
          onClick={props.onUseSameChip}
          className="px-0"
        >
          Use the same chip
        </Button>
      ) : (
        <span className="text-[0.9375rem] font-semibold text-soft tabular-nums">0</span>
      )}
    </li>
  )
}

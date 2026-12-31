interface Props {
  count: number
  unit: string
}

export function HomeCount(props: Props) {
  return (
    <span className="whitespace-nowrap text-soft tabular-nums">
      <strong className="font-semibold text-ink">{props.count.toLocaleString('en')}</strong>
      {` ${props.unit}`}
    </span>
  )
}

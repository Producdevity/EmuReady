interface Props {
  count: number
}

export function ReportCount(props: Props) {
  return props.count > 0 ? (
    <span className="font-semibold tabular-nums">{props.count.toLocaleString('en')}</span>
  ) : (
    <span className="text-soft">No reports</span>
  )
}

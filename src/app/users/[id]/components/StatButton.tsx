interface Props {
  label: string
  /** Null while it loads. */
  count: number | null
  onClick: () => void
}

export function StatButton(props: Props) {
  return (
    <button
      type="button"
      disabled={props.count === null}
      onClick={props.onClick}
      className="min-w-0 flex-1 cursor-pointer px-2 py-3 text-center first:rounded-l-[inherit] last:rounded-r-[inherit] hover:bg-accent/5"
    >
      <span className="block text-lg leading-6 font-semibold tabular-nums">
        {props.count?.toLocaleString('en') ?? '\u00a0'}
      </span>{' '}
      <span className="block text-sm text-soft">{props.label}</span>
    </button>
  )
}

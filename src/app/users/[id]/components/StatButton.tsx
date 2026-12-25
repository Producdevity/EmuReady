interface Props {
  label: string
  count: number
  onClick: () => void
}

export function StatButton(props: Props) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="min-w-0 flex-1 cursor-pointer px-2 py-3 text-center first:rounded-l-[inherit] last:rounded-r-[inherit] hover:bg-accent/5"
    >
      <span className="block text-lg leading-6 font-semibold tabular-nums">
        {props.count.toLocaleString('en')}
      </span>
      <span className="block text-sm text-soft">{props.label}</span>
    </button>
  )
}

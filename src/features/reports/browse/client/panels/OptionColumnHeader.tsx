interface Props {
  title: string
}

export function OptionColumnHeader(props: Props) {
  return (
    <div
      aria-hidden
      className="sticky top-0 z-10 flex justify-between gap-3 bg-surface px-4 py-2 text-[0.8125rem] leading-4 text-soft"
    >
      <span>{props.title}</span>
      <span>Reports</span>
    </div>
  )
}

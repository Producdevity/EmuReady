interface Props {
  label: string
  labels: readonly string[]
}

export function StableLabel(props: Props) {
  return (
    <span className="inline-grid min-w-0 grid-cols-[minmax(0,auto)] justify-items-center *:col-start-1 *:row-start-1 *:max-w-full *:overflow-hidden *:text-ellipsis">
      <span>{props.label}</span>
      {props.labels
        .filter((label) => label !== props.label)
        .map((label) => (
          <span
            key={label}
            aria-hidden
            data-label={label}
            className="invisible before:content-[attr(data-label)]"
          />
        ))}
    </span>
  )
}

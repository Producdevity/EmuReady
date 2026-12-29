interface Props {
  label: string
  labels: readonly string[]
}

export function StableLabel(props: Props) {
  return (
    <span className="inline-grid justify-items-center *:col-start-1 *:row-start-1">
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

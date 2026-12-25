interface Props {
  /** One of `labels`. */
  label: string
  /** Every text this place can show. It is always as wide as the longest one. */
  labels: readonly string[]
}

/** A text that changes in place, such as "Follow" and "Following", without moving what is around it. */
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

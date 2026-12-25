interface Props {
  /** A number about as long as the one that loads, such as "00,000". */
  size: string
}

/** Keeps the room of a number in a sentence, so the lines below stay where they are. */
export function CountPlaceholder(props: Props) {
  return (
    <span
      aria-hidden
      data-size={props.size}
      className="animate-pulse rounded-sm bg-skeleton text-transparent before:content-[attr(data-size)]"
    />
  )
}

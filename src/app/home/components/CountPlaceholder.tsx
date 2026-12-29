interface Props {
  size: string
}

export function CountPlaceholder(props: Props) {
  return (
    <span
      aria-hidden
      data-size={props.size}
      className="animate-pulse rounded-sm bg-skeleton text-transparent before:content-[attr(data-size)]"
    />
  )
}

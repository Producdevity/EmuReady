import { cn } from '@/lib/utils'

interface Props {
  /** The middle of the knob, as a CSS length. */
  position: string
  isUnset?: boolean
  className?: string
}

export function SliderKnob(props: Props) {
  return (
    <span
      className={cn(
        'absolute top-1 grid size-8.5 -translate-x-1/2 place-items-center rounded-full bg-knob-face text-accent shadow-raised transition-[left] duration-320 ease-spring',
        props.isUnset ? 'text-dot' : props.className,
      )}
      style={{ left: props.position }}
    >
      <span className="size-3.5 rounded-full bg-current ring-4 ring-current/20" />
    </span>
  )
}

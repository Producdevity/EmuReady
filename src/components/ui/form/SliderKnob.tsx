import { useLayoutEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { animate } from '@/utils/animate'

interface Props {
  /** The middle of the knob, as a CSS length. */
  position: string
  className?: string
}

export function SliderKnob(props: Props) {
  const ref = useRef<HTMLSpanElement>(null)
  const lastLeft = useRef<number>(null)
  const slide = useRef<Animation>(null)

  useLayoutEffect(() => {
    const knob = ref.current
    if (!knob) return
    const left = knob.offsetLeft
    if (lastLeft.current !== null && lastLeft.current !== left) {
      const underway = slide.current ? new DOMMatrix(getComputedStyle(knob).transform).m41 : 0
      slide.current?.cancel()
      slide.current = animate(
        knob,
        [{ transform: `translateX(${lastLeft.current - left + underway}px)` }, {}],
        { duration: 240, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)' },
      )
    }
    lastLeft.current = left
  }, [props.position])

  return (
    <span
      ref={ref}
      className={cn(
        'absolute top-1 grid size-8.5 -translate-x-1/2 place-items-center rounded-full bg-knob-face text-accent shadow-raised',
        props.className,
      )}
      style={{ left: props.position }}
    >
      <span className="size-3.5 rounded-full bg-current ring-4 ring-current/20" />
    </span>
  )
}

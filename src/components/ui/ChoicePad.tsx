import { useLayoutEffect, useRef } from 'react'
import { animate } from '@/utils/animate'

const lastPlaces = new Map<string, DOMRect>()

interface Props {
  /** Shared by the pads of one control, so the pad slides from the old choice to the new one. */
  layoutId: string
}

export function ChoicePad(props: Props) {
  const { layoutId } = props
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const pad = ref.current
    if (!pad) return
    const from = lastPlaces.get(layoutId)
    if (from) {
      const to = pad.getBoundingClientRect()
      const shift = `translate(${from.left - to.left}px, ${from.top - to.top}px)`
      const stretch = `scale(${from.width / to.width}, ${from.height / to.height})`
      animate(pad, [{ transform: `${shift} ${stretch}` }, {}], {
        duration: 240,
        easing: 'cubic-bezier(0.3, 1.15, 0.5, 1)',
      })
    }
    return () => {
      // The pad of the new choice reads this in the same commit.
      lastPlaces.set(layoutId, pad.getBoundingClientRect())
      queueMicrotask(() => lastPlaces.delete(layoutId))
    }
  }, [layoutId])

  return (
    <span
      ref={ref}
      aria-hidden
      className="absolute inset-0 -z-10 origin-top-left rounded-[inherit] bg-knob-face shadow-low"
    />
  )
}

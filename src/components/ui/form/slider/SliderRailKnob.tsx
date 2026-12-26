import { useRef } from 'react'
import dots from '@/components/ui/rating-dots.module.css'
import { cn } from '@/lib/utils'
import { type SliderKnob } from './slider-parts'
import { useDrawnPosition } from './useDrawnPosition'
import rail from './slider-rail.module.css'

export function SliderRailKnob(props: { knob: SliderKnob }) {
  const { position, className, isEmpty, isHeld } = props.knob
  const ref = useRef<HTMLSpanElement>(null)
  const style = useDrawnPosition(ref, position)

  return (
    <span ref={ref} style={style} className={cn(rail.knob, isHeld && 'z-10')}>
      <span className={cn(rail.face, 'bg-knob-face shadow-knob', isHeld && rail.held)}>
        <span className={rail.dish}>
          {isEmpty ? (
            <span className={rail.hole} />
          ) : (
            <span className={cn(dots.dot, rail.knobDot, className ?? 'text-accent')} />
          )}
        </span>
      </span>
    </span>
  )
}

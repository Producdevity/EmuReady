import { useRef } from 'react'
import { cn } from '@/lib/utils'
import { type SliderPosition } from './slider-position'
import { useDrawnPosition } from './useDrawnPosition'
import rail from './slider-rail.module.css'

export function SliderRailFill(props: { position: SliderPosition }) {
  const ref = useRef<HTMLSpanElement>(null)
  const style = useDrawnPosition(ref, props.position)
  return <span ref={ref} style={style} className={cn(rail.fill, 'bg-accent/30')} />
}

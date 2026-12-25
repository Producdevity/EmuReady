import { cn } from '@/lib/utils'
import { getStopPosition, type SliderStop } from './slider-parts'

interface Props {
  stops: readonly SliderStop[]
  isLit: (index: number) => boolean
}

export function SliderDots(props: Props) {
  return props.stops.map((stop, index) => {
    const left = getStopPosition(index, props.stops.length)
    return (
      <span
        key={left}
        className={cn(
          'absolute top-1/2 size-2.75 -translate-1/2 rounded-full transition-colors duration-250',
          props.isLit(index) ? cn('bg-current text-accent', stop.className) : 'bg-dot',
        )}
        style={{ left }}
      />
    )
  })
}

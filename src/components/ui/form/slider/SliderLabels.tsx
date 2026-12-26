import { cn } from '@/lib/utils'
import { type SliderStop } from './slider-parts'

interface Props {
  stops: readonly SliderStop[]
  isChosen: (index: number) => boolean
  isSoft?: (index: number) => boolean
}

/** The name of every stop under it. */
export function SliderLabels(props: Props) {
  return (
    <span aria-hidden className="mt-2.5 flex">
      {props.stops.map((stop, index) => (
        <span
          key={index}
          className={cn(
            'min-w-0 flex-1 text-center text-[0.78rem] leading-4 tracking-tight wrap-normal @min-[40rem]:text-[0.9375rem] @min-[40rem]:leading-5 @max-[27rem]:text-[0.6875rem] @max-[27rem]:even:pt-[1rem] @max-[12rem]:text-start @max-[12rem]:[writing-mode:vertical-rl] @max-[12rem]:even:pt-0',
            props.isChosen(index) && 'font-semibold',
            props.isSoft?.(index) && 'text-soft',
          )}
        >
          {stop.label || '\u00a0'}
        </span>
      ))}
    </span>
  )
}

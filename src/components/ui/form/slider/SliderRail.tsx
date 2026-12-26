import dots from '@/components/ui/rating-dots.module.css'
import { cn } from '@/lib/utils'
import { CHANNEL_HEIGHT, KNOB_SIZE, type SliderDrawingProps } from './slider-parts'
import { SliderRailFill } from './SliderRailFill'
import { SliderRailKnob } from './SliderRailKnob'
import rail from './slider-rail.module.css'

/** Draws a sunken channel with a hole per stop, and round knobs that slide in it. */
export function SliderRail(props: SliderDrawingProps) {
  const { stops = [], knobs, isFilled } = props
  const middle = (stops.length - 1) / 2
  const hasRestingKnob = knobs[0].isEmpty

  return (
    <span
      aria-hidden
      className={cn(dots.dots, rail.rail)}
      style={{
        '--step': stops.length > 0 ? `calc(100cqw / ${stops.length})` : `${CHANNEL_HEIGHT}px`,
        '--widest-knob': `${KNOB_SIZE}px`,
      }}
    >
      <span className={cn(rail.channel, 'bg-well shadow-sunken contrast-line')}>
        {isFilled && <SliderRailFill position={knobs[0].position} />}
      </span>
      {stops.map((stop, index) => (
        <span
          key={index}
          className={cn(
            rail.stop,
            hasRestingKnob && index === middle - 0.5 && rail.beforeKnob,
            hasRestingKnob && index === middle + 0.5 && rail.afterKnob,
          )}
          style={{ '--stop': index }}
        >
          <span className={rail.hole} />
          <span
            className={cn(
              dots.dot,
              rail.stopDot,
              stop.isLit && rail.lit,
              stop.className ?? 'text-accent',
            )}
          />
        </span>
      ))}
      {knobs.map((knob, index) => (
        <SliderRailKnob key={index} knob={knob} />
      ))}
    </span>
  )
}

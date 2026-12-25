import dots from '@/components/ui/rating-dots.module.css'
import { getRatingColors } from '@/data/ratings'
import { cn } from '@/lib/utils'

const ROWS = [' XX XX ', 'XXXXXXX', 'XXXXXXX', ' XXXXX ', '  XXX  ', '   X   ']
const COLUMNS = 7
const STEP_MS = 28

const places = ROWS.flatMap((row, y) =>
  Array.from(row).flatMap((mark, x) => (mark === 'X' ? [{ x, y }] : [])),
)

/** A heart in the colors of the ratings. The dots appear one after the other. */
export function DotHeart(props: { className?: string }) {
  return (
    <span aria-hidden className={cn(dots.dots, '@container', props.className)}>
      <span className="grid grid-cols-7 gap-[1.5px] [--dot-size:calc((100cqw-9px)/7)]">
        {places.map(({ x, y }) => (
          <span
            key={`${x}-${y}`}
            className={cn(
              dots.dot,
              getRatingColors(COLUMNS - x).fill,
              'transition-[scale,opacity] duration-500 ease-spring starting:scale-0 starting:opacity-0',
            )}
            style={{
              gridArea: `${y + 1} / ${x + 1}`,
              transitionDelay: `${(x + ROWS.length - 1 - y) * STEP_MS}ms`,
            }}
          />
        ))}
      </span>
    </span>
  )
}

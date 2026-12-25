import { PEG_CAPS } from './logo-colors'
import { type PegGrid } from './peg-grid'
import { dots } from './peg-paths'

interface Props {
  grid: PegGrid
  /** In cells. Where a cell has only two pixels, a wider peg keeps its color. */
  pegWidth: number
  pressesOnHover?: boolean
}

/** Too small for depth: only the pegs, as discs. */
export function FlatPegs(props: Props) {
  return (
    <g strokeWidth={props.pegWidth} strokeLinecap="round">
      {props.grid.levels.map((pegs, level) => (
        <path
          key={level}
          d={dots(pegs)}
          stroke={PEG_CAPS[level]}
          className={
            props.pressesOnHover
              ? 'transition-[stroke-width] duration-200 motion-safe:group-hover/logo:[stroke-width:0.72]'
              : undefined
          }
          style={props.pressesOnHover ? { transitionDelay: `${level * 25}ms` } : undefined}
        />
      ))}
    </g>
  )
}

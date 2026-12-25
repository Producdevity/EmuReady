import { type SVGProps } from 'react'
import { FlatPegs } from './FlatPegs'
import { type LogoScheme } from './logo-colors'
import { type LogoSize, logoSizeFor, PEG_GRIDS } from './peg-grid'
import { RaisedPegs } from './RaisedPegs'

interface Props extends Pick<SVGProps<SVGSVGElement>, 'x' | 'y' | 'className'> {
  /** In pixels. Small logos have fewer pegs and no depth. */
  width: number
  /** The grid, where the width alone should not choose it. */
  size?: LogoSize
  /** Small logos only: the pegs press in while a parent of the class `group/logo` is hovered. */
  pressesOnHover?: boolean
  /** For a picture with its own background. Without it the logo follows the theme of the page. */
  scheme?: LogoScheme
}

/** The controller of pegs. The name belongs next to it, so the picture itself is not read out. */
export function Logo(props: Props) {
  const size = props.size ?? logoSizeFor(props.width)
  const grid = PEG_GRIDS[size]

  return (
    <svg
      aria-hidden
      xmlns="http://www.w3.org/2000/svg"
      x={props.x}
      y={props.y}
      width={props.width}
      height={(props.width / grid.columns) * grid.rows}
      viewBox={`0 0 ${grid.columns} ${grid.rows}`}
      overflow="visible"
      className={props.className}
    >
      {size === 'large' || size === 'medium' ? (
        <RaisedPegs grid={grid} scheme={props.scheme} />
      ) : (
        <FlatPegs
          grid={grid}
          pegWidth={size === 'tiny' ? 1.15 : 0.9}
          pressesOnHover={props.pressesOnHover}
        />
      )}
    </svg>
  )
}

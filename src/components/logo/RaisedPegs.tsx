import { useId } from 'react'
import { LOGO_COLORS, type LogoScheme, PEG_CAPS } from './logo-colors'
import { type PegGrid } from './peg-grid'
import { dots, PEG_RADIUS, shines, walls } from './peg-paths'

const HOLE_RADIUS = 0.2
const SHADOW_RADII = [PEG_RADIUS * 1.22, PEG_RADIUS * 1.04]
const { light, dark } = LOGO_COLORS

interface Props {
  grid: PegGrid
  scheme?: LogoScheme
}

export function RaisedPegs(props: Props) {
  const { holes, levels } = props.grid
  const roundness = useId()
  const pegs = levels.flat()

  /** A browser without `light-dark()` ignores the style and shows the light color. */
  const paint = (lightColor: string | undefined, darkColor: string | undefined) => {
    if (props.scheme) return { stroke: props.scheme === 'dark' ? darkColor : lightColor }
    return { stroke: lightColor, style: { stroke: `light-dark(${lightColor}, ${darkColor})` } }
  }

  return (
    <g fill="none" strokeLinecap="round" strokeWidth={PEG_RADIUS * 2}>
      {/* The same light from above falls on every row. */}
      <linearGradient
        id={roundness}
        gradientUnits="userSpaceOnUse"
        spreadMethod="repeat"
        x1={0}
        x2={0}
        y1={0.5 - PEG_RADIUS}
        y2={1.5 - PEG_RADIUS}
      >
        <stop offset={0} stopColor="#ffffff" stopOpacity={0.22} />
        <stop offset={0.9 * PEG_RADIUS} stopColor="#ffffff" stopOpacity={0} />
        <stop offset={0.9 * PEG_RADIUS} stopColor="#000000" stopOpacity={0} />
        <stop offset={2 * PEG_RADIUS} stopColor="#000000" stopOpacity={0.07} />
      </linearGradient>
      <path
        d={dots(holes, HOLE_RADIUS * 0.22)}
        strokeWidth={HOLE_RADIUS * 2}
        {...paint(light.lip, dark.lip)}
      />
      <path d={dots(holes)} strokeWidth={HOLE_RADIUS * 2} {...paint(light.hole, dark.hole)} />
      {SHADOW_RADII.map((radius, index) => (
        <path
          key={radius}
          d={dots(pegs, PEG_RADIUS * 0.42)}
          strokeWidth={radius * 2}
          {...paint(light.shadows[index], dark.shadows[index])}
        />
      ))}
      {levels.map((places, level) => (
        <g key={level}>
          <path
            d={walls(places, PEG_RADIUS * 0.2)}
            {...paint(light.walls[level], dark.walls[level])}
          />
          <path d={dots(places)} stroke={PEG_CAPS[level]} />
        </g>
      ))}
      <path d={dots(pegs)} stroke={`url(#${roundness})`} />
      <path
        d={shines(pegs)}
        stroke="#ffffff"
        strokeOpacity={0.55}
        strokeWidth={PEG_RADIUS * 0.12}
      />
    </g>
  )
}

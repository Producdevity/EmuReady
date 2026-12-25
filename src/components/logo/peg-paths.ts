import { type Place } from './peg-grid'

export const PEG_RADIUS = 0.43

/** A line of no length for each place, which a round stroke turns into a disc. */
export function dots(places: readonly Place[], down = 0) {
  return places.map(({ x, y }) => `M${x} ${round(y + down)}h0`).join('')
}

/** A short line down from each place, for the side of a peg. */
export function walls(places: readonly Place[], depth: number) {
  return places.map(({ x, y }) => `M${x} ${y}v${round(depth)}`).join('')
}

/** The light along the top edge of each peg, from 20 to 160 degrees. */
export function shines(places: readonly Place[]) {
  const radius = PEG_RADIUS * 0.86
  const angle = (20 / 180) * Math.PI
  const across = Math.cos(angle) * radius
  const up = Math.sin(angle) * radius
  return places
    .map(
      ({ x, y }) =>
        `M${round(x - across)} ${round(y - up)}a${round(radius)} ${round(radius)} 0 0 1 ${round(across * 2)} 0`,
    )
    .join('')
}

function round(value: number) {
  return Number(value.toFixed(3))
}

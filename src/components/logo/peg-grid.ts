/** The controller of the logo, drawn by hand on four grids. The app draws from the same ones. */
const GRIDS = {
  large: [
    '...###.......###...',
    '.####XXXXXXXXX####.',
    '.#------------fff#.',
    '##--+------1fbfff##',
    '#--+++----12bfbff##',
    '#---+----123fbfff##',
    '#-------1234fffff##',
    '#-----#######fffff#',
    '#---##.......##fff#',
    '#--#...........#ff#',
    '.##.............##.',
  ],
  medium: [
    '..##.....##..',
    '.###########.',
    '#--+----fbf##',
    '#-+++-1fbfb##',
    '#--+-12ffbf##',
    '#---#####fff#',
    '#--#.....#ff#',
    '.##.......##.',
  ],
  small: ['.##...##.', '#########', '#----ffff', '#---fffff', '#-##.##ff', '##.....##'],
  tiny: ['.#...#.', '#######', '#--ffff', '#.#.#ff', '#.....#'],
} as const satisfies Record<string, readonly string[]>

export type LogoSize = keyof typeof GRIDS

/** Its middle, in cells from the top left. */
export interface Place {
  x: number
  y: number
}

export interface PegGrid {
  columns: number
  rows: number
  /** Where no peg is. */
  holes: readonly Place[]
  /** The pegs of each rating, from Nothing to Perfect. */
  levels: readonly (readonly Place[])[]
}

const LEVEL_COUNT = 8
const NO_CELL = '.'
const HOLES = ['-', 'b']

function readGrid(rows: readonly string[]): PegGrid {
  const columns = rows[0]?.length ?? 0
  const cells = rows.flatMap((row, y) =>
    Array.from(row, (mark, x) => ({
      mark,
      level: Math.min(LEVEL_COUNT - 1, Math.floor((x / (columns - 1)) * LEVEL_COUNT)),
      place: { x: x + 0.5, y: y + 0.5 },
    })),
  )
  const isHole = (mark: string) => HOLES.includes(mark)
  const pegs = cells.filter((cell) => cell.mark !== NO_CELL && !isHole(cell.mark))

  return {
    columns,
    rows: rows.length,
    holes: cells.filter((cell) => isHole(cell.mark)).map((cell) => cell.place),
    levels: Array.from({ length: LEVEL_COUNT }, (_, level) =>
      pegs.filter((peg) => peg.level === level).map((peg) => peg.place),
    ),
  }
}

export const PEG_GRIDS: Readonly<Record<LogoSize, PegGrid>> = {
  large: readGrid(GRIDS.large),
  medium: readGrid(GRIDS.medium),
  small: readGrid(GRIDS.small),
  tiny: readGrid(GRIDS.tiny),
}

/** The largest grid whose pegs still read as pegs, for a logo this many pixels wide. */
export function logoSizeFor(width: number): LogoSize {
  if (width >= 120) return 'large'
  if (width >= 48) return 'medium'
  return width >= 24 ? 'small' : 'tiny'
}

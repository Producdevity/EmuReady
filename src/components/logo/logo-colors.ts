export type LogoScheme = 'light' | 'dark'

interface LogoColors {
  /** The side of a peg, from Nothing to Perfect. */
  walls: readonly string[]
  hole: string
  /** The edge of a hole that catches the light. */
  lip: string
  /** The wide one and the narrow one under a peg. */
  shadows: readonly [string, string]
}

/** From Nothing to Perfect. The logo keeps its own colors in every theme. */
export const PEG_CAPS = [
  '#8b989b',
  '#c85f7c',
  '#e26a62',
  '#ee8452',
  '#f4a94b',
  '#f0d75a',
  '#aeda66',
  '#52d490',
] as const

export const LOGO_COLORS: Readonly<Record<LogoScheme, LogoColors>> = {
  light: {
    walls: ['#6a777a', '#9e4760', '#b24f4b', '#bc643a', '#c08235', '#bca744', '#86aa4d', '#38a870'],
    hole: '#26304a',
    lip: 'rgb(255 255 255 / 0.95)',
    shadows: ['rgb(70 86 122 / 0.12)', 'rgb(70 86 122 / 0.2)'],
  },
  dark: {
    walls: ['#5b676b', '#8a3b53', '#9c4340', '#a4552f', '#a8702a', '#a3903a', '#739441', '#2c9361'],
    hole: '#07090d',
    lip: 'rgb(255 255 255 / 0.3)',
    shadows: ['rgb(0 0 0 / 0.16)', 'rgb(0 0 0 / 0.3)'],
  },
}

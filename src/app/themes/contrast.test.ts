import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const TEXT = 4.5
const CONTROL = 3

const TEXT_TOKENS = [
  'ink',
  'soft',
  'accent',
  'success',
  'warning',
  'danger',
  'rating-perfect-text',
  'rating-great-text',
  'rating-playable-text',
  'rating-poor-text',
  'rating-ingame-text',
  'rating-intro-text',
  'rating-loadable-text',
  'rating-nothing-text',
]

function readTokens(theme: string) {
  const css = readFileSync(join(import.meta.dirname, `${theme}.css`), 'utf8')
  return new Map(
    [...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name = '', value = '']) => [name, value]),
  )
}

function luminance(hex: string) {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(first: string, second: string) {
  const [dark = 0, light = 0] = [luminance(first), luminance(second)].sort((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}

const porcelain = readTokens('porcelain')

describe.each([
  ['Porcelain', porcelain],
  ['Graphite', readTokens('graphite')],
  ['Sky', new Map([...porcelain, ...readTokens('sky')])],
  ['Blush', new Map([...porcelain, ...readTokens('blush')])],
])('the colors of %s', (_name, tokens) => {
  const get = (name: string) => tokens.get(name) ?? ''
  const surfaces = [
    get('ground'),
    get('surface'),
    get('well'),
    ...(get('card-face').match(/#[\da-f]{6}/g) ?? []),
  ]
  const lowest = (color: string) => Math.min(...surfaces.map((surface) => contrast(color, surface)))

  it.each(TEXT_TOKENS)('keep %s readable on every surface', (token) => {
    expect(lowest(get(token))).toBeGreaterThanOrEqual(TEXT)
  })

  it('keep text readable on filled buttons and toasts', () => {
    expect(contrast(get('on-fill'), get('fill'))).toBeGreaterThanOrEqual(TEXT)
    expect(contrast('#ffffff', get('danger-fill'))).toBeGreaterThanOrEqual(TEXT)
    expect(contrast(get('on-toast'), get('toast'))).toBeGreaterThanOrEqual(TEXT)
  })

  it.each(['control-edge', 'brand-retrocatalog'])('keep %s visible on every surface', (token) => {
    expect(lowest(get(token))).toBeGreaterThanOrEqual(CONTROL)
  })
})

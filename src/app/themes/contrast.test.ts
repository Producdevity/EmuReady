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

/** Paints a color over a hex color. A mix with `transparent` only scales the opacity. */
function paint(color: string, background: string): string {
  if (color.startsWith('#')) return color
  const mix = color.match(/^color-mix\(in srgb, (.+) ([\d.]+)%, transparent\)$/)
  const [, base = color, share = '100'] = mix ?? []
  const [red = 0, green = 0, blue = 0, alpha = 1] = (base.match(/[\d.]+/g) ?? []).map(Number)
  const opacity = (alpha * Number(share)) / 100
  const channels = [red, green, blue].map((channel, index) => {
    const below = parseInt(background.slice(1 + index * 2, 3 + index * 2), 16)
    return Math.round(channel * opacity + below * (1 - opacity))
  })
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

const porcelain = readTokens('porcelain')

describe.each([
  ['Porcelain', porcelain],
  ['Graphite', new Map([...porcelain, ...readTokens('graphite')])],
  ['Sky', new Map([...porcelain, ...readTokens('sky')])],
  ['Blush', new Map([...porcelain, ...readTokens('blush')])],
])('the colors of %s', (_name, tokens) => {
  const get = (name: string): string =>
    (tokens.get(name) ?? '').replace(/var\(--([\w-]+)\)/g, (_match, inner: string) => get(inner))
  const getStops = (name: string) =>
    get(name).match(/#[\da-f]{6}|color-mix\(in srgb, rgb\([^)]+\)[^)]+\)|rgb\([^)]+\)/g) ?? []
  const lowestOn = (color: string, faces: string[]) =>
    Math.min(...faces.map((face) => contrast(color, face)))

  const raised = [get('ground'), get('surface'), ...getStops('card-face')]
  const surfaces = [...raised, get('well')]
  const keys = raised.flatMap((below) => getStops('key-face').map((stop) => paint(stop, below)))
  const lowest = (color: string) => lowestOn(color, surfaces)

  it.each(TEXT_TOKENS)('keep %s readable on every surface', (token) => {
    expect(lowest(get(token))).toBeGreaterThanOrEqual(TEXT)
  })

  it('have three stops in every face of a button', () => {
    expect(getStops('fill-face')).toHaveLength(3)
    expect(getStops('danger-face')).toHaveLength(3)
    expect(keys).toHaveLength(12)
  })

  it('keep text readable on filled buttons and toasts', () => {
    const fills = [get('fill'), get('fill-pressed'), ...getStops('fill-face')]
    const dangers = [get('danger-pressed'), ...getStops('danger-face')]
    expect(lowestOn(get('on-fill'), fills)).toBeGreaterThanOrEqual(TEXT)
    expect(lowestOn('#ffffff', dangers)).toBeGreaterThanOrEqual(TEXT)
    expect(contrast(get('on-toast'), get('toast'))).toBeGreaterThanOrEqual(TEXT)
  })

  it.each(['ink', 'soft', 'accent', 'danger'])('keep %s readable on a button', (token) => {
    expect(lowestOn(get(token), keys)).toBeGreaterThanOrEqual(TEXT)
  })

  it('keep the current choice readable on its pad', () => {
    expect(lowestOn(get('accent'), getStops('knob-face'))).toBeGreaterThanOrEqual(TEXT)
  })

  it.each(['control-edge', 'brand-retrocatalog'])('keep %s visible on every surface', (token) => {
    expect(lowest(get(token))).toBeGreaterThanOrEqual(CONTROL)
  })
})

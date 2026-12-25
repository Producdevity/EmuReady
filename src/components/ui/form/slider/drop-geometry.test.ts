import { describe, expect, it } from 'vitest'
import { createDropGeometry } from './drop-geometry'

/** The points of a path that has straight lines only. */
function pointsOf(path: string) {
  return path
    .slice(1, -1)
    .split('L')
    .map((point) => point.split(' ').map(Number))
}

function areaOf(path: string) {
  const points = pointsOf(path)
  const twice = points.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = points[(index + 1) % points.length]
    return sum + x * nextY - nextX * y
  }, 0)
  return Math.abs(twice) / 2
}

function halfHeightAt(points: number[][], x: number) {
  const above = points.filter(([, y]) => y <= 0)
  const next = above.findIndex(([pointX]) => pointX >= x)
  if (next < 1) return 0
  const [fromX, fromY] = above[next - 1]
  const [toX, toY] = above[next]
  return -(fromY + ((toY - fromY) * (x - fromX)) / (toX - fromX || 1))
}

describe.each([
  { width: 640, stopCount: 8, channelRadius: 22, knobRadius: 17 },
  { width: 380, stopCount: 8, channelRadius: 22, knobRadius: 17 },
  { width: 320, stopCount: 8, channelRadius: 19, knobRadius: 15 },
  { width: 284, stopCount: 8, channelRadius: 16, knobRadius: 12 },
  { width: 230, stopCount: 8, channelRadius: 13, knobRadius: 9 },
  { width: 400, stopCount: 3, channelRadius: 22, knobRadius: 17 },
])('a channel of $width with $stopCount hollows', ({ width, stopCount, ...expected }) => {
  const geometry = createDropGeometry(width, stopCount)
  const between = Array.from({ length: 99 }, (_, index) => (index + 1) / 100).map(
    (part) => (1 + part) / (stopCount - 1),
  )

  it('holds a round knob on the middle of every stop', () => {
    expect(geometry).toMatchObject(expected)
    geometry.stops.forEach((stop, index) => {
      expect(stop).toBeCloseTo(((index + 0.5) * width) / stopCount)
      const drop = geometry.getDrop(index / (stopCount - 1))
      expect(drop.x).toBeCloseTo(stop)
      expect(drop.roundness).toBe(1)
      expect(drop.path).toContain(`A${expected.knobRadius} ${expected.knobRadius}`)
    })
  })

  it('keeps the area of the knob between two stops', () => {
    const area = Math.PI * expected.knobRadius ** 2
    for (const position of between) {
      expect(Math.abs(areaOf(geometry.getDrop(position).path) / area - 1)).toBeLessThan(0.03)
    }
  })

  it('keeps the knob clear of the edge of the channel', () => {
    const channel = pointsOf(geometry.channelPath)
    for (const position of between) {
      const { x, path } = geometry.getDrop(position)
      for (const [pointX, pointY] of pointsOf(path)) {
        expect(halfHeightAt(channel, x + pointX) - Math.abs(pointY)).toBeGreaterThan(2)
      }
    }
  })

  it('moves without a jump', () => {
    const ends = [...between].map((position) => {
      const { x, path } = geometry.getDrop(position)
      return x + pointsOf(path)[0][0]
    })
    const step = width / stopCount / 100
    for (let index = 1; index < ends.length; index++) {
      expect(Math.abs(ends[index] - ends[index - 1])).toBeLessThan(6 * step + 0.02)
    }
  })
})

it('turns a spring back at the end of the channel', () => {
  const { getDrop } = createDropGeometry(400, 8)
  expect(getDrop(-0.02).x).toBeCloseTo(getDrop(0.014).x)
  expect(getDrop(1.02).x).toBeCloseTo(getDrop(0.986).x)
})

it('keeps the knob round in a channel without stops', () => {
  const geometry = createDropGeometry(200, 0)
  expect(geometry.stops).toEqual([])
  expect(geometry.getDrop(0).x).toBe(22)
  expect(geometry.getDrop(1).x).toBe(178)
  expect(geometry.getDrop(0.5)).toMatchObject({ x: 100, roundness: 1 })
})

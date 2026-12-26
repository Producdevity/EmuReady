import { CHANNEL_HEIGHT, getChannelInset, KNOB_SIZE } from './slider-parts'

/** How far past the last stop a spring may show, as it moves back from the wall instead. */
const BOUNCE = 0.7
const KNOB_POINTS = 72
const HOLE_SIZE = 10

/** Half the height of a shape at `x`. Every shape is mirrored on the middle line of the channel. */
type Outline = (x: number) => number

interface DropShape {
  center: number
  left: number
  right: number
}

interface Drop {
  /** The middle of the drop in the channel. The path is drawn around it. */
  x: number
  /** The ends of the drop in the channel. */
  left: number
  right: number
  path: string
  /** 1 for a full circle, 0 in the narrowest part of the channel. */
  roundness: number
}

export interface DropGeometry {
  stops: readonly number[]
  channelRadius: number
  knobRadius: number
  /** Fits in the knob where it is thinnest. */
  holeSize: number
  channelPath: string
  getDrop: (position: number) => Drop
}

interface Hollows {
  /** From one stop to the next. */
  distance: number
  radius: number
  /** Half the height of the channel between two hollows. */
  neck: number
  /** Between the knob and the edge of the channel. */
  gap: number
}

/**
 * A channel with one hollow per stop, and a knob that keeps its area: it gets thin between two
 * hollows and fills the next one. Without stops the channel is straight and the knob stays round.
 */
export function createDropGeometry(width: number, stopCount: number): DropGeometry {
  const inset = getChannelInset(width, stopCount)
  const start = inset
  const end = width - inset
  if (stopCount < 2) {
    return {
      stops: stopCount === 1 ? [inset] : [],
      channelRadius: CHANNEL_HEIGHT / 2,
      knobRadius: KNOB_SIZE / 2,
      holeSize: HOLE_SIZE,
      channelPath: capsulePath(0, width, CHANNEL_HEIGHT / 2),
      getDrop: (position) => {
        const x = start + stayInside(position) * (end - start)
        return roundDrop(x, KNOB_SIZE / 2)
      },
    }
  }

  const hollows = getHollows(width / stopCount)
  const { distance, radius, gap } = hollows
  const knobRadius = radius - gap
  const stops = Array.from({ length: stopCount }, (_, index) => start + index * distance)
  const shapes = getShapes(hollows)
  const narrowest = hollows.neck - gap

  return {
    stops,
    channelRadius: radius,
    knobRadius,
    holeSize: Math.min(HOLE_SIZE, 2 * narrowest - 3),
    channelPath: outlinePath(
      channelOutline(hollows, stops, 0),
      start - radius,
      end + radius,
      Math.ceil(width),
    ),
    getDrop: (position) => {
      const along = stayInside(position) * (stopCount - 1)
      const previous = Math.min(Math.floor(along), stopCount - 2)
      const center = (along - previous) * distance
      const x = start + along * distance
      if (Math.min(center, distance - center) < 0.05) {
        return roundDrop(x, knobRadius)
      }
      const { left, right } = findShape(shapes, center)
      const outline = dropOutline(hollows, left, right)
      return {
        x,
        left: x + left - center,
        right: x + right - center,
        path: outlinePath(
          (offset) => outline(offset + center),
          left - center,
          right - center,
          KNOB_POINTS,
        ),
        roundness: clamp((outline(center) - narrowest) / (knobRadius - narrowest), 0, 1),
      }
    },
  }
}

function getHollows(distance: number): Hollows {
  const radius = Math.max(8, Math.min(CHANNEL_HEIGHT / 2, Math.floor(distance / 2 - 1)))
  const isTight = radius < 21
  return {
    distance,
    radius,
    neck: Math.min(isTight ? 9 : 12, radius - 1),
    gap: isTight ? 4 : 5,
  }
}

/** A round hollow at every stop, a round bend beside it and a straight neck in between. */
function channelOutline(hollows: Hollows, stops: readonly number[], inset: number): Outline {
  const { distance, radius, neck } = hollows
  const first = stops[0]
  const last = first + (stops.length - 1) * distance
  const bend = clamp(((distance / 2 - 1) ** 2 / (radius - neck) - radius - neck) / 2, 2, 16)
  const neckStart = arc(radius + bend, neck + bend)
  const hollow = radius - inset
  const hollowEnd = (neckStart * hollow) / (radius + bend)

  return (x) => {
    if (x < first) return arc(hollow, first - x)
    if (x > last) return arc(hollow, x - last)
    const fromPrevious = (x - first) % distance
    const away = Math.min(fromPrevious, distance - fromPrevious)
    if (away <= hollowEnd) return arc(hollow, away)
    if (away >= neckStart) return neck - inset
    return neck + bend - arc(bend + inset, neckStart - away)
  }
}

/** Two round ends that run into the shape of the channel. The longer the drop, the softer. */
function dropOutline(hollows: Hollows, left: number, right: number): Outline {
  const { distance, radius, neck, gap } = hollows
  const knobRadius = radius - gap
  const room = channelOutline(hollows, [0, distance], gap)
  const leftRadius = endRadius(room, knobRadius, left, 1)
  const rightRadius = endRadius(room, knobRadius, right, -1)
  const softness = clamp((right - left - 2 * knobRadius) * 0.35, 0, 7)
  const leftSoftness = Math.min(softness, (leftRadius - neck + gap) * 1.4)
  const rightSoftness = Math.min(softness, (rightRadius - neck + gap) * 1.4)

  return (x) =>
    Math.max(
      0,
      Math.min(
        softMinimum(room(x), roundEnd(leftRadius, x - left), leftSoftness),
        softMinimum(room(x), roundEnd(rightRadius, right - x), rightSoftness),
      ),
    )
}

/** The largest circle that touches the end of the drop and fits in the channel. */
function endRadius(room: Outline, knobRadius: number, end: number, direction: 1 | -1) {
  let radius = knobRadius
  for (let step = 0; step < 6; step++) {
    radius = clamp(room(end + direction * radius), 2, knobRadius)
  }
  return radius
}

function roundEnd(radius: number, away: number) {
  return away < radius ? arc(radius, radius - away) : radius + (away - radius) ** 2 / radius
}

function softMinimum(a: number, b: number, softness: number) {
  if (softness <= 0) return Math.min(a, b)
  const overlap = Math.max(softness - Math.abs(a - b), 0) / softness
  return Math.min(a, b) - (overlap ** 2 * softness) / 4
}

/** The drops from one stop to the next, all with the area of the round knob. */
function getShapes(hollows: Hollows): DropShape[] {
  const { distance, radius, gap } = hollows
  const knobRadius = radius - gap
  const area = Math.PI * knobRadius ** 2
  const firstHalf: DropShape[] = [{ center: 0, left: -knobRadius, right: knobRadius }]

  for (let left = 0.5 - knobRadius; ; left += 0.5) {
    let low = left + knobRadius
    let high = distance + knobRadius
    for (let step = 0; step < 13; step++) {
      const right = (low + high) / 2
      if (measure(dropOutline(hollows, left, right), left, right).area < area) low = right
      else high = right
    }
    const { center } = measure(dropOutline(hollows, left, high), left, high)
    if (center >= distance / 2) break
    firstHalf.push({ center, left, right: high })
  }

  const secondHalf = firstHalf.toReversed().map((shape) => ({
    center: distance - shape.center,
    left: distance - shape.right,
    right: distance - shape.left,
  }))
  return [...firstHalf, ...secondHalf]
}

function measure(outline: Outline, left: number, right: number) {
  const slices = 44
  const width = (right - left) / slices
  let area = 0
  let moment = 0
  for (let slice = 0; slice < slices; slice++) {
    const x = left + (slice + 0.5) * width
    const sliceArea = 2 * outline(x) * width
    area += sliceArea
    moment += sliceArea * x
  }
  return { area, center: moment / area }
}

function findShape(shapes: readonly DropShape[], center: number): DropShape {
  const next = Math.max(
    1,
    shapes.findIndex((shape) => shape.center >= center),
  )
  const from = shapes[next - 1]
  const to = shapes[next]
  const ratio = (center - from.center) / (to.center - from.center || 1)
  return {
    center,
    left: from.left + (to.left - from.left) * ratio,
    right: from.right + (to.right - from.right) * ratio,
  }
}

function stayInside(position: number) {
  if (position < 0) return Math.min(1, -position * BOUNCE)
  if (position > 1) return Math.max(0, 1 - (position - 1) * BOUNCE)
  return position
}

function outlinePath(outline: Outline, left: number, right: number, pointCount: number): string {
  const above: string[] = []
  const below: string[] = []
  for (let index = 0; index <= pointCount; index++) {
    const x = left + ((right - left) * (1 - Math.cos((Math.PI * index) / pointCount))) / 2
    const y = outline(x)
    above.push(`${x.toFixed(2)} ${(-y).toFixed(2)}`)
    below.unshift(`${x.toFixed(2)} ${y.toFixed(2)}`)
  }
  return `M${[...above, ...below].join('L')}Z`
}

function roundDrop(x: number, radius: number): Drop {
  return {
    x,
    left: x - radius,
    right: x + radius,
    path: capsulePath(-radius, radius, radius),
    roundness: 1,
  }
}

function capsulePath(left: number, right: number, radius: number): string {
  const arcTo = `A${radius} ${radius} 0 0 1`
  return `M${left + radius} ${-radius}H${right - radius}${arcTo} ${right - radius} ${radius}H${left + radius}${arcTo} ${left + radius} ${-radius}Z`
}

/** Half the height of a circle, `away` from its middle. */
function arc(radius: number, away: number) {
  return Math.sqrt(Math.max(0, radius ** 2 - away ** 2))
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

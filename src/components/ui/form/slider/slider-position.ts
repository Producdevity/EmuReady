import { prefersLessMotion } from '@/utils/prefers-less-motion'

const SPRING_MS = 340
/** How far past the last stop a spring may show, as it moves back from the wall instead. */
const BOUNCE = 0.7

/** Between 0 and 1 where a knob is. It follows a pointer at once and springs to a stop. */
export class SliderPosition {
  #target: number
  /** What was left of the way when the spring started. */
  #distance = 0
  #startedAt = 0
  #frame = 0
  #value: number
  readonly #listeners = new Set<(value: number) => void>()

  constructor(value: number) {
    this.#target = value
    this.#value = value
  }

  get value() {
    return this.#value
  }

  subscribe(listener: (value: number) => void): () => void {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
    }
  }

  /** A spring that is still underway goes on towards the new target. */
  follow(target: number) {
    this.#target = target
    if (this.#distance === 0) this.#show(target)
  }

  jumpTo(target: number) {
    cancelAnimationFrame(this.#frame)
    this.#distance = 0
    this.follow(target)
  }

  springTo(target: number) {
    if (target === this.#target) return
    if (prefersLessMotion()) return this.jumpTo(target)
    cancelAnimationFrame(this.#frame)
    this.#target = target
    this.#distance = this.#value - target
    this.#startedAt = performance.now()
    this.#frame = requestAnimationFrame(this.#step)
  }

  readonly #step = (now: number) => {
    const time = Math.max(0, now - this.#startedAt) / SPRING_MS
    if (time >= 1) return this.jumpTo(this.#target)
    this.#show(this.#target + this.#distance * (1 - springEase(time)))
    this.#frame = requestAnimationFrame(this.#step)
  }

  #show(value: number) {
    this.#value = value
    for (const listener of this.#listeners) listener(value)
  }
}

export function stayInside(position: number): number {
  if (position < 0) return Math.min(1, -position * BOUNCE)
  if (position > 1) return Math.max(0, 1 - (position - 1) * BOUNCE)
  return position
}

/** cubic-bezier(0.3, 1.25, 0.5, 1) */
export function springEase(time: number): number {
  let low = 0
  let high = 1
  for (let step = 0; step < 20; step++) {
    const middle = (low + high) / 2
    if (bezier(middle, 0.3, 0.5) < time) low = middle
    else high = middle
  }
  return bezier(high, 1.25, 1)
}

function bezier(t: number, first: number, second: number) {
  return 3 * (1 - t) ** 2 * t * first + 3 * (1 - t) * t ** 2 * second + t ** 3
}

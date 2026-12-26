import { type PointerEvent, useRef, useState } from 'react'
import { getChannelInset, KNOB_SIZE } from './slider-parts'
import { type SliderPosition } from './slider-position'

/** A finger that moves less than this has not chosen between the slider and scrolling. */
const TOUCH_SLOP = 4

interface Drag {
  pointerId: number
  knob: number
  /** What the slider holds so far. The page can be a render behind. */
  values: readonly number[]
  /** From the pointer to the middle of a knob that was picked up beside its middle. */
  grip: number
  startX: number
  /** A finger can still turn out to scroll the page. */
  isWaiting: boolean
}

interface Options {
  positions: readonly SliderPosition[]
  values: readonly number[]
  isUnset: boolean
  stopCount: number
  toPosition: (value: number) => number
  toValue: (position: number) => number
  onChange: (values: number[]) => void
  onPick: (knob: number) => void
  onFinish: () => void
}

/** A press moves the closest knob, which then follows the pointer until it is let go. */
export function useSliderDrag(options: Options) {
  const { positions, values, isUnset, toPosition, toValue } = options
  const drag = useRef<Drag>(null)
  const [heldKnob, setHeldKnob] = useState<number | null>(null)

  function measure(event: PointerEvent<HTMLElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const inset = getChannelInset(width, options.stopCount)
    const length = Math.max(1, width - 2 * inset)
    return { pointer: (event.clientX - left - inset) / length, length }
  }

  function moveTo(current: Drag, position: number) {
    const value = toValue(position)
    const others = current.values.filter((_, knob) => knob !== current.knob)
    const next = [...others, value].toSorted((a, b) => a - b)

    // The knob that passes the other one becomes the other end.
    if (next[current.knob] !== value) {
      const passed = 1 - current.knob
      positions[passed].jumpTo(positions[current.knob].value)
      positions[current.knob].jumpTo(toPosition(others[0]))
      current.knob = passed
      setHeldKnob(passed)
      options.onPick(passed)
    }

    positions[current.knob].follow(position)
    if (isUnset || next.some((nextValue, knob) => nextValue !== current.values[knob])) {
      current.values = next
      options.onChange(next)
    }
  }

  /** Nothing is chosen before this, so that a page can be scrolled from the slider. */
  function begin(current: Drag, pointer: number) {
    current.isWaiting = false
    options.onPick(current.knob)
    const position = limit(pointer + current.grip)
    positions[current.knob].springTo(position)
    moveTo(current, position)
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || drag.current) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const { pointer, length } = measure(event)
    const distances = positions.map((position) => Math.abs(position.value - pointer))
    const knob = distances.indexOf(Math.min(...distances))
    const isOnKnob = !isUnset && distances[knob] * length <= KNOB_SIZE / 2
    drag.current = {
      pointerId: event.pointerId,
      knob,
      values,
      grip: isOnKnob ? positions[knob].value - pointer : 0,
      startX: event.clientX,
      isWaiting: true,
    }
    setHeldKnob(knob)
    const canScroll = event.pointerType === 'touch' || event.pointerType === 'pen'
    if (!canScroll) begin(drag.current, pointer)
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const current = drag.current
    if (current?.pointerId !== event.pointerId) return
    const { pointer } = measure(event)
    if (!current.isWaiting) return moveTo(current, limit(pointer + current.grip))
    if (Math.abs(event.clientX - current.startX) >= TOUCH_SLOP) begin(current, pointer)
  }

  function release() {
    const hasMoved = drag.current?.isWaiting === false
    drag.current = null
    setHeldKnob(null)
    if (hasMoved) options.onFinish()
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    const current = drag.current
    if (current?.pointerId !== event.pointerId) return
    if (current.isWaiting) begin(current, measure(event).pointer)
    release()
  }

  function onPointerCancel(event: PointerEvent<HTMLElement>) {
    if (drag.current?.pointerId === event.pointerId) release()
  }

  return {
    heldKnob,
    dragProps: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  }
}

function limit(position: number) {
  return Math.min(1, Math.max(0, position))
}

import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { SliderControl } from './SliderControl'

const stops = ['Nothing', 'Poor', 'Playable', 'Perfect'].map((label) => ({ label }))
const onChange = vi.fn()
const onFinish = vi.fn()

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 44))
  Element.prototype.setPointerCapture = vi.fn()
})

interface Props {
  start: (number | null)[]
}

function Example(props: Props) {
  const [values, setValues] = useState(props.start)
  return (
    <SliderControl
      values={values}
      min={0}
      max={3}
      step={1}
      stops={stops}
      onChange={(next) => {
        onChange(next)
        setValues(next)
      }}
      onFinish={onFinish}
      inputs={props.start.map((_, knob) => ({ 'aria-label': `Knob ${knob}` }))}
    />
  )
}

function renderSlider(...start: (number | null)[]) {
  render(<Example start={start} />)
  const knobs = screen.getAllByRole('slider')
  const area = knobs[0].closest('.touch-pan-y')
  if (!area) throw new Error('The area of the slider is missing')
  return { knobs, area }
}

const mouse = { pointerId: 1, pointerType: 'mouse', button: 0 }
const finger = { pointerId: 2, pointerType: 'touch', button: 0 }

it('changes once per stop during a drag and finishes once', () => {
  const { knobs, area } = renderSlider(0)

  fireEvent.pointerDown(area, { ...mouse, clientX: 50 })
  expect(knobs[0]).toHaveFocus()
  for (const clientX of [60, 90, 120, 160, 180, 240, 260]) {
    fireEvent.pointerMove(area, { ...mouse, clientX })
  }
  expect(onChange.mock.calls).toEqual([[[1]], [[2]]])
  expect(onFinish).not.toHaveBeenCalled()

  fireEvent.pointerUp(area, { ...mouse, clientX: 260 })
  expect(onFinish).toHaveBeenCalledOnce()
})

it('keeps the value when the knob is picked up beside its middle', () => {
  const { area } = renderSlider(1)

  fireEvent.pointerDown(area, { ...mouse, clientX: 162 })
  fireEvent.pointerMove(area, { ...mouse, clientX: 205 })
  expect(onChange).not.toHaveBeenCalled()

  fireEvent.pointerMove(area, { ...mouse, clientX: 215 })
  expect(onChange).toHaveBeenCalledExactlyOnceWith([2])
})

it('chooses nothing when a finger scrolls the page', () => {
  const { area } = renderSlider(null)

  fireEvent.pointerDown(area, { ...finger, clientX: 250 })
  fireEvent.pointerMove(area, { ...finger, clientX: 252 })
  fireEvent.pointerCancel(area, finger)

  expect(onChange).not.toHaveBeenCalled()
  expect(onFinish).not.toHaveBeenCalled()
})

it('takes a tap, and a finger that moves sideways', () => {
  const { area } = renderSlider(null)

  fireEvent.pointerDown(area, { ...finger, clientX: 250 })
  fireEvent.pointerUp(area, { ...finger, clientX: 250 })
  expect(onChange).toHaveBeenLastCalledWith([2])

  fireEvent.pointerDown(area, { ...finger, clientX: 250 })
  fireEvent.pointerMove(area, { ...finger, clientX: 350 })
  expect(onChange).toHaveBeenLastCalledWith([3])
})

it('ignores a second finger', () => {
  const { area } = renderSlider(0)

  fireEvent.pointerDown(area, { ...mouse, clientX: 50 })
  fireEvent.pointerMove(area, { ...finger, clientX: 350 })
  fireEvent.pointerUp(area, { ...finger, clientX: 350 })
  expect(onChange).not.toHaveBeenCalled()
  expect(onFinish).not.toHaveBeenCalled()
})

it('takes the stop that is pressed beside an unset knob, which waits in the middle', () => {
  const { area } = renderSlider(null)

  fireEvent.pointerDown(area, { ...mouse, clientX: 190 })

  expect(onChange).toHaveBeenCalledExactlyOnceWith([1])
})

it.each([
  { key: 'ArrowLeft', stop: 1 },
  { key: 'PageDown', stop: 1 },
  { key: 'Home', stop: 0 },
])('leads from the middle to stop $stop with $key', ({ key, stop }) => {
  const { knobs } = renderSlider(null)

  expect(fireEvent.keyDown(knobs[0], { key })).toBe(false)

  expect(onChange).toHaveBeenCalledExactlyOnceWith([stop])
})

it('takes the first stop of an unset slider', () => {
  const { area } = renderSlider(null)

  fireEvent.pointerDown(area, { ...mouse, clientX: 50 })
  fireEvent.pointerUp(area, { ...mouse, clientX: 50 })

  expect(onChange).toHaveBeenCalledExactlyOnceWith([0])
})

it('hands the drag to the other knob when it passes that one', () => {
  const { knobs, area } = renderSlider(0, 2)

  fireEvent.pointerDown(area, { ...mouse, clientX: 50 })
  expect(knobs[0]).toHaveFocus()
  fireEvent.pointerMove(area, { ...mouse, clientX: 350 })
  expect(onChange).toHaveBeenLastCalledWith([2, 3])
  expect(knobs[1]).toHaveFocus()

  fireEvent.pointerMove(area, { ...mouse, clientX: 150 })
  expect(onChange).toHaveBeenLastCalledWith([1, 2])
  expect(knobs[0]).toHaveFocus()
})

it('shows the focus ring for the keyboard only', () => {
  const { knobs, area } = renderSlider(1)
  const ring = knobs[0].parentElement

  fireEvent.pointerDown(area, { ...mouse, clientX: 150 })
  expect(ring?.className).not.toContain('outline')

  fireEvent.keyDown(knobs[0], { key: 'ArrowRight' })
  expect(ring?.className).toContain('has-focus-visible:outline-3')
})

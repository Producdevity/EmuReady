import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { RangeSlider } from './RangeSlider'

const stops = ['Nothing', 'Poor', 'Playable', 'Perfect'].map((label) => ({ label }))

function renderSlider(value: [number, number]) {
  const onChange = vi.fn()
  const onFinish = vi.fn()
  render(
    <RangeSlider
      labels={['Lowest', 'Highest']}
      stops={stops}
      value={value}
      onChange={onChange}
      onFinish={onFinish}
    />,
  )
  const lowest = screen.getByRole('slider', { name: 'Lowest' })
  const highest = screen.getByRole('slider', { name: 'Highest' })
  const track = lowest.closest('.touch-pan-y')
  if (!track) throw new Error('The track is missing')
  track.setPointerCapture = vi.fn()
  vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 40))
  return { onChange, onFinish, lowest, highest, track }
}

it('moves each end with the keyboard, but not past the other one', () => {
  const { lowest, highest, onChange } = renderSlider([1, 2])
  expect(lowest).toHaveAttribute('aria-valuetext', 'Poor')
  expect(highest).toHaveAttribute('aria-valuetext', 'Playable')

  fireEvent.change(lowest, { target: { value: '3' } })
  fireEvent.change(highest, { target: { value: '0' } })
  expect(onChange.mock.calls).toEqual([[[2, 2]], [[1, 1]]])
})

it('drags the closest end and lets it pass the other one', () => {
  const { track, lowest, onChange, onFinish } = renderSlider([1, 2])

  fireEvent.pointerDown(track, { clientX: 50, button: 0 })
  expect(onChange).toHaveBeenLastCalledWith([0, 2])
  expect(lowest).toHaveFocus()

  fireEvent.pointerMove(track, { clientX: 390 })
  expect(onChange).toHaveBeenLastCalledWith([2, 3])
  expect(onFinish).not.toHaveBeenCalled()

  fireEvent.pointerUp(track)
  expect(onFinish).toHaveBeenCalledOnce()
})

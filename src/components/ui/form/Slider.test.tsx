import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Slider } from './Slider'

const stops = [{ label: 'Nothing' }, { label: 'Playable' }, { label: 'Perfect' }]

it('names the chosen stop and reports a new one by its position', () => {
  const onChange = vi.fn()
  render(<Slider label="Minimum rating" stops={stops} value={1} onChange={onChange} />)

  const slider = screen.getByRole('slider', { name: 'Minimum rating' })
  expect(slider).toHaveAttribute('aria-valuetext', 'Playable')

  fireEvent.change(slider, { target: { value: '2' } })
  expect(onChange).toHaveBeenCalledExactlyOnceWith(2)
})

it('starts without a choice and still lets the first stop be chosen', () => {
  const onChange = vi.fn()
  render(<Slider label="Rating" stops={stops} value={null} onChange={onChange} />)

  const slider = screen.getByRole('slider', { name: 'Rating' })
  expect(slider).toHaveAttribute('aria-valuetext', 'Not chosen')

  fireEvent.keyDown(slider, { key: 'Home' })
  fireEvent.click(slider)
  expect(onChange.mock.calls).toEqual([[0], [0]])
})

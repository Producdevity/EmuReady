import { fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { expect, it, vi } from 'vitest'
import { useArrowFocus } from './useArrowFocus'

/** Three covers in a line, the second and the fifth with a shorter title. */
const COVERS = [
  { name: 'A', left: 0, top: 0, height: 280 },
  { name: 'B', left: 100, top: 0, height: 260 },
  { name: 'C', left: 200, top: 0, height: 280 },
  { name: 'D', left: 0, top: 300, height: 280 },
  { name: 'E', left: 100, top: 300, height: 260 },
]

function Covers() {
  const ref = useRef<HTMLDivElement>(null)
  useArrowFocus(ref, 'button')
  return (
    <div ref={ref}>
      {COVERS.map((cover) => (
        <button key={cover.name}>{cover.name}</button>
      ))}
    </div>
  )
}

it.each([
  ['A', 'ArrowRight', 'B'],
  ['B', 'ArrowLeft', 'A'],
  ['C', 'ArrowRight', 'C'],
  ['A', 'ArrowDown', 'D'],
  ['B', 'ArrowDown', 'E'],
  ['C', 'ArrowDown', 'E'],
  ['E', 'ArrowUp', 'B'],
  ['B', 'ArrowUp', 'B'],
  ['B', 'Home', 'A'],
  ['B', 'End', 'E'],
])('moves from %s with %s to %s', (from, key, to) => {
  render(<Covers />)
  for (const { name, left, top, height } of COVERS) {
    vi.spyOn(screen.getByRole('button', { name }), 'getBoundingClientRect').mockReturnValue(
      new DOMRect(left, top, 90, height),
    )
  }
  const start = screen.getByRole('button', { name: from })
  start.focus()

  fireEvent.keyDown(start, { key })

  expect(screen.getByRole('button', { name: to })).toHaveFocus()
})

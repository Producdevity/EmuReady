import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { RatingMatrix } from './RatingMatrix'
import dots from './rating-dots.module.css'

function countDots(container: HTMLElement, state: string) {
  return container.querySelectorAll(`.${dots.matrixDot}${state}`).length
}

it('keeps its holes and dots and only changes which of them show', () => {
  const show = (perfect: number, shownRatings: number[] = []) => (
    <RatingMatrix
      rows={2}
      shownRatings={shownRatings}
      ratings={[
        { rank: 1, label: 'Perfect', count: perfect },
        { rank: 2, label: 'Great', count: 1 },
      ]}
    />
  )
  const { container, rerender } = render(show(0))
  const holes = container.querySelector('[data-holes]')
  expect(countDots(container, '')).toBe(12)
  expect(countDots(container, `:not(.${dots.away})`)).toBe(1)

  rerender(show(4, [1]))
  expect(container.querySelector('[data-holes]')).toBe(holes)
  expect(countDots(container, `:not(.${dots.away})`)).toBe(5)
  expect(countDots(container, `.${dots.sunk}:not(.${dots.away})`)).toBe(1)
})

it('lists the ratings from the worst to the best with their counts', () => {
  render(
    <RatingMatrix
      ratings={[
        { rank: 1, label: 'Perfect', count: 12 },
        { rank: 3, label: 'Playable', count: 1 },
        { rank: 8, label: 'Nothing', count: 0 },
      ]}
    />,
  )

  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'Nothing: 0 reports',
    'Playable: 1 report',
    'Perfect: 12 reports',
  ])
})

it.each([
  { count: 6, shown: 6 },
  { count: 7, shown: 4 },
  { count: 1200, shown: 6 },
  { count: 90_000, shown: 6 },
])('shows $count reports as $shown dots in two rows', ({ count, shown }) => {
  const { container } = render(
    <RatingMatrix rows={2} ratings={[{ rank: 1, label: 'Perfect', count }]} />,
  )
  expect(countDots(container, `:not(.${dots.away})`)).toBe(shown)
})

it('leaves the names of the ratings to the control under the dots', () => {
  render(
    <RatingMatrix summary="12 reports" ratings={[{ rank: 1, label: 'Perfect', count: 12 }]}>
      <p>Control</p>
    </RatingMatrix>,
  )

  expect(screen.getByText('Perfect')).toHaveClass('sr-only')
  expect(screen.getByText('Control')).toBeInTheDocument()
  expect(screen.getByText('12 reports')).toBeInTheDocument()
})

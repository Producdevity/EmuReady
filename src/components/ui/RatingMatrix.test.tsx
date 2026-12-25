import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { RatingMatrix } from './RatingMatrix'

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
  expect(screen.getByText('One dot is 1 report')).toBeInTheDocument()
})

it.each([
  { count: 6, step: '1 report' },
  { count: 7, step: '2 reports' },
  { count: 1200, step: '200 reports' },
  { count: 90_000, step: '15,000 reports' },
])('shows $count reports with $step per dot in two rows', ({ count, step }) => {
  render(<RatingMatrix rows={2} ratings={[{ rank: 1, label: 'Perfect', count }]} />)
  expect(screen.getByText(`One dot is ${step}`)).toBeInTheDocument()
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

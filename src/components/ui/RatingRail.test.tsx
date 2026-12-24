import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { RatingRail } from './RatingRail'

it.each([
  { rank: 1, left: '93.75%' },
  { rank: 8, left: '6.25%' },
] as const)('puts rating $rank at $left of the rail', ({ rank, left }) => {
  const { container } = render(<RatingRail rank={rank} />)
  expect(container.firstElementChild?.firstElementChild).toHaveStyle({ left })
})

import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { RatingRail } from './RatingRail'

function renderDot(rank: 1 | 8 | null) {
  const { container } = render(<RatingRail rank={rank} />)
  return container.querySelector<HTMLElement>('[style]')
}

it('puts the worst rating in the first hole and the best in the last', () => {
  expect(renderDot(8)?.style.getPropertyValue('--position')).toBe('0')
  expect(renderDot(1)?.style.getPropertyValue('--position')).toBe('7')
})

it('leaves the holes empty without a rating', () => {
  expect(renderDot(null)).toBeNull()
})

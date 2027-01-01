import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { TailwindColor } from '@orm'
import { UserBadgeItem } from './UserBadgeItem'

it.each([
  ...Object.values(TailwindColor).map((color) => ({
    color,
    expected: `var(--color-${color}-500)`,
  })),
  { color: '#123456', expected: 'rgb(18, 52, 86)' },
  { color: 'red', expected: 'red' },
])('shows a badge in the named or custom color $color', ({ color, expected }) => {
  render(<UserBadgeItem name="Contributor" icon="★" color={color} />)
  expect(screen.getByText('★').style.backgroundColor).toBe(expected)
})

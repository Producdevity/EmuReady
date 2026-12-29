import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Cover } from './Cover'

it('shows the title in place of a missing cover', () => {
  const { rerender } = render(<Cover title="Hollow Knight" src={null} />)
  expect(screen.getByText('Hollow Knight')).toBeInTheDocument()

  rerender(<Cover title="Hollow Knight" src={null} size="sm" />)
  expect(screen.getByText('H')).toBeInTheDocument()
})

it('leaves the picture out for screen readers, which read the title next to it', () => {
  render(<Cover title="Hollow Knight" src="/placeholder/game.svg" />)
  expect(screen.getByRole('presentation')).toBeInTheDocument()
})

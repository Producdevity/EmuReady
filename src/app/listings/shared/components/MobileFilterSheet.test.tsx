import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MobileFilterSheet } from './MobileFilterSheet'

afterEach(() => vi.unstubAllGlobals())

function renderSheet(isWideScreen: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: isWideScreen,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  const onClose = vi.fn()
  render(
    <MobileFilterSheet title="Filters" onClose={onClose}>
      Device filter
    </MobileFilterSheet>,
  )
  return onClose
}

it.each(['Close', 'Show reports'])('closes with "%s"', (name) => {
  const onClose = renderSheet(false)
  expect(screen.getByRole('dialog', { name: 'Filters' })).toHaveTextContent('Device filter')
  fireEvent.click(screen.getByRole('button', { name }))
  expect(onClose).toHaveBeenCalledOnce()
})

it('makes way for the sidebar on a wide screen', () => {
  renderSheet(true)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import ThemeProvider from '@/components/ThemeProvider'
import storageKeys from '@/data/storageKeys'
import { pickChoice } from '@/test/choices'
import { ColorSelect } from './ColorSelect'

beforeEach(() => {
  localStorage.clear()
  document.documentElement.className = ''
})

function mount() {
  render(
    <ThemeProvider>
      <ColorSelect />
    </ThemeProvider>,
  )
  return screen.getByRole('combobox', { name: 'Colors' })
}

it('follows the system until a color set is chosen', () => {
  const field = mount()
  expect(field).toHaveTextContent('System')
  fireEvent.click(field)
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(
    expect.arrayContaining(['System', 'Porcelain', 'Graphite', 'Sky', 'Blush']),
  )

  fireEvent.click(screen.getByRole('option', { name: 'Sky' }))
  expect(document.documentElement).toHaveClass('sky')
  pickChoice(field, 'Graphite')
  expect(document.documentElement).toHaveClass('dark')
  expect(document.documentElement).not.toHaveClass('sky')
  expect(localStorage.getItem(storageKeys.theme)).toBe('dark')
})

it('keeps the choice of an earlier visit', () => {
  localStorage.setItem(storageKeys.theme, 'blush')
  expect(mount()).toHaveTextContent('Blush')
  expect(document.documentElement).toHaveClass('blush')
})

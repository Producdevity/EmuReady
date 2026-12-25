import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'
import ThemeProvider from '@/components/ThemeProvider'
import storageKeys from '@/data/storageKeys'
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

it('follows the system until a color set is chosen', async () => {
  const field = mount()
  expect(field).toHaveValue('system')
  expect(
    within(field)
      .getAllByRole('option')
      .map((option) => option.textContent),
  ).toEqual(expect.arrayContaining(['System', 'Porcelain', 'Graphite', 'Sky', 'Blush']))

  await userEvent.selectOptions(field, 'Sky')
  expect(document.documentElement).toHaveClass('sky')
  await userEvent.selectOptions(field, 'Graphite')
  expect(document.documentElement).toHaveClass('dark')
  expect(document.documentElement).not.toHaveClass('sky')
  expect(localStorage.getItem(storageKeys.theme)).toBe('dark')
})

it('keeps the choice of an earlier visit', () => {
  localStorage.setItem(storageKeys.theme, 'blush')
  expect(mount()).toHaveValue('blush')
  expect(document.documentElement).toHaveClass('blush')
})

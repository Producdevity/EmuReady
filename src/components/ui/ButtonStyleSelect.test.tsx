import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { BUTTON_STYLE_CODE } from '@/components/ButtonStyleScript'
import storageKeys from '@/data/storageKeys'
import { pickChoice } from '@/test/choices'
import { ButtonStyleSelect } from './ButtonStyleSelect'

const page = document.documentElement

beforeEach(() => {
  localStorage.clear()
  delete page.dataset.buttonStyle
})

function open() {
  const script = document.createElement('script')
  script.textContent = BUTTON_STYLE_CODE
  document.head.append(script)
}

it('starts with Plateau and changes the page at once', () => {
  open()
  expect(page.dataset.buttonStyle).toBe('plateau')

  render(<ButtonStyleSelect />)
  const field = screen.getByRole('combobox', { name: 'Button style' })
  expect(field).toHaveTextContent('Plateau')
  pickChoice(field, 'Crater')
  expect(page.dataset.buttonStyle).toBe('crater')
  expect(field).toHaveTextContent('Crater')
})

it('describes each style', () => {
  render(<ButtonStyleSelect />)
  fireEvent.click(screen.getByRole('combobox', { name: 'Button style' }))
  expect(screen.getByRole('option', { name: 'Plateau' })).toHaveAccessibleDescription('Flat')
  expect(screen.getByRole('option', { name: 'Crater' })).toHaveAccessibleDescription('Hollow')
  expect(screen.getByRole('option', { name: 'Cloud' })).toHaveAccessibleDescription(
    'Flat with a large shadow',
  )
})

it('keeps the choice of an earlier visit', () => {
  localStorage.setItem(storageKeys.buttonStyle, '"cloud"')
  open()
  expect(page.dataset.buttonStyle).toBe('cloud')
  render(<ButtonStyleSelect />)
  expect(screen.getByRole('combobox', { name: 'Button style' })).toHaveTextContent('Cloud')
})

it('changes with a choice in another tab', () => {
  open()
  localStorage.setItem(storageKeys.buttonStyle, '"crater"')
  window.dispatchEvent(new StorageEvent('storage', { key: storageKeys.buttonStyle }))
  expect(page.dataset.buttonStyle).toBe('crater')
})

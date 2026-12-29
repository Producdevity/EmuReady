import { fireEvent, screen } from '@testing-library/react'

export function pickChoice(field: HTMLElement, choice: string) {
  fireEvent.click(field)
  fireEvent.click(screen.getByRole('option', { name: choice }))
}

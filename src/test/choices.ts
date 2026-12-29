import { fireEvent, screen } from '@testing-library/react'

/** Opens a `Select`, `FilterSelect` or `SortSelect` and picks a choice by its text. */
export function pickChoice(field: HTMLElement, choice: string) {
  fireEvent.click(field)
  fireEvent.click(screen.getByRole('option', { name: choice }))
}

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { Pagination } from './Pagination'

const onPageChange = vi.fn()

beforeEach(() => {
  onPageChange.mockClear()
})

function renderPages(page: number, totalItems: number) {
  return render(
    <Pagination
      page={page}
      totalPages={Math.ceil(totalItems / 10)}
      totalItems={totalItems}
      itemsPerPage={10}
      onPageChange={onPageChange}
    />,
  )
}

it('shows nothing for a single page', () => {
  const { container } = renderPages(1, 10)

  expect(container).toBeEmptyDOMElement()
})

it('names the shown part and marks the current page', () => {
  renderPages(200, 1995)

  expect(screen.getByText('1,991 to 1,995 of 1,995')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Go to page 200' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

it('goes to the previous, the next and a chosen page', () => {
  renderPages(3, 50)

  fireEvent.click(screen.getByRole('button', { name: 'Go to previous page' }))
  fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }))
  fireEvent.click(screen.getByRole('button', { name: 'Go to page 5' }))

  expect(onPageChange.mock.calls).toEqual([[2], [4], [5]])
})

it.each([
  { page: 1, disabled: 'Go to previous page', enabled: 'Go to next page' },
  { page: 5, disabled: 'Go to next page', enabled: 'Go to previous page' },
])('stops at the end on page $page', ({ page, disabled, enabled }) => {
  renderPages(page, 50)

  expect(screen.getByRole('button', { name: disabled })).toBeDisabled()
  expect(screen.getByRole('button', { name: enabled })).toBeEnabled()
})

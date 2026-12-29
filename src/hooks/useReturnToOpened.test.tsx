import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useReturnToOpened } from './useReturnToOpened'

// jsdom has no Web Animations API.
vi.mock('@/utils/animate', () => ({ animate: vi.fn() }))

function List(props: { ids: string[] }) {
  const listRef = useReturnToOpened<HTMLUListElement>(props.ids.length > 0)

  return (
    <ul ref={listRef}>
      {props.ids.map((id) => (
        <li key={id} data-item={id}>
          <a href={`#${id}`}>{id}</a>
          <button type="button">{`Save ${id}`}</button>
        </li>
      ))}
    </ul>
  )
}

beforeEach(() => window.history.replaceState({ kept: true }, ''))

it('gives the focus back to the opened item once the list has its items again', () => {
  const { unmount } = render(<List ids={['one', 'two']} />)
  fireEvent.click(screen.getByRole('link', { name: 'two' }))
  expect(window.history.state).toMatchObject({ openedItem: 'two' })
  unmount()

  const { rerender } = render(<List ids={[]} />)
  rerender(<List ids={['one', 'two']} />)

  expect(screen.getByRole('link', { name: 'two' })).toHaveFocus()
  expect(window.history.state).toEqual({ kept: true, openedItem: undefined })
})

it('remembers nothing for a new tab or for a button', () => {
  render(<List ids={['one']} />)
  fireEvent.click(screen.getByRole('link', { name: 'one' }), { metaKey: true })
  fireEvent.click(screen.getByRole('button', { name: 'Save one' }))

  expect(window.history.state).toEqual({ kept: true })
})

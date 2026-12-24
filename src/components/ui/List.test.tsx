import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { List } from './List'
import { ListRow } from './ListRow'

it('makes the whole row a link and marks the current one', () => {
  render(
    <List aria-label="Pages">
      <ListRow title="Games" detail="4,210 games" href="/games" isSelected />
      <ListRow title="Devices" href="/devices" />
    </List>,
  )

  expect(screen.getByRole('list', { name: 'Pages' }).children).toHaveLength(2)
  const games = screen.getByRole('link', { name: /Games/ })
  expect(games).toHaveAttribute('href', '/games')
  expect(games).toHaveAttribute('aria-current', 'page')
  expect(games).toHaveTextContent('4,210 games')
  expect(screen.getByRole('link', { name: 'Devices' })).not.toHaveAttribute('aria-current')
})

it('makes a row with only an action a button', () => {
  const onClick = vi.fn()
  render(
    <List>
      <ListRow title="Steam Deck" onClick={onClick} isSelected />
    </List>,
  )

  const row = screen.getByRole('button', { name: 'Steam Deck', pressed: true })
  fireEvent.click(row)
  expect(onClick).toHaveBeenCalledOnce()
})

it('adds no control to a row that does nothing', () => {
  render(
    <List>
      <ListRow title="Memory" trailing="16 GB" />
    </List>,
  )

  expect(screen.getByRole('listitem')).toHaveTextContent('Memory16 GB')
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

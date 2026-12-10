import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { type ColumnDefinition, useColumnVisibility } from '@/hooks/useColumnVisibility'
import { MobileColumnVisibilityControl } from './MobileColumnVisibilityControl'

const columns: ColumnDefinition[] = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'actions', label: 'Actions', alwaysVisible: true },
]

function Table() {
  const columnVisibility = useColumnVisibility(columns)
  return <MobileColumnVisibilityControl columns={columns} columnVisibility={columnVisibility} />
}

it('counts the visible columns and keeps the choice after closing', async () => {
  render(<Table />)
  const trigger = screen.getByRole('button', { name: 'Column visibility settings' })
  await userEvent.click(trigger)
  expect(screen.getByRole('dialog', { name: 'Visible Columns (3/3)' })).toBeInTheDocument()

  await userEvent.click(screen.getByRole('checkbox', { name: 'Email' }))
  expect(screen.getByRole('dialog', { name: 'Visible Columns (2/3)' })).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Done' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  await userEvent.click(trigger)
  expect(screen.getByRole('dialog', { name: 'Visible Columns (2/3)' })).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: 'Email' })).not.toBeChecked()
})

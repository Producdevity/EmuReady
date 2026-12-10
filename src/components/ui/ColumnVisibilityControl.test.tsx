import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { type ColumnDefinition, type UseColumnVisibilityReturn } from '@/hooks/useColumnVisibility'
import { ColumnVisibilityControl } from './ColumnVisibilityControl'

const columns: ColumnDefinition[] = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'role', label: 'Role' },
  { key: 'actions', label: 'Actions', alwaysVisible: true },
]

function createColumnVisibility(): UseColumnVisibilityReturn {
  const visibleColumns = new Set(['name', 'email', 'actions'])
  return {
    visibleColumns,
    isColumnVisible: (key) => visibleColumns.has(key),
    toggleColumn: vi.fn(),
    showColumn: vi.fn(),
    hideColumn: vi.fn(),
    resetToDefaults: vi.fn(),
    showAll: vi.fn(),
    hideAll: vi.fn(),
    isHydrated: true,
  }
}

async function openMenu() {
  const columnVisibility = createColumnVisibility()
  render(<ColumnVisibilityControl columns={columns} columnVisibility={columnVisibility} />)
  await userEvent.click(screen.getByRole('button', { name: 'Columns (3/4)' }))
  return columnVisibility
}

describe('ColumnVisibilityControl', () => {
  it('shows which columns are visible', async () => {
    await openMenu()

    expect(screen.getByRole('checkbox', { name: 'Name' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Role' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Actions/ })).toBeDisabled()
  })

  it('toggles a column once when its label is clicked', async () => {
    const columnVisibility = await openMenu()

    await userEvent.click(screen.getByText('Role'))

    expect(columnVisibility.toggleColumn).toHaveBeenCalledExactlyOnceWith('role')
  })

  it.each([
    ['Show All', 'showAll'],
    ['Hide All', 'hideAll'],
    ['Reset', 'resetToDefaults'],
  ] as const)('%s changes all columns', async (name, action) => {
    const columnVisibility = await openMenu()

    await userEvent.click(screen.getByRole('button', { name }))

    expect(columnVisibility[action]).toHaveBeenCalledOnce()
  })

  it('closes with Escape and returns the focus to the button', async () => {
    await openMenu()

    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Columns (3/4)' })).toHaveFocus()
  })
})

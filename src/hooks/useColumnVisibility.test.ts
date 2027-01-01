import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type ColumnDefinition,
  useColumnVisibility,
  type UseColumnVisibilityOptions,
} from './useColumnVisibility'

const STORAGE_KEY = 'test-columns'

const columns: ColumnDefinition[] = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email', defaultVisible: true },
  { key: 'role', label: 'Role', defaultVisible: false },
  { key: 'actions', label: 'Actions', alwaysVisible: true },
]

function renderColumns(options?: UseColumnVisibilityOptions) {
  const { result } = renderHook(() => useColumnVisibility(columns, options))
  return {
    act: (change: (visibility: typeof result.current) => void) => act(() => change(result.current)),
    shown: () =>
      columns
        .filter((column) => result.current.isColumnVisible(column.key))
        .map((column) => column.key),
  }
}

describe('useColumnVisibility', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('starts with the default columns, and always shows the ones that cannot be hidden', () => {
    expect(renderColumns().shown()).toEqual(['name', 'email', 'actions'])
    expect(renderColumns({ defaultVisibleColumns: ['role'] }).shown()).toEqual(['role', 'actions'])
  })

  it('shows and hides one column, but never one that is always visible', () => {
    const table = renderColumns()

    table.act((visibility) => visibility.toggleColumn('name'))
    expect(table.shown()).toEqual(['email', 'actions'])
    table.act((visibility) => visibility.toggleColumn('name'))
    table.act((visibility) => visibility.toggleColumn('actions'))
    expect(table.shown()).toEqual(['name', 'email', 'actions'])
  })

  it('shows all columns, hides all it may hide, and goes back to the defaults', () => {
    const table = renderColumns()

    table.act((visibility) => visibility.showAll())
    expect(table.shown()).toEqual(['name', 'email', 'role', 'actions'])
    table.act((visibility) => visibility.hideAll())
    expect(table.shown()).toEqual(['actions'])
    table.act((visibility) => visibility.resetToDefaults())
    expect(table.shown()).toEqual(['name', 'email', 'actions'])
  })

  it('remembers the choice', () => {
    renderColumns({ storageKey: STORAGE_KEY }).act((visibility) => visibility.toggleColumn('name'))

    expect(renderColumns({ storageKey: STORAGE_KEY }).shown()).toEqual(['email', 'actions'])
  })

  it('still changes the columns when the browser refuses to save them', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage blocked')
    })
    const table = renderColumns({ storageKey: STORAGE_KEY })

    table.act((visibility) => visibility.toggleColumn('name'))

    expect(table.shown()).toEqual(['email', 'actions'])
  })
})

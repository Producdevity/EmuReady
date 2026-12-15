import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import TestingPage from './page'

vi.mock('@clerk/nextjs', () => ({
  useAuth: () => ({ isSignedIn: false, signOut: vi.fn() }),
  useUser: () => ({ user: null }),
}))
vi.mock('@clerk/nextjs/legacy', () => ({
  useSignIn: () => ({ signIn: null }),
}))
vi.mock('./testScenarios', () => ({
  testScenarios: [
    {
      id: 'user',
      name: 'User',
      icon: () => null,
      color: '',
      categories: [
        {
          id: 'reports',
          name: 'Reports',
          scenarios: [{ id: 'create', description: 'Create a report' }],
        },
      ],
    },
    { id: 'admin', name: 'Admin', icon: () => null, color: '', categories: [] },
  ],
  testAccounts: {
    user: { role: 'User', email: 'tester@example.invalid', password: 'fixture-only' },
    admin: { role: 'Admin', email: 'admin@example.invalid', password: 'fixture-only' },
  },
}))
vi.mock('@/lib/toast', () => ({ default: { warning: vi.fn(), error: vi.fn() } }))

const storage = new Map<string, string>()
Object.defineProperty(window, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  },
})
const key = 'emuready-test-results'
const saved = {
  testerName: 'Tester',
  selectedRole: 'user',
  expandedCategories: ['user-reports'],
  results: { user: { reports: { create: { checked: true, notes: 'Saved note' } } } },
}

beforeEach(() => storage.clear())

describe('test checklist persistence', () => {
  it('loads saved progress without overwriting it on mount', () => {
    const snapshot = JSON.stringify(saved)
    storage.set(key, snapshot)
    render(<TestingPage />)
    expect(screen.getByPlaceholderText('Enter your name')).toHaveValue('Tester')
    expect(screen.getByDisplayValue('Saved note')).toBeInTheDocument()
    expect(storage.get(key)).toBe(snapshot)
  })

  it('persists edits and keeps existing report results', () => {
    storage.set(key, JSON.stringify(saved))
    render(<TestingPage />)
    fireEvent.change(screen.getByPlaceholderText('Enter your name'), {
      target: { value: 'Updated' },
    })
    expect(JSON.parse(storage.get(key) ?? '{}')).toMatchObject({ ...saved, testerName: 'Updated' })
  })

  it('requires confirmation before clearing progress', async () => {
    storage.set(key, JSON.stringify(saved))
    render(
      <ConfirmDialogProvider>
        <TestingPage />
      </ConfirmDialogProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Clear All Progress' }))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByPlaceholderText('Enter your name')).toHaveValue('Tester')
    fireEvent.click(screen.getByRole('button', { name: 'Clear All Progress' }))
    fireEvent.click(screen.getByRole('button', { name: 'Clear Results' }))
    await waitFor(() => expect(screen.getByPlaceholderText('Enter your name')).toHaveValue(''))
    expect(JSON.parse(storage.get(key) ?? '{}')).toMatchObject({ results: {}, testerName: '' })
  })

  it('falls back safely when stored data is invalid', () => {
    storage.set(key, JSON.stringify({ results: 'invalid' }))
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<TestingPage />)
    expect(screen.getByPlaceholderText('Enter your name')).toHaveValue('')
    expect(screen.getByText('0 of 1 tests')).toBeInTheDocument()
    error.mockRestore()
  })
})

describe('test accounts', () => {
  afterEach(() => vi.unstubAllGlobals())

  function openRole(hostname: string, role: string) {
    vi.stubGlobal('location', { ...window.location, hostname })
    render(<TestingPage />)
    fireEvent.click(screen.getByRole('button', { name: role }))
  }

  it('offers every test account on a local setup', () => {
    openRole('localhost', 'Admin')
    expect(screen.getByText('admin@example.invalid')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Quick Sign In as Admin' })).toBeInTheDocument()
  })

  it('offers only the normal test account on staging', () => {
    openRole('staging.emuready.com', 'User')
    expect(screen.getByText('tester@example.invalid')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Admin' }))
    expect(screen.queryByText('admin@example.invalid')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Quick Sign In/ })).not.toBeInTheDocument()
    expect(screen.getByText(/There is no shared test account/)).toBeInTheDocument()
  })

  it('stays closed on the live site', () => {
    vi.stubGlobal('location', { ...window.location, hostname: 'www.emuready.com' })
    render(<TestingPage />)
    expect(screen.getByRole('heading', { name: 'Access Denied' })).toBeInTheDocument()
  })
})

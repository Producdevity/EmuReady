import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import storageKeys from '@/data/storageKeys'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { updatePerformanceMonitoringConsent } from '@/lib/monitoring'
import toast from '@/lib/toast'
import { BooleanPreferenceSchema } from '@/schemas/preferences'
import ConsentSync from './ConsentSync'
import CookieConsent from './CookieConsent'
import { CookieSettingsButton } from './CookieSettingsButton'
import { CookieSettingsProvider } from './CookieSettingsProvider'

vi.mock('@/lib/monitoring', () => ({ updatePerformanceMonitoringConsent: vi.fn() }))
vi.mock('@/lib/toast', () => ({ default: { warning: vi.fn() } }))
const storage = new Map<string, string>()
Object.defineProperty(window, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  },
})

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  storage.clear()
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('cookie banner storage updates', () => {
  it('offers a new save when preferences were persisted without the consent marker', () => {
    storage.set(
      storageKeys.cookies.preferences,
      JSON.stringify({ necessary: true, analytics: false, performance: false }),
    )
    render(<CookieConsent promptForChoice />)
    advance(2000)
    expect(screen.getByRole('heading', { name: 'Cookie Preferences' })).toBeInTheDocument()
  })

  it.each(Object.values(storageKeys.cookies))(
    'keeps retry controls available when saving %s fails',
    (failedKey) => {
      const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const writer = vi.spyOn(window.localStorage, 'setItem').mockImplementation((key, value) => {
        if (key === failedKey) throw new Error('Storage blocked')
        storage.set(key, value)
      })
      try {
        render(<CookieConsent promptForChoice />)
        advance(2000)
        fireEvent.click(screen.getByRole('button', { name: 'Necessary Only' }))
        expect(screen.getByRole('alert')).toHaveTextContent('Please try again')
        expect(toast.warning).not.toHaveBeenCalled()
        expect(screen.getByRole('button', { name: 'Necessary Only' })).toBeInTheDocument()
        writer.mockRestore()
        fireEvent.click(screen.getByRole('button', { name: 'Necessary Only' }))
        expect(
          screen.queryByRole('heading', { name: 'Cookie Preferences' }),
        ).not.toBeInTheDocument()
        expect(storage.get(storageKeys.cookies.consent)).toBe('true')
      } finally {
        writer.mockRestore()
        warning.mockRestore()
      }
    },
  )

  it('shows after its delay and closes when consent is saved elsewhere', () => {
    const writer = renderHook(() =>
      useLocalStorage(storageKeys.cookies.consent, false, BooleanPreferenceSchema),
    )
    render(<CookieConsent promptForChoice />)
    expect(screen.queryByRole('heading', { name: 'Cookie Preferences' })).not.toBeInTheDocument()
    advance(2000)
    expect(screen.getByRole('heading', { name: 'Cookie Preferences' })).toBeInTheDocument()
    act(() => {
      writer.result.current[1](true)
    })
    expect(screen.queryByRole('heading', { name: 'Cookie Preferences' })).not.toBeInTheDocument()
  })

  it('does not reopen for a saved consent decision', () => {
    storage.set(storageKeys.cookies.consent, 'true')
    render(<CookieConsent promptForChoice />)
    advance(2500)
    expect(screen.queryByRole('heading', { name: 'Cookie Preferences' })).not.toBeInTheDocument()
  })
})

function renderSite(promptForChoice: boolean) {
  render(
    <CookieSettingsProvider>
      <ConsentSync />
      <CookieConsent promptForChoice={promptForChoice} />
      <CookieSettingsButton>Cookie Settings</CookieSettingsButton>
    </CookieSettingsProvider>,
  )
}

function openSettings() {
  fireEvent.click(screen.getByRole('button', { name: 'Cookie Settings' }))
}

describe('cookie settings', () => {
  it('withdraws accepted cookies after reopening the saved choice', () => {
    renderSite(true)
    advance(2000)
    fireEvent.click(screen.getByRole('button', { name: 'Yeah man, I wanna do it!' }))
    expect(updatePerformanceMonitoringConsent).toHaveBeenLastCalledWith(true)
    expect(screen.queryByRole('heading', { name: 'Cookie Preferences' })).not.toBeInTheDocument()
    document.cookie = '_ga=GA1.1.123; path=/'

    openSettings()
    expect(screen.getByRole('switch', { name: 'Analytics Cookies' })).toBeChecked()
    expect(screen.getByRole('switch', { name: 'Performance Cookies' })).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Necessary Only' }))

    expect(JSON.parse(storage.get(storageKeys.cookies.preferences) ?? '')).toEqual({
      necessary: true,
      analytics: false,
      performance: false,
    })
    expect(document.cookie).not.toContain('_ga')
    expect(updatePerformanceMonitoringConsent).toHaveBeenLastCalledWith(false)
    expect(screen.queryByRole('heading', { name: 'Cookie Preferences' })).not.toBeInTheDocument()
  })

  it('opens where the banner does not show by itself', () => {
    renderSite(false)
    advance(2500)
    expect(screen.queryByRole('heading', { name: 'Cookie Preferences' })).not.toBeInTheDocument()

    openSettings()

    expect(screen.getByRole('switch', { name: 'Analytics Cookies' })).not.toBeChecked()
  })

  it('keeps the saved choice when settings are cancelled', () => {
    renderSite(false)
    openSettings()
    fireEvent.click(screen.getByRole('switch', { name: 'Analytics Cookies' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(storage.has(storageKeys.cookies.preferences)).toBe(false)
    openSettings()
    expect(screen.getByRole('switch', { name: 'Analytics Cookies' })).not.toBeChecked()
  })

  it('keeps the focus inside, closes with Escape and gives the focus back', async () => {
    vi.useRealTimers()
    const user = userEvent.setup()
    renderSite(false)
    const opener = screen.getByRole('button', { name: 'Cookie Settings' })
    await user.click(opener)

    const dialog = screen.getByRole('dialog', { name: 'Cookie Preferences' })
    expect(dialog).toHaveFocus()
    for (let step = 0; step < 10; step++) {
      await user.tab()
      expect(dialog.contains(document.activeElement)).toBe(true)
    }

    await user.keyboard('{Escape}')
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
    expect(opener).toHaveFocus()
    expect(storage.size).toBe(0)
  })
})

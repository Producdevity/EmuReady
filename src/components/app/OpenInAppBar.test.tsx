import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import storageKeys from '@/data/storageKeys'
import OpenInAppBar from './OpenInAppBar'

const page = vi.hoisted(() => ({ pathname: '/listings' }))
vi.mock('next/navigation', () => ({ usePathname: () => page.pathname }))

describe('OpenInAppBar', () => {
  afterEach(() => localStorage.clear())

  it('is only on pages that the app can open', () => {
    page.pathname = '/listings/new'
    render(<OpenInAppBar />)
    expect(screen.queryByRole('link', { name: 'Open' })).toBeNull()
  })

  it('stays away after closing', () => {
    page.pathname = '/games/ff94a39f-df01-4164-87bc-768b9fb51913'
    document.documentElement.dataset.appBar = ''
    render(<OpenInAppBar />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.documentElement.dataset.appBar).toBeUndefined()
    expect(Number(localStorage.getItem(storageKeys.popups.openInAppClosedAt))).toBeGreaterThan(0)
  })
})

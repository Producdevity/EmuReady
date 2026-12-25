import { render } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { usePageMotion } from './usePageMotion'

const usePathname = vi.hoisted(() => vi.fn<() => string>())
const animate = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ usePathname }))
vi.mock('@/utils/animate', () => ({ animate }))

function Page() {
  const mainRef = useRef<HTMLElement>(null)
  usePageMotion(mainRef)
  return <main ref={mainRef} />
}

function open(pathname: string, navigationType: NavigationType) {
  const event = Object.assign(new Event('currententrychange'), { navigationType })
  window.navigation.dispatchEvent(event)
  usePathname.mockReturnValue(pathname)
}

beforeEach(() => {
  animate.mockReset()
  usePathname.mockReturnValue('/games')
  vi.stubGlobal('navigation', new EventTarget())
})
afterEach(() => vi.unstubAllGlobals())

it('moves when a link opens another page', () => {
  const page = render(<Page />)
  expect(animate).not.toHaveBeenCalled()

  open('/devices', 'push')
  page.rerender(<Page />)
  expect(animate).toHaveBeenCalledOnce()
})

it.each([
  ['a filter changes the address of the same page', '/games', 'push'],
  ['Back or Forward shows a page again', '/devices', 'traverse'],
  ['a page sends the visitor on', '/devices', 'replace'],
] as const)('stays still when %s', (_case, pathname, navigationType) => {
  const page = render(<Page />)
  open(pathname, navigationType)
  page.rerender(<Page />)
  expect(animate).not.toHaveBeenCalled()
})

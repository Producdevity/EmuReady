import { describe, expect, it } from 'vitest'
import { shouldOpenInNewTab, type NavigationClickEvent } from './navigation-events'

function createNavigationEvent(
  overrides: Partial<NavigationClickEvent> = {},
): NavigationClickEvent {
  return {
    button: 0,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    target: document.createElement('div'),
    ...overrides,
  }
}

describe('navigation-events', () => {
  it('does not request a new tab for a normal primary click', () => {
    expect(shouldOpenInNewTab(createNavigationEvent())).toBe(false)
  })

  it.each([
    ['Ctrl-click', { ctrlKey: true }],
    ['Cmd-click', { metaKey: true }],
    ['Shift-click', { shiftKey: true }],
    ['middle-click', { button: 1 }],
  ])('requests a new tab for %s', (_label, overrides) => {
    expect(shouldOpenInNewTab(createNavigationEvent(overrides))).toBe(true)
  })
})

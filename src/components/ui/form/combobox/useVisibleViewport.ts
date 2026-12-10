import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport
  window.addEventListener('resize', onChange)
  viewport?.addEventListener('resize', onChange)
  viewport?.addEventListener('scroll', onChange)
  return () => {
    window.removeEventListener('resize', onChange)
    viewport?.removeEventListener('resize', onChange)
    viewport?.removeEventListener('scroll', onChange)
  }
}

function getHeight() {
  return window.visualViewport?.height ?? window.innerHeight
}

function getTop() {
  return window.visualViewport?.offsetTop ?? 0
}

function getServerSnapshot() {
  return 0
}

/** The part of the screen that the on-screen keyboard leaves visible. */
export function useVisibleViewport() {
  return {
    height: useSyncExternalStore(subscribe, getHeight, getServerSnapshot),
    top: useSyncExternalStore(subscribe, getTop, getServerSnapshot),
  }
}

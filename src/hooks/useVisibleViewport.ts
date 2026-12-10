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

/** Zooming in also shrinks the visual viewport, but must not shrink what is zoomed in on. */
function getKeyboardViewport() {
  const viewport = window.visualViewport
  return viewport && viewport.scale <= 1.01 ? viewport : null
}

function getHeight() {
  return getKeyboardViewport()?.height ?? window.innerHeight
}

function getTop() {
  return getKeyboardViewport()?.offsetTop ?? 0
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

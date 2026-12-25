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
function getHeight() {
  const viewport = window.visualViewport
  return viewport ? Math.round(viewport.height * viewport.scale) : window.innerHeight
}

function getTop() {
  const viewport = window.visualViewport
  return viewport && viewport.scale <= 1.01 ? viewport.offsetTop : 0
}

function getServerSnapshot() {
  return 0
}

export function useVisibleViewport() {
  return {
    height: useSyncExternalStore(subscribe, getHeight, getServerSnapshot),
    top: useSyncExternalStore(subscribe, getTop, getServerSnapshot),
  }
}

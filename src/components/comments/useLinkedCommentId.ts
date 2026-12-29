import { useSyncExternalStore } from 'react'

const PREFIX = '#comment-'

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useLinkedCommentId(): string | undefined {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => '',
  )
  return hash.startsWith(PREFIX) ? hash.slice(PREFIX.length) : undefined
}

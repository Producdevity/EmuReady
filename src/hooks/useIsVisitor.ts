import { useSyncExternalStore } from 'react'
import { readSentSession } from '@/lib/sent-session'

function subscribe() {
  return () => {}
}

function hasNoSession() {
  return readSentSession(document.cookie) === null
}

function onServer() {
  return false
}

/** Knows from the cookies that nobody is signed in, long before Clerk has loaded. */
export function useIsVisitor() {
  return useSyncExternalStore(subscribe, hasNoSession, onServer)
}

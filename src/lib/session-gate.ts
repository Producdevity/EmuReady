import { readSentSession } from '@/lib/sent-session'
import { ms } from '@/utils/time'

/** Without Clerk the public pages still have to load. */
const LONGEST_WAIT = ms.seconds(3)

/**
 * Lets a request through when its cookies already tell the session, and otherwise holds it until
 * Clerk has renewed the token. So no answer has to be thrown away and asked for again.
 */
export function createSessionGate(initialSession: string | null | undefined) {
  const opened = Promise.withResolvers<void>()
  const sentSessions = new Set<string | null | undefined>()
  let isOpen = initialSession !== undefined

  return {
    async pass() {
      if (isOpen) return
      if (readSentSession(document.cookie) === undefined) {
        await Promise.race([
          opened.promise,
          new Promise((resolve) => setTimeout(resolve, LONGEST_WAIT)),
        ])
        if (isOpen) return
      }
      sentSessions.add(readSentSession(document.cookie))
    },
    /** Tells whether requests already went out for another session than this one. */
    open(session: string | null) {
      if (isOpen) return { hasOtherAnswers: false }
      isOpen = true
      opened.resolve()
      return { hasOtherAnswers: [...sentSessions].some((sent) => sent !== session) }
    },
  }
}

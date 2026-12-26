import { hashKey } from '@tanstack/react-query'
import { use, useState } from 'react'
import useMounted from '@/hooks/useMounted'

/**
 * The rows that the server sent with the page. A page opened from another page of the site has
 * none and loads its own.
 */
export function useFirstPage<Page extends { input: object }>(firstPage: Promise<Page | null>) {
  const isHydrating = !useMounted()
  const sentPage = isHydrating ? use(firstPage) : null
  const [page] = useState(sentPage)

  return {
    page,
    /** Set until the browser knows which rows this person sees. */
    shownPage: isHydrating ? page : null,
    /** Makes the sent rows the answer to the first request, if that asks for the same. */
    answers: (input: object) => page !== null && isSameInput(page.input, input),
  }
}

export function isSameInput(first: object, second: object): boolean {
  return hashKey([first]) === hashKey([second])
}

/** When the sent rows were loaded, by the clock of the browser. */
export function getPageLoadTime(): number {
  return performance.timeOrigin
}

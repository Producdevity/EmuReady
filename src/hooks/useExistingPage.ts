import { useEffect, useEffectEvent } from 'react'

interface Params {
  page: number
  /** Undefined until the pages of the shown list are known. */
  pageCount: number | undefined
  onPageChange: (page: number) => void
}

/** Moves to the last page when the chosen one no longer exists. */
export function useExistingPage({ page, pageCount, onPageChange }: Params) {
  const showPage = useEffectEvent(onPageChange)

  useEffect(() => {
    if (pageCount === undefined) return
    const lastPage = Math.max(1, pageCount)
    if (page > lastPage) showPage(lastPage)
  }, [page, pageCount])
}

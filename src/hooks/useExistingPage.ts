import { useEffect, useEffectEvent } from 'react'

interface Params {
  page: number
  pageCount: number | undefined
  onPageChange: (page: number) => void
}

export function useExistingPage({ page, pageCount, onPageChange }: Params) {
  const showPage = useEffectEvent(onPageChange)

  useEffect(() => {
    if (pageCount === undefined) return
    const lastPage = Math.max(1, pageCount)
    if (page > lastPage) showPage(lastPage)
  }, [page, pageCount])
}

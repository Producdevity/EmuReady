import { useState } from 'react'
import useDebouncedValue from '@/hooks/useDebouncedValue'

const PAGE_SIZE = 20

/** The search and page of a list that is not in the address, such as one in a dialog. */
export function useSearchableList() {
  const [text, setText] = useState('')
  const [page, setPage] = useState(1)
  const search = useDebouncedValue(text.trim(), 300)

  return {
    input: { page, limit: PAGE_SIZE, search: search || undefined },
    text,
    setText: (next: string) => {
      setText(next)
      setPage(1)
    },
    setPage,
  }
}

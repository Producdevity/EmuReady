import { useState } from 'react'
import {
  CLIENT_USAGE_PAGE_SIZE,
  MAX_CLIENT_USAGE_LIMIT,
} from '@/features/api-access/client-usage/shared/client-usage.constants'

/** How many rows a list asks for. Another `listKey` starts over with the first page. */
export function useShowMoreLimit(listKey: string) {
  const [extended, setExtended] = useState({ listKey, limit: CLIENT_USAGE_PAGE_SIZE })
  const limit = extended.listKey === listKey ? extended.limit : CLIENT_USAGE_PAGE_SIZE

  return {
    limit,
    canShowMore: limit < MAX_CLIENT_USAGE_LIMIT,
    showMore: () =>
      setExtended({
        listKey,
        limit: Math.min(limit + CLIENT_USAGE_PAGE_SIZE, MAX_CLIENT_USAGE_LIMIT),
      }),
  }
}

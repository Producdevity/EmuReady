import { LOOKUP_PAGINATION } from '@/data/constants'
import { api } from '@/lib/api'

/** With a category only the brands that have such hardware. */
export function useBrandOptions(category?: 'cpu' | 'gpu') {
  const query = api.deviceBrands.get.useQuery({ limit: LOOKUP_PAGINATION.MAX_LIMIT, category })
  return query.data ?? []
}

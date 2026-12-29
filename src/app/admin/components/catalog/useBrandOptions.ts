import { LOOKUP_PAGINATION } from '@/data/constants'
import { api } from '@/lib/api'

export function useBrandOptions(category?: 'cpu' | 'gpu') {
  const query = api.deviceBrands.get.useQuery({ limit: LOOKUP_PAGINATION.MAX_LIMIT, category })
  return query.data ?? []
}

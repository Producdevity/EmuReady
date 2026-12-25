/** An empty value takes the parameter out of the address. */
export function setUrlParam(params: URLSearchParams, name: string, value: string | null) {
  if (value) params.set(name, value)
  else params.delete(name)
}

/** The first page stays out of the address. */
export function setPageParam(params: URLSearchParams, page: number, name = 'page') {
  setUrlParam(params, name, page > 1 ? String(page) : null)
}

export function getPageParam(params: URLSearchParams, name = 'page'): number {
  return Math.max(1, Math.trunc(Number(params.get(name))) || 1)
}

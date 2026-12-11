export function createCacheKey(namespace: string, ...params: unknown[]): string {
  const parts = [namespace]

  for (const param of params) {
    if (param === null || param === undefined) {
      parts.push('null')
    } else if (typeof param === 'object') {
      parts.push(JSON.stringify(param, Object.keys(param as Record<string, unknown>).sort()))
    } else {
      parts.push(String(param))
    }
  }

  return parts.join(':')
}

type CacheKeyPart = string | number | boolean | null | undefined

export function createCacheKey(namespace: string, ...parts: CacheKeyPart[]): string {
  return [
    namespace,
    ...parts.map((part) => (part === null || part === undefined ? 'null' : String(part))),
  ].join(':')
}

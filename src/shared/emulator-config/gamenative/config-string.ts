/** Reads "key=value" parts. Like GameNative, it keeps the first of a repeated key. */
export function parseConfigString(text: string): Map<string, string> {
  const entries = new Map<string, string>()

  for (const part of text.split(/[,;\n]/)) {
    const match = part.match(/^\s*(\w+)\s*=(.*)$/)
    if (match && !entries.has(match[1])) entries.set(match[1], match[2].trim())
  }

  return entries
}

export function formatConfigString(entries: ReadonlyMap<string, string>): string {
  return [...entries].map(([key, value]) => `${key}=${value}`).join(',')
}

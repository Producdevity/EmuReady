export function sanitizeString(input: string): string {
  return String(input || '')
    .trim()
    .replace(/[<>(){}[\]\\\/=+]/g, '') // Remove potentially dangerous characters
}

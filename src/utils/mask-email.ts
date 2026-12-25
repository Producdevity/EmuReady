/** Keeps the address recognisable to its owner, but not to someone looking at the screen. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@')
  return `${email.slice(0, Math.min(2, at))}••••${email.slice(at)}`
}

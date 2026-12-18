export function osName(label: string, version: string): string {
  const typed = version.trim()
  if (typed === '') return label
  return typed.toLowerCase().includes(label.toLowerCase()) ? typed : `${label} ${typed}`
}

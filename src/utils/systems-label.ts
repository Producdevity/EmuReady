/** The systems of an emulator in one short line. */
export function getSystemsLabel(systems: readonly string[]): string {
  const [first, second, ...rest] = systems
  if (!first) return 'No systems listed'
  if (!second) return first
  return rest.length === 0 ? `${first} and ${second}` : `${first} and ${rest.length + 1} more`
}

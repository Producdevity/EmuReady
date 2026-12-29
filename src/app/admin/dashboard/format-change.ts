export function formatChange(change: number) {
  return `${change > 0 ? '+' : ''}${change.toLocaleString('en')}%`
}

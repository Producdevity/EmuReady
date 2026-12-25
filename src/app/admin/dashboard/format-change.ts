/** A change in percent, such as "+50%". */
export function formatChange(change: number) {
  return `${change > 0 ? '+' : ''}${change.toLocaleString('en')}%`
}

/** `light` and `dark` are also what "System" follows. The other values are classes of `src/app/themes`. */
export const COLOR_SETS = [
  { value: 'light', label: 'Porcelain' },
  { value: 'dark', label: 'Graphite' },
  { value: 'sky', label: 'Sky' },
  { value: 'blush', label: 'Blush' },
] as const

export const COLOR_CHOICES = [{ value: 'system', label: 'System' }, ...COLOR_SETS] as const

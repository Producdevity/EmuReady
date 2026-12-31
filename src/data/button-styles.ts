export const DEFAULT_BUTTON_STYLE = 'plateau'

export const BUTTON_STYLES = [
  { value: DEFAULT_BUTTON_STYLE, label: 'Plateau', description: 'Flat' },
  { value: 'crater', label: 'Crater', description: 'Hollow' },
  { value: 'cloud', label: 'Cloud', description: 'Flat with a large shadow' },
] as const

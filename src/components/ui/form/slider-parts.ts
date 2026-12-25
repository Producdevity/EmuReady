export const sliderTrackClassName =
  'relative block h-10.5 rounded-full bg-well shadow-sunken has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent has-aria-invalid:ring-2 has-aria-invalid:ring-danger'

export const sliderInputClassName =
  'absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed'

/** An unset slider rests on its first step, so choosing that step fires no change event. */
export const KEYS_TOWARDS_START = new Set(['Home', 'PageDown', 'ArrowDown', 'ArrowLeft'])

export interface SliderStop {
  label: string
  /** Colors the stop and the knob, such as `text-rating-perfect`. */
  className?: string
}

export function getStopPosition(index: number, stopCount: number): string {
  return `${((index + 0.5) / stopCount) * 100}%`
}

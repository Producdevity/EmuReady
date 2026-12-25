/** Plays an animation, unless the person asked the system for less motion. */
export function animate(
  element: Element,
  keyframes: Keyframe[],
  options: number | KeyframeAnimationOptions,
): Animation | null {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  return element.animate(keyframes, options)
}

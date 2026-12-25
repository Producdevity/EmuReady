import { prefersLessMotion } from './prefers-less-motion'

/** Plays an animation, unless the person asked the system for less motion. */
export function animate(
  element: Element,
  keyframes: Keyframe[],
  options: number | KeyframeAnimationOptions,
): Animation | null {
  if (prefersLessMotion()) return null
  return element.animate(keyframes, options)
}

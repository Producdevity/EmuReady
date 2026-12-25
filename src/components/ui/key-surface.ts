/** The surface of everything that is pressed: raised, and sunken while pressed or kept on. */
export const keySurfaceClassName =
  'contrast-line bg-key-face shadow-key hover:shadow-key-hover active:bg-well active:bg-none active:shadow-sunken aria-pressed:bg-well aria-pressed:bg-none aria-pressed:text-accent aria-pressed:shadow-sunken'

export const pressMotionClassName =
  'transition-[box-shadow,scale,color,background-color] duration-200 active:scale-[.985] active:opacity-100 active:duration-50'

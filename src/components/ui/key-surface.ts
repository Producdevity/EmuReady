const pressedInClassName =
  'aria-pressed:bg-well aria-pressed:bg-none aria-pressed:text-accent aria-pressed:shadow-sunken'

/** A card that is pressed as a whole. */
export const keySurfaceClassName = `contrast-line bg-card-face shadow-raised hover:shadow-floating active:bg-well active:bg-none active:shadow-sunken ${pressedInClassName}`

/** Partly shows the surface below it. On changing content it needs that color as a fill. */
export const buttonSurfaceClassName = `contrast-line bg-button-face shadow-button hover:shadow-button-hover active:bg-well active:bg-none active:shadow-button-pressed ${pressedInClassName}`

export const pressMotionClassName =
  'transition-[box-shadow,scale,color,background-color] duration-200 active:scale-[.985] active:opacity-100 active:duration-50'

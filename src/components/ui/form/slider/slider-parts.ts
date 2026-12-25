import { type SliderPosition } from './slider-position'

export interface SliderStop {
  label: string
  /** Colors the stop and the knob, such as `text-rating-perfect`. */
  className?: string
}

export interface SliderKnob {
  position: SliderPosition
  className?: string
  /** Nothing is chosen yet, so the knob shows a hole instead of a dot. */
  isEmpty: boolean
  isHeld: boolean
}

/** What a drawing of the slider gets. It follows the knobs and handles no input. */
export interface SliderDrawingProps {
  /** An amount without stops has a plain channel. */
  stops?: readonly { className?: string; isLit: boolean }[]
  knobs: readonly SliderKnob[]
  /** Fills the channel up to the first knob. */
  isFilled?: boolean
}

export const CHANNEL_HEIGHT = 44
export const KNOB_SIZE = 34

/** From the end of the channel to the middle of a knob that rests there. */
export function getChannelInset(width: number, stopCount = 0): number {
  return stopCount > 0 ? width / stopCount / 2 : CHANNEL_HEIGHT / 2
}

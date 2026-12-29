import { type SliderPosition } from './slider-position'

export interface SliderStop {
  label: string
  className?: string
}

export interface SliderKnob {
  position: SliderPosition
  className?: string
  isEmpty: boolean
  isHeld: boolean
}

export interface SliderDrawingProps {
  stops?: readonly { className?: string; isLit: boolean }[]
  knobs: readonly SliderKnob[]
  isFilled?: boolean
}

export const CHANNEL_HEIGHT = 36
export const KNOB_SIZE = 28

export function getChannelInset(width: number, stopCount = 0): number {
  return stopCount > 0 ? width / stopCount / 2 : CHANNEL_HEIGHT / 2
}

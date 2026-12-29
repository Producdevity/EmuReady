import { type RefObject, useLayoutEffect, useState } from 'react'
import { stayInside, type SliderPosition } from './slider-position'

/** Returns the style for the first render. After it, `--at` changes past React in every frame. */
export function useDrawnPosition(ref: RefObject<HTMLElement | null>, position: SliderPosition) {
  const [first] = useState(() => toStyleValue(position.value))

  useLayoutEffect(() => {
    const draw = (at: number) => {
      ref.current?.style.setProperty('--at', toStyleValue(at))
    }
    draw(position.value)
    return position.subscribe(draw)
  }, [ref, position])

  return { '--at': first }
}

function toStyleValue(at: number) {
  return stayInside(at).toFixed(4)
}

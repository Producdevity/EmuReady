import { type RefObject, useLayoutEffect, useRef } from 'react'
import { animate } from '@/utils/animate'

const WAVE = { duration: 420, easing: 'ease-in-out', fill: 'backwards' } as const

/** From the worst rating to the best. */
export const WAVE_STEP_MS = 30

/** Runs a wave through the holes when `key` changes. A new wave goes on from where the last one is. */
export function useHoleWave(matrixRef: RefObject<HTMLElement | null>, key: string) {
  const lastKey = useRef(key)
  const running = useRef<(Animation | null)[]>([])

  useLayoutEffect(() => {
    const matrix = matrixRef.current
    if (!matrix || lastKey.current === key) return
    lastKey.current = key

    running.current = [...matrix.querySelectorAll('[data-holes]')].map((holes, position) => {
      const { opacity } = getComputedStyle(holes)
      running.current[position]?.cancel()
      return animate(
        holes,
        [{ opacity }, { opacity: 0, offset: 0.42 }, { opacity: 1, offset: 0.72 }, { opacity: 1 }],
        { ...WAVE, delay: position * WAVE_STEP_MS },
      )
    })
  }, [key, matrixRef])
}

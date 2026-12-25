interface Steps {
  min: number
  max: number
  step: number
}

/** Like a native slider, steps count from the minimum and never pass the maximum. */
export function toNearestStep(value: number, { min, max, step }: Steps): number {
  const lastStep = Math.floor(removeFloatError((max - min) / step))
  const nearestStep = Math.round(removeFloatError((value - min) / step))
  return removeFloatError(min + Math.min(lastStep, Math.max(0, nearestStep)) * step)
}

function removeFloatError(value: number) {
  return Number(value.toFixed(10))
}

interface Choice {
  label: string
}

/** The next choice that starts with the typed text, or -1. One repeated letter goes through all of its choices. */
export function findTypedChoice(options: readonly Choice[], typed: string, activeIndex: number) {
  if (!typed) return -1
  const text = typed.toLowerCase()
  const isRepeated = text === text.charAt(0).repeat(text.length)
  const start = isRepeated ? text.charAt(0) : text
  const first = Math.max(isRepeated ? activeIndex + 1 : activeIndex, 0)
  for (let step = 0; step < options.length; step += 1) {
    const index = (first + step) % options.length
    if (options[index]?.label.toLowerCase().startsWith(start)) return index
  }
  return -1
}

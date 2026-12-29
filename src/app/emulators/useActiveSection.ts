import { useCallback, useEffect, useRef, useState } from 'react'

/** For browsers without `scrollend`. */
const LONGEST_JUMP_MS = 2500
const PAGE_END_PX = 4
/** How far below its resting place the title of a section already counts as reached. */
const REACH_PX = 40

/** The section that the reader is at, by the ID of its element. */
export function useActiveSection(ids: readonly string[]) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const heldUntil = useRef(0)
  const key = ids.join()

  useEffect(() => {
    const sectionIds = key.split(',').filter(Boolean)
    let frame = 0

    function update() {
      frame = 0
      if (performance.now() < heldUntil.current) return
      setActiveId(findActive(sectionIds))
    }
    function schedule() {
      if (frame === 0) frame = requestAnimationFrame(update)
    }

    function release() {
      heldUntil.current = 0
    }

    schedule()
    window.addEventListener('scrollend', release)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scrollend', release)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [key])

  /** Keeps the target of a jump active while the page scrolls past the others. */
  const holdSection = useCallback((id: string) => {
    heldUntil.current = performance.now() + LONGEST_JUMP_MS
    setActiveId(id)
  }, [])

  return { activeId: activeId && ids.includes(activeId) ? activeId : (ids[0] ?? null), holdSection }
}

function findActive(ids: string[]): string | null {
  const page = document.documentElement
  if (window.scrollY > 0 && window.innerHeight + window.scrollY > page.scrollHeight - PAGE_END_PX) {
    return ids.at(-1) ?? null
  }
  let active = ids[0] ?? null
  for (const id of ids) {
    const section = document.getElementById(id)
    if (!section) continue
    const restingPlace = Number.parseFloat(getComputedStyle(section).scrollMarginTop) || 0
    const pagePadding = Number.parseFloat(getComputedStyle(page).scrollPaddingTop) || 0
    if (section.getBoundingClientRect().top <= restingPlace + pagePadding + REACH_PX) active = id
  }
  return active
}

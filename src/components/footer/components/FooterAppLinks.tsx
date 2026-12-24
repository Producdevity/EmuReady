'use client'

import { useState } from 'react'
import { BetaAppButton } from './BetaAppButton'
import { LiteAppButton } from './LiteAppButton'

export function FooterAppLinks() {
  const [hoveredButton, setHoveredButton] = useState<'lite' | 'beta' | null>(null)

  return (
    <div className="flex flex-wrap items-center gap-3 mb-8">
      <div
        onMouseEnter={() => setHoveredButton('beta')}
        onMouseLeave={() => setHoveredButton((current) => (current === 'beta' ? null : current))}
      >
        <BetaAppButton isHovered={hoveredButton === 'beta'} />
      </div>
      <div
        onMouseEnter={() => setHoveredButton('lite')}
        onMouseLeave={() => setHoveredButton((current) => (current === 'lite' ? null : current))}
      >
        <LiteAppButton isHovered={hoveredButton === 'lite'} />
      </div>
    </div>
  )
}

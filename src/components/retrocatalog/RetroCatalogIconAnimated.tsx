import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { animate } from '@/utils/animate'

const START_MS = 150
const PRESS_MS = 200
const PRESS_STEP_MS = 180

/** In the order in which they are pressed. */
const BUTTONS = [
  { name: 'bottom', color: '#10B981', transform: 'translate(0 -3.95154)' },
  { name: 'right', color: '#EF4444', transform: 'translate(556.197 -618.501)' },
  { name: 'left', color: '#3B82F6', transform: 'translate(-552.798 -618.501)' },
  { name: 'top', color: '#F59E0B', transform: 'translate(0 -1190.1478)' },
]

interface Props {
  showAccent: boolean
}

export function RetroCatalogIconAnimated(props: Props) {
  const iconRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const buttons = iconRef.current?.querySelectorAll<SVGGElement>('[data-color]') ?? []
    const presses = [...buttons].map((button, index) =>
      animate(
        button,
        [{}, { opacity: 0.4, transform: 'scale(0.8)', color: button.dataset.color }, {}],
        { duration: PRESS_MS, delay: START_MS + index * PRESS_STEP_MS },
      ),
    )
    return () => presses.forEach((press) => press?.cancel())
  }, [])

  return (
    <svg
      ref={iconRef}
      aria-hidden
      viewBox="0 0 1805 1846"
      strokeLinejoin="round"
      className={cn('size-3.5 shrink-0', props.showAccent && 'text-brand-retrocatalog')}
    >
      <g transform="translate(-624.35 -289.306)">
        {BUTTONS.map((button) => (
          <g key={button.name} transform={button.transform}>
            <g
              data-color={button.color}
              stroke="currentColor"
              className="origin-center transform-fill"
            >
              <path
                d="M1598.75,1528.65C1675.85,1543.77 1818.5,1678.05 1846.85,1812.49C1881.22,1975.39 1753.51,2112.31 1594.23,2118.19C1518.32,2120.99 1435.64,2109.49 1311.73,2002.62C1357.74,2036.33 1414.48,2056.24 1475.84,2056.24C1629.33,2056.24 1753.94,1931.63 1753.94,1778.15C1753.94,1668.77 1690.66,1574.06 1598.75,1528.65Z"
                fill="currentColor"
              />
              <circle
                cx={1475.83}
                cy={1778.15}
                r={278.1}
                fill="none"
                strokeWidth={41.18}
                strokeLinecap="round"
              />
              <path
                d="M1631.38,1546.9C1704.29,1594.93 1818.39,1677.58 1846.85,1812.49C1881.22,1975.39 1753.51,2112.31 1594.23,2118.19C1517.12,2121.04 1437.74,2105.12 1305.83,1997.49"
                fill="none"
                strokeWidth={41.18}
              />
            </g>
          </g>
        ))}
      </g>
    </svg>
  )
}

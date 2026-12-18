'use client'

import { motion, useAnimation } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  className?: string
  size?: 'sm' | 'md' | 'lg'
  showAccent?: boolean
  color?: string
  animate?: boolean
  onAnimationComplete?: () => void
}

const sizeMap = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-5 h-5',
}

const BUTTON_COLORS = {
  bottom: '#10B981',
  right: '#EF4444',
  left: '#3B82F6',
  top: '#F59E0B',
} as const

type ButtonId = keyof typeof BUTTON_COLORS
const PRESS_SEQUENCE: ButtonId[] = ['bottom', 'right', 'left', 'top']

export function RetroCatalogIconAnimated(props: Props) {
  const size = props.size ?? 'md'
  const showAccent = props.showAccent ?? false
  const animate = props.animate ?? true
  const onAnimationComplete = props.onAnimationComplete

  const rootControls = useAnimation()
  const bottomControls = useAnimation()
  const leftControls = useAnimation()
  const topControls = useAnimation()
  const rightControls = useAnimation()

  const [colors, setColors] = useState({
    bottom: 'currentColor',
    left: 'currentColor',
    top: 'currentColor',
    right: 'currentColor',
  })

  const hasAnimated = useRef(false)

  const useAccentClass = !props.color && showAccent
  const baseColor = props.color ?? (showAccent ? undefined : 'currentColor')

  useEffect(() => {
    if (!animate || hasAnimated.current) return

    const prefersReducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReducedMotion) {
      onAnimationComplete?.()
      return
    }

    hasAnimated.current = true
    let cancelled = false

    const controlsMap = {
      bottom: bottomControls,
      left: leftControls,
      top: topControls,
      right: rightControls,
    }

    const runAnimation = async () => {
      await new Promise((resolve) => setTimeout(resolve, 150))
      if (cancelled) return

      for (const buttonId of PRESS_SEQUENCE) {
        if (cancelled) return
        setColors((prev) => ({ ...prev, [buttonId]: BUTTON_COLORS[buttonId] }))

        await controlsMap[buttonId].start({
          opacity: 0.4,
          scale: 0.8,
          transition: { duration: 0.1 },
        })

        await new Promise((resolve) => setTimeout(resolve, 60))
        if (cancelled) return

        await controlsMap[buttonId].start({
          opacity: 1,
          scale: 1,
          transition: { duration: 0.1 },
        })
      }

      if (cancelled) return

      const expandPx = 2
      await Promise.all([
        bottomControls.start({ y: expandPx, transition: { duration: 0.1 } }),
        topControls.start({ y: -expandPx, transition: { duration: 0.1 } }),
        leftControls.start({ x: -expandPx, transition: { duration: 0.1 } }),
        rightControls.start({ x: expandPx, transition: { duration: 0.1 } }),
      ])

      await rootControls.start({
        rotate: 360,
        transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] },
      })

      await Promise.all([
        bottomControls.start({ y: 0, transition: { type: 'spring', stiffness: 600, damping: 15 } }),
        topControls.start({ y: 0, transition: { type: 'spring', stiffness: 600, damping: 15 } }),
        leftControls.start({ x: 0, transition: { type: 'spring', stiffness: 600, damping: 15 } }),
        rightControls.start({ x: 0, transition: { type: 'spring', stiffness: 600, damping: 15 } }),
      ])

      if (cancelled) return

      setColors({
        bottom: 'currentColor',
        left: 'currentColor',
        top: 'currentColor',
        right: 'currentColor',
      })

      await rootControls.start({
        scale: [1, 1.1, 1],
        transition: { duration: 0.2 },
      })

      rootControls.set({ rotate: 0 })

      onAnimationComplete?.()
    }

    runAnimation().catch(() => {
      // Expected during navigation — controls may be detached from unmounted components
    })

    return () => {
      cancelled = true
    }
  }, [
    animate,
    bottomControls,
    leftControls,
    topControls,
    rightControls,
    rootControls,
    onAnimationComplete,
  ])

  return (
    <motion.svg
      viewBox="0 0 1805 1846"
      className={cn(
        sizeMap[size],
        'flex-shrink-0',
        useAccentClass ? 'text-brand-retrocatalog' : '',
        props.className,
      )}
      aria-hidden="true"
      animate={rootControls}
      initial={{ rotate: 0, scale: 1 }}
      style={{
        fillRule: 'evenodd',
        clipRule: 'evenodd',
        strokeLinejoin: 'round',
        strokeMiterlimit: 2,
        color: baseColor,
      }}
    >
      <g transform="matrix(1,0,0,1,-624.35,-289.306)">
        <g transform="matrix(1,0,0,1,0,-3.95154)">
          <motion.g
            animate={bottomControls}
            initial={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            style={{ transformOrigin: '1528px 1780px', transformBox: 'fill-box' }}
          >
            <path
              d="M1598.75,1528.65C1675.85,1543.77 1818.5,1678.05 1846.85,1812.49C1881.22,1975.39 1753.51,2112.31 1594.23,2118.19C1518.32,2120.99 1435.64,2109.49 1311.73,2002.62C1357.74,2036.33 1414.48,2056.24 1475.84,2056.24C1629.33,2056.24 1753.94,1931.63 1753.94,1778.15C1753.94,1668.77 1690.66,1574.06 1598.75,1528.65Z"
              fill={colors.bottom}
              stroke={colors.bottom}
              strokeWidth={1}
              style={{ transition: 'fill 150ms ease, stroke 150ms ease' }}
            />
            <g transform="matrix(1.11585,0,0,1.11585,-203.197,-236.076)">
              <circle
                cx={1504.71}
                cy={1801.56}
                r={249.225}
                fill="none"
                stroke={colors.bottom}
                strokeWidth={36.91}
                strokeLinecap="round"
                style={{ transition: 'stroke 150ms ease' }}
              />
            </g>
            <path
              d="M1631.38,1546.9C1704.29,1594.93 1818.39,1677.58 1846.85,1812.49C1881.22,1975.39 1753.51,2112.31 1594.23,2118.19C1517.12,2121.04 1437.74,2105.12 1305.83,1997.49"
              fill="none"
              stroke={colors.bottom}
              strokeWidth={41.18}
              style={{ transition: 'stroke 150ms ease' }}
            />
          </motion.g>
        </g>

        <g transform="matrix(1,0,0,1,-552.798,-618.501)">
          <motion.g
            animate={leftControls}
            initial={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            style={{ transformOrigin: '1528px 1780px', transformBox: 'fill-box' }}
          >
            <path
              d="M1598.75,1528.65C1675.85,1543.77 1818.5,1678.05 1846.85,1812.49C1881.22,1975.39 1753.51,2112.31 1594.23,2118.19C1518.32,2120.99 1435.64,2109.49 1311.73,2002.62C1357.74,2036.33 1414.48,2056.24 1475.84,2056.24C1629.33,2056.24 1753.94,1931.63 1753.94,1778.15C1753.94,1668.77 1690.66,1574.06 1598.75,1528.65Z"
              fill={colors.left}
              stroke={colors.left}
              strokeWidth={1}
              style={{ transition: 'fill 150ms ease, stroke 150ms ease' }}
            />
            <g transform="matrix(1.11585,0,0,1.11585,-203.197,-232.125)">
              <circle
                cx={1504.71}
                cy={1801.56}
                r={249.225}
                fill="none"
                stroke={colors.left}
                strokeWidth={36.91}
                strokeLinecap="round"
                style={{ transition: 'stroke 150ms ease' }}
              />
            </g>
            <path
              d="M1631.38,1546.9C1704.29,1594.93 1818.39,1677.58 1846.85,1812.49C1881.22,1975.39 1753.51,2112.31 1594.23,2118.19C1517.12,2121.04 1437.74,2105.12 1305.83,1997.49"
              fill="none"
              stroke={colors.left}
              strokeWidth={41.18}
              style={{ transition: 'stroke 150ms ease' }}
            />
          </motion.g>
        </g>

        <g transform="matrix(1,0,0,1,0,-1237)">
          <motion.g
            animate={topControls}
            initial={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            style={{ transformOrigin: '1528px 1780px', transformBox: 'fill-box' }}
          >
            <g transform="matrix(1,0,0,1,0,46.8522)">
              <path
                d="M1598.75,1528.65C1675.85,1543.77 1818.5,1678.05 1846.85,1812.49C1881.22,1975.39 1753.51,2112.31 1594.23,2118.19C1518.32,2120.99 1435.64,2109.49 1311.73,2002.62C1357.74,2036.33 1414.48,2056.24 1475.84,2056.24C1629.33,2056.24 1753.94,1931.63 1753.94,1778.15C1753.94,1668.77 1690.66,1574.06 1598.75,1528.65Z"
                fill={colors.top}
                stroke={colors.top}
                strokeWidth={1}
                style={{ transition: 'fill 150ms ease, stroke 150ms ease' }}
              />
            </g>
            <g transform="matrix(1.11585,0,0,1.11585,-203.197,-185.272)">
              <circle
                cx={1504.71}
                cy={1801.56}
                r={249.225}
                fill="none"
                stroke={colors.top}
                strokeWidth={36.91}
                strokeLinecap="round"
                style={{ transition: 'stroke 150ms ease' }}
              />
            </g>
            <g transform="matrix(1,0,0,1,0,46.8522)">
              <path
                d="M1631.38,1546.9C1704.29,1594.93 1818.39,1677.58 1846.85,1812.49C1881.22,1975.39 1753.51,2112.31 1594.23,2118.19C1517.12,2121.04 1437.74,2105.12 1305.83,1997.49"
                fill="none"
                stroke={colors.top}
                strokeWidth={41.18}
                style={{ transition: 'stroke 150ms ease' }}
              />
            </g>
          </motion.g>
        </g>

        <g transform="matrix(1,0,0,1,556.197,-618.501)">
          <motion.g
            animate={rightControls}
            initial={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            style={{ transformOrigin: '1528px 1780px', transformBox: 'fill-box' }}
          >
            <path
              d="M1598.75,1528.65C1675.85,1543.77 1818.5,1678.05 1846.85,1812.49C1881.22,1975.39 1753.51,2112.31 1594.23,2118.19C1518.32,2120.99 1435.64,2109.49 1311.73,2002.62C1357.74,2036.33 1414.48,2056.24 1475.84,2056.24C1629.33,2056.24 1753.94,1931.63 1753.94,1778.15C1753.94,1668.77 1690.66,1574.06 1598.75,1528.65Z"
              fill={colors.right}
              stroke={colors.right}
              strokeWidth={1}
              style={{ transition: 'fill 150ms ease, stroke 150ms ease' }}
            />
            <g transform="matrix(1.11585,0,0,1.11585,-203.197,-232.125)">
              <circle
                cx={1504.71}
                cy={1801.56}
                r={249.225}
                fill="none"
                stroke={colors.right}
                strokeWidth={36.91}
                strokeLinecap="round"
                style={{ transition: 'stroke 150ms ease' }}
              />
            </g>
            <path
              d="M1631.38,1546.9C1704.29,1594.93 1818.39,1677.58 1846.85,1812.49C1881.22,1975.39 1753.51,2112.31 1594.23,2118.19C1517.12,2121.04 1437.74,2105.12 1305.83,1997.49"
              fill="none"
              stroke={colors.right}
              strokeWidth={41.18}
              style={{ transition: 'stroke 150ms ease' }}
            />
          </motion.g>
        </g>
      </g>
    </motion.svg>
  )
}

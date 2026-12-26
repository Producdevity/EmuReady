import { useId, useLayoutEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { type DropGeometry } from './drop-geometry'
import { CHANNEL_HEIGHT, type SliderKnob } from './slider-parts'

/** Between the dot and the edge of the dish it lies in. */
const DISH_EDGE = 4

interface Props {
  knob: SliderKnob
  geometry: DropGeometry
}

export function SliderDropKnob(props: Props) {
  const { knob, geometry } = props
  const { position, isEmpty, isHeld } = knob
  const id = useId()
  const rootRef = useRef<SVGSVGElement>(null)
  const bodyRef = useRef<SVGPathElement>(null)
  const clipRef = useRef<SVGPathElement>(null)
  const edgeRef = useRef<SVGPathElement>(null)
  const dishRef = useRef<SVGRectElement>(null)
  const dotRef = useRef<SVGRectElement>(null)
  const glossRef = useRef<SVGRectElement>(null)
  const boxWidth = 2 * geometry.knobRadius
  const boxHeight = CHANNEL_HEIGHT + 8

  useLayoutEffect(() => {
    const dotSize = isEmpty ? geometry.holeSize : 2 * Math.round(geometry.knobRadius * 0.47)
    const flatSize = Math.min(8, dotSize)

    function paint(at: number) {
      const { x, path, roundness } = geometry.getDrop(at)
      if (rootRef.current) rootRef.current.style.translate = `${(x - boxWidth / 2).toFixed(2)}px`
      for (const ref of [bodyRef, clipRef, edgeRef]) ref.current?.setAttribute('d', path)

      const height = isEmpty ? dotSize : flatSize + (dotSize - flatSize) * roundness
      const width = isEmpty
        ? dotSize
        : ((dotSize * dotSize) / height) * 0.9 + dotSize * 0.1 * roundness
      setSize(dotRef.current, width, height)
      setSize(glossRef.current, width, height)
      setSize(
        dishRef.current,
        width + 2 * DISH_EDGE,
        height + 2 * DISH_EDGE * Math.max(0.35, roundness),
      )
      dishRef.current?.setAttribute('opacity', roundness.toFixed(2))
    }

    paint(position.value)
    return position.subscribe(paint)
  }, [position, geometry, boxWidth, isEmpty])

  return (
    <svg
      ref={rootRef}
      width={boxWidth}
      height={boxHeight}
      viewBox={`${-boxWidth / 2} ${-boxHeight / 2} ${boxWidth} ${boxHeight}`}
      className={cn(
        'pointer-events-none absolute -top-1 left-0 overflow-visible [--knob-bottom:color-mix(in_srgb,#fff_35%,var(--surface))] [--knob-dish:color-mix(in_srgb,var(--ink)_7%,var(--surface))] [--knob-shade:color-mix(in_srgb,var(--ink)_20%,transparent)] [--knob-top:#fff] [filter:drop-shadow(0_1px_1.5px_var(--knob-shade))_drop-shadow(1px_4px_4px_var(--knob-shade))] dark:[--knob-bottom:#343b48] dark:[--knob-dish:#232933] dark:[--knob-shade:rgb(0_0_0/0.4)] dark:[--knob-top:#4a5262]',
        isHeld && 'z-10',
      )}
    >
      <defs>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--knob-top)" />
          <stop offset="1" stopColor="var(--knob-bottom)" />
        </linearGradient>
        <linearGradient id={`${id}-edge`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--channel-rim)" />
          <stop offset="0.45" stopColor="var(--channel-rim)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--channel-shade)" stopOpacity="0.8" />
        </linearGradient>
        <linearGradient id={`${id}-gloss`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.34" />
          <stop offset="0.42" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.62" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.16" />
        </linearGradient>
        <clipPath id={`${id}-body`}>
          <path ref={clipRef} />
        </clipPath>
      </defs>
      <g className={cn('transition-[scale] duration-200 ease-spring', isHeld && 'scale-107')}>
        <path ref={bodyRef} fill={`url(#${id}-face)`} />
        <g clipPath={`url(#${id}-body)`}>
          <path ref={edgeRef} fill="none" stroke={`url(#${id}-edge)`} strokeWidth="3" />
        </g>
        <rect ref={dishRef} className="fill-(--knob-dish)" />
        <rect
          ref={dotRef}
          className={
            isEmpty
              ? 'fill-(--hole)'
              : cn('fill-current text-accent transition-[color] duration-200', knob.className)
          }
        />
        {!isEmpty && <rect ref={glossRef} fill={`url(#${id}-gloss)`} />}
      </g>
    </svg>
  )
}

function setSize(rect: SVGRectElement | null, width: number, height: number) {
  if (!rect) return
  rect.setAttribute('x', (-width / 2).toFixed(2))
  rect.setAttribute('y', (-height / 2).toFixed(2))
  rect.setAttribute('width', width.toFixed(2))
  rect.setAttribute('height', height.toFixed(2))
  rect.setAttribute('rx', (Math.min(width, height) / 2).toFixed(2))
}

import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { createDropGeometry } from './drop-geometry'
import { CHANNEL_HEIGHT, type SliderDrawingProps } from './slider-parts'
import { SliderDropKnob } from './SliderDropKnob'
import { SliderDropOutline } from './SliderDropOutline'

const TOP = -CHANNEL_HEIGHT / 2
/** Between the middle of a stop and a knob without a choice, which it makes room for. */
const BESIDE_KNOB = 8

/** Draws a sunken channel with a hollow per stop, and a knob that flows from one to the next. */
export function SliderDrop(props: SliderDrawingProps) {
  const { stops = [], knobs, isFilled } = props
  const id = useId()
  const rootRef = useRef<HTMLSpanElement>(null)
  const fillRef = useRef<SVGRectElement>(null)
  const [width, setWidth] = useState(0)
  const stopCount = stops.length
  const geometry = useMemo(
    () => (width > 0 ? createDropGeometry(width, stopCount) : null),
    [width, stopCount],
  )
  const filledBy = isFilled ? knobs[0].position : undefined
  const waitingDrop = knobs[0].isEmpty ? geometry?.getDrop(0.5) : undefined

  useLayoutEffect(() => {
    if (!rootRef.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(rootRef.current)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    if (!geometry || !filledBy) return
    const paint = (position: number) => {
      const end = geometry.getDrop(position).x + geometry.channelRadius
      fillRef.current?.setAttribute('width', end.toFixed(2))
    }
    paint(filledBy.value)
    return filledBy.subscribe(paint)
  }, [geometry, filledBy])

  return (
    <span
      ref={rootRef}
      aria-hidden
      className="absolute inset-0 [--channel-rim:rgb(255_255_255/0.95)] [--channel-shade:color-mix(in_srgb,var(--ink)_22%,transparent)] [--channel:color-mix(in_srgb,var(--ink)_3.5%,var(--well))] [--hole:color-mix(in_srgb,var(--ink)_57%,var(--surface))] dark:[--channel-rim:rgb(255_255_255/0.09)] dark:[--channel-shade:rgb(0_0_0/0.75)] dark:[--channel:#13161c] dark:[--hole:#020304]"
    >
      {geometry ? (
        <svg
          width={width}
          height={CHANNEL_HEIGHT}
          viewBox={`0 ${TOP} ${width} ${CHANNEL_HEIGHT}`}
          className="absolute top-0 left-0 overflow-visible"
        >
          <defs>
            <clipPath id={`${id}-channel`}>
              <path d={geometry.channelPath} />
            </clipPath>
            <filter id={`${id}-shade`} x="-20%" y="-60%" width="140%" height="220%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
            <filter id={`${id}-rim`} x="-5%" y="-20%" width="110%" height="140%">
              <feGaussianBlur stdDeviation="0.7" />
            </filter>
          </defs>
          <path
            d={geometry.channelPath}
            transform="translate(1 1.3)"
            filter={`url(#${id}-rim)`}
            className="fill-none stroke-(--channel-rim) stroke-2"
          />
          <path d={geometry.channelPath} className="fill-(--channel)" />
          <g clipPath={`url(#${id}-channel)`}>
            {filledBy && (
              <rect
                ref={fillRef}
                y={TOP}
                height={CHANNEL_HEIGHT}
                rx={geometry.channelRadius}
                className="fill-accent/30"
              />
            )}
            <path
              d={`M-40 -66H${width + 40}V66H-40Z${geometry.channelPath}`}
              fillRule="evenodd"
              transform="translate(2.5 3.5)"
              filter={`url(#${id}-shade)`}
              className="fill-(--channel-shade)"
            />
          </g>
          <path
            d={geometry.channelPath}
            className="fill-none contrast-more:stroke-soft contrast-more:stroke-[1.5]"
          />
          {geometry.stops.map((x, index) => (
            <circle
              key={index}
              cx={x}
              r={5}
              style={{ translate: `${waitingDrop ? besideDrop(x, waitingDrop) - x : 0}px` }}
              className={cn(
                'origin-center fill-(--hole) transition-[scale,translate,fill] [transform-box:fill-box] duration-250 ease-spring',
                stops[index].isLit &&
                  cn('scale-120 fill-current text-accent', stops[index].className),
              )}
            />
          ))}
        </svg>
      ) : (
        <SliderDropOutline stopCount={stopCount} knobs={knobs} />
      )}
      {geometry &&
        knobs.map((knob, index) => <SliderDropKnob key={index} knob={knob} geometry={geometry} />)}
    </span>
  )
}

function besideDrop(x: number, drop: { x: number; left: number; right: number }) {
  return x < drop.x ? Math.min(x, drop.left - BESIDE_KNOB) : Math.max(x, drop.right + BESIDE_KNOB)
}

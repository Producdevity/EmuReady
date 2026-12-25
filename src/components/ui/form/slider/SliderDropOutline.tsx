import { CHANNEL_HEIGHT, KNOB_SIZE, type SliderKnob } from './slider-parts'

interface Props {
  stopCount: number
  knobs: readonly SliderKnob[]
}

/** The slider in plain shapes, until its width is known. */
export function SliderDropOutline(props: Props) {
  const { stopCount, knobs } = props
  if (stopCount === 0) return <span className="absolute inset-0 rounded-full bg-(--channel)" />

  const share = 100 / stopCount
  const spots = [
    ...Array.from({ length: stopCount }, (_, index) => ({
      key: `stop-${index}`,
      left: (index + 0.5) * share,
      size: `min(${CHANNEL_HEIGHT}px, ${share}% - 2px)`,
      className: 'bg-(--channel)',
    })),
    ...knobs.map((knob, index) => ({
      key: `knob-${index}`,
      left: share / 2 + knob.position.value * (100 - share),
      size: `min(${KNOB_SIZE}px, ${share}% - 10px)`,
      className: 'bg-knob-face',
    })),
  ]

  return (
    <>
      <span
        className="absolute top-1/2 h-5 -translate-y-1/2 bg-(--channel)"
        style={{ insetInline: `${share / 2}%` }}
      />
      {spots.map(({ key, left, size, className }) => (
        <span
          key={key}
          className={`absolute top-1/2 aspect-square -translate-1/2 rounded-full ${className}`}
          style={{ left: `${left}%`, width: size }}
        />
      ))}
    </>
  )
}

import { type ReactNode } from 'react'

interface Props {
  text: string
  children: ReactNode
}

export function StickyBar(props: Props) {
  return (
    <div
      data-bottom-bar
      className="sticky bottom-4 z-10 mt-4.5 duration-220 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2.5 flex flex-wrap items-center gap-2.5 rounded-card bg-card-face px-4 py-3 shadow-floating"
    >
      <p aria-live="polite" className="mr-auto px-1 font-semibold tabular-nums max-sm:w-full">
        {props.text}
      </p>
      {props.children}
    </div>
  )
}

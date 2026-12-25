import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      breakpoint: ['desk'],
      ease: ['spring'],
      radius: ['tag', 'cover', 'control', 'field', 'track', 'list', 'card'],
      shadow: [
        'low',
        'raised',
        'floating',
        'modal',
        'sunken',
        'sunken-deep',
        'key',
        'key-hover',
        'fill',
        'fill-pressed',
        'toast',
        'switch-on',
        'knob',
        'knob-on',
      ],
      text: ['hero', 'title', 'section', 'verdict'],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      breakpoint: ['desk'],
      ease: ['spring'],
      radius: ['tag', 'cover', 'control', 'field', 'track', 'list', 'card'],
      shadow: [
        'raised',
        'floating',
        'modal',
        'sunken',
        'sunken-deep',
        'button',
        'button-hover',
        'button-pressed',
        'main',
        'delete',
        'filled-pressed',
        'pad',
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

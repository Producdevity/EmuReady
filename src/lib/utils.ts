import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      breakpoint: ['desk'],
      ease: ['spring'],
      radius: [
        'tag',
        'cover',
        'control',
        'button',
        'button-sm',
        'button-lg',
        'input',
        'field',
        'track',
        'list',
        'card',
      ],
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
        'main-hover',
        'delete',
        'delete-hover',
        'filled-pressed',
        'pad',
        'toast',
        'switch-on',
        'knob',
      ],
      text: ['hero', 'title', 'section', 'verdict'],
    },
    classGroups: {
      'bg-image': [
        {
          bg: ['button-face', 'main-face', 'delete-face', 'card-face', 'knob-face', 'fill-face'],
        },
      ],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

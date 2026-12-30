import { type ComponentProps } from 'react'
import type { ClerkProvider } from '@clerk/nextjs'

export const clerkAppearance: ComponentProps<typeof ClerkProvider>['appearance'] = {
  options: { logoImageUrl: '/logo/pegs.svg' },
  variables: {
    colorPrimary: 'var(--fill)',
    colorPrimaryForeground: 'var(--on-fill)',
    colorDanger: 'var(--danger)',
    colorSuccess: 'var(--success)',
    colorWarning: 'var(--warning)',
    colorNeutral: 'var(--ink)',
    colorForeground: 'var(--ink)',
    colorMuted: 'var(--well)',
    colorMutedForeground: 'var(--soft)',
    colorBackground: 'var(--surface)',
    colorInput: 'var(--well)',
    colorInputForeground: 'var(--ink)',
    colorRing: 'var(--accent)',
    colorModalBackdrop: 'var(--overlay)',
    borderRadius: '0.875rem',
    fontFamily: 'inherit',
  },
  elements: {
    formButtonPrimary: {
      height: '2.875rem',
      border: 0,
      borderRadius: 'var(--button-corner)',
      background: 'var(--main-face)',
      fontSize: '1rem',
      fontWeight: 600,
      '&&&': { boxShadow: 'var(--main-rim), var(--button-around)' },
      '&:focus-visible': { outline: '3px solid var(--ink)', outlineOffset: '3px' },
      '&::before, &::after': { display: 'none' },
    },
    formFieldInput: {
      '&:not([type="checkbox"], [type="radio"])': {
        height: '3rem',
        maxHeight: 'none',
        borderRadius: 'var(--input-corner)',
        paddingInline: '1rem',
        fontSize: '1rem',
        '&:not(:focus)': {
          boxShadow:
            'inset 3px 3px 7px var(--sunken-shade), inset -3px -3px 6px var(--sunken-light)',
        },
      },
    },
  },
}

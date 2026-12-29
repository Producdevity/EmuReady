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
}

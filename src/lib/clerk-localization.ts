import { type ClerkProvider } from '@clerk/nextjs'
import { type ComponentProps } from 'react'

const PURPOSE = 'You can browse all reports without an account.'

export const clerkLocalization: ComponentProps<typeof ClerkProvider>['localization'] = {
  signIn: {
    start: {
      title: 'Sign in',
      subtitle: `${PURPOSE} Sign in to add reports, vote and save games.`,
      actionText: 'No account?',
      actionLink: 'Sign up',
    },
  },
  signUp: {
    start: {
      title: 'Sign up',
      subtitle: `${PURPOSE} Sign up to add reports, vote and save games.`,
      actionText: 'Already have an account?',
      actionLink: 'Sign in',
    },
  },
}

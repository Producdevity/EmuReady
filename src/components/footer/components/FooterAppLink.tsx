'use client'

import { type PropsWithChildren } from 'react'
import { Button } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'

interface Props extends PropsWithChildren {
  href: string
  appName: 'emuready_beta' | 'emuready_lite'
}

export function FooterAppLink(props: Props) {
  return (
    <Button asChild variant="secondary" size="sm">
      <a
        href={props.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          trackEvent('app_download_click', {
            platform: 'android',
            app_name: props.appName,
            link_location: 'footer',
          })
        }
      >
        {props.children}
      </a>
    </Button>
  )
}

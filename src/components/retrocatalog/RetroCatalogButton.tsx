'use client'

import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { buttonVariants } from '@/components/ui'
import { type RetroCatalogLinkLocation, trackEvent } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import { RetroCatalogIconAnimated } from './RetroCatalogIconAnimated'
import { useRetroCatalogDevice } from './useRetroCatalogDevice'

const variants = {
  link: 'inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline',
  button: cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'overflow-visible'),
}

interface Props {
  brandName: string
  modelName: string
  variant?: keyof typeof variants
  analyticsSource: RetroCatalogLinkLocation
  className?: string
}

export function RetroCatalogButton(props: Props) {
  const [isHovered, setIsHovered] = useState(false)
  const { url } = useRetroCatalogDevice({
    brandName: props.brandName,
    modelName: props.modelName,
  })

  if (!url) return null

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        trackEvent('partner_link_click', {
          partner: 'retrocatalog',
          link_location: props.analyticsSource,
        })
      }
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title="Opens RetroCatalog in a new tab"
      aria-label={`View ${props.brandName} ${props.modelName} specifications on RetroCatalog`}
      className={cn(variants[props.variant ?? 'link'], props.className)}
    >
      <RetroCatalogIconAnimated size="sm" showAccent={isHovered} />
      Device specs
      <ExternalLink aria-hidden className="size-3" />
    </a>
  )
}

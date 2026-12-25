'use client'

import { usePathname } from 'next/navigation'
import { PageMenu } from '@/components/ui'

const PAGES = [
  { title: 'Overview', href: '/docs/api' },
  { title: 'Endpoints', href: '/docs/api/reference' },
  { title: 'Try the API', href: '/docs/api/swagger' },
]

export function DocsNav() {
  return <PageMenu label="API documentation" items={PAGES} current={usePathname()} />
}

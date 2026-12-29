'use client'

import { X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { Logo } from '@/components/logo/Logo'
import { Button } from '@/components/ui'
import { androidAppLink, isAppPath } from '@/lib/app-links'
import { closeBar } from './open-in-app-bar'

/** Safari draws its own bar from the page's metadata. Android browsers have none. */
function OpenInAppBar() {
  const pathname = usePathname()

  if (!isAppPath(pathname)) return null

  return (
    <aside
      aria-label="EmuReady app"
      className="app-bar:flex hidden items-center gap-3 border-b border-line bg-card-face px-2 py-2"
    >
      <Button variant="ghost" size="icon" aria-label="Close" className="size-11" onClick={closeBar}>
        <X />
      </Button>
      <Logo width={40} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">EmuReady app</p>
        <p className="truncate text-xs text-soft">Free on Google Play</p>
      </div>
      <Button asChild variant="primary" className="h-11 rounded-full px-5">
        <a href={androidAppLink(pathname)}>Open</a>
      </Button>
    </aside>
  )
}

export default OpenInAppBar

import Link from 'next/link'
import { Suspense } from 'react'
import { HeaderAccount } from './HeaderAccount'
import { HeaderMenu } from './HeaderMenu'
import { HeaderMyDevice } from './HeaderMyDevice'
import { HeaderNav } from './HeaderNav'
import { HeaderSearch } from './HeaderSearch'

export function Header() {
  return (
    <header className="sticky top-0 z-40 page-width flex h-(--header-height) items-center gap-1.5 bg-ground/94 backdrop-blur-[14px] print:hidden min-[22.5rem]:gap-2 xl:gap-3">
      <Link
        href="/"
        className="mr-auto text-[1.375rem] font-bold tracking-[-0.04em] desk:mr-1 xl:mr-4"
      >
        EmuReady
      </Link>
      <Suspense fallback={null}>
        <HeaderNav />
        <HeaderSearch />
        <HeaderMyDevice />
        <HeaderAccount />
        <HeaderMenu />
      </Suspense>
    </header>
  )
}

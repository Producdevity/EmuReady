import Link from 'next/link'
import { Suspense } from 'react'
import { Logo } from '@/components/logo/Logo'
import { HeaderAccount } from './HeaderAccount'
import { HeaderMenu } from './HeaderMenu'
import { HeaderMyDevice } from './HeaderMyDevice'
import { HeaderNav } from './HeaderNav'
import { HeaderSearch } from './HeaderSearch'

export function Header() {
  return (
    <header className="sticky top-0 z-40 page-width flex h-(--header-height) items-center gap-1.5 bg-ground after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-3.5 after:bg-linear-to-b after:from-ground print:hidden min-[22.5rem]:gap-2 xl:gap-3">
      <Link
        href="/"
        className="group/logo mr-auto flex items-center gap-2 text-[1.375rem] font-bold tracking-[-0.04em] desk:mr-1 desk:gap-2.5 xl:mr-4"
      >
        <Logo width={36} pressesOnHover className="shrink-0 desk:h-7.5 desk:w-11.25" />
        <span className="max-[24rem]:sr-only desk:max-[67rem]:sr-only">EmuReady</span>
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

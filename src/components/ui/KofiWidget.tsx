import Image from 'next/image'
import { env } from '@/lib/env'

function KofiWidget() {
  return (
    <a
      href={env.KOFI_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-4 left-4 z-40 hidden h-[46px] items-center gap-2 rounded-full bg-[#6a64ff] px-5 text-base text-white shadow-lg transition-transform hover:scale-105 md:inline-flex"
    >
      <Image src="/assets/kofi/kofi_symbol.svg" alt="" width={39} height={31} unoptimized />
      Support Us
    </a>
  )
}

export default KofiWidget

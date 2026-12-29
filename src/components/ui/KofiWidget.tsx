import Image from 'next/image'
import { Button } from '@/components/ui/Button'
import { env } from '@/lib/env'

function KofiWidget() {
  return (
    <Button
      asChild
      variant="secondary"
      className="fixed right-4 bottom-4 z-30 bg-ground max-desk:hidden print:hidden in-[body:has([data-vote-reminder])]:hidden"
    >
      <a href={env.KOFI_URL} target="_blank" rel="noopener noreferrer">
        <Image src="/assets/kofi/kofi_symbol.svg" alt="" width={28} height={22} unoptimized />
        Support Us
      </a>
    </Button>
  )
}

export default KofiWidget

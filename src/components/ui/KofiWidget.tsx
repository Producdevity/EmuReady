import Image from 'next/image'
import { Button } from '@/components/ui/Button'
import { env } from '@/lib/env'

function KofiWidget() {
  return (
    <Button
      asChild
      variant="secondary"
      className="fixed bottom-4 left-4 z-30 bg-key-solid shadow-key-hover max-desk:hidden"
    >
      <a href={env.KOFI_URL} target="_blank" rel="noopener noreferrer">
        <Image src="/assets/kofi/kofi_symbol.svg" alt="" width={28} height={22} unoptimized />
        Support Us
      </a>
    </Button>
  )
}

export default KofiWidget

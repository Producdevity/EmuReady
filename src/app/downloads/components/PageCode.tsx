import Image from 'next/image'
import { Card } from '@/components/ui'

/** For visitors on a PC, who install the app on another device. */
export function PageCode() {
  return (
    <Card className="flex items-center gap-4.5 max-desk:hidden desk:p-4.5">
      <Image
        src="/assets/app/downloads-qr.svg"
        width={132}
        height={132}
        unoptimized
        alt="QR code with the address of this page"
        className="rounded-lg"
      />
      <p>
        <span className="block font-semibold">On your Android device</span>
        <span className="mt-1 block text-[15px] text-soft">
          Scan the code to open this page there.
        </span>
      </p>
    </Card>
  )
}

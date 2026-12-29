import { type Metadata } from 'next'
import { Suspense } from 'react'
import { decodeText } from '@/features/reports/shared/address-params'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { getEmulatorForSEO } from '@/server/db/seo-queries'
import { EmulatorPageContent } from './components/EmulatorPageContent'
import { EmulatorSkeleton } from './components/EmulatorSkeleton'
import { getEmulatorDescription } from './emulator-description'

interface Props {
  params: Promise<{ name: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { name } = await props.params
  const emulator = await getEmulatorForSEO(decodeText(name))
  if (!emulator) return { title: 'Emulator not found', robots: { index: false } }

  return generatePageMetadata(
    emulator.name,
    getEmulatorDescription(emulator),
    `/emulators/${emulator.address}`,
  )
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<EmulatorSkeleton />}>
      <EmulatorPageContent params={props.params} />
    </Suspense>
  )
}

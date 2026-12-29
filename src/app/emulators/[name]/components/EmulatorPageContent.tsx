import { notFound, permanentRedirect } from 'next/navigation'
import { getEmulatorDescription } from '@/app/emulators/[name]/emulator-description'
import { PageWithMetadata } from '@/components/seo/PageWithMetadata'
import { SavedListCheck } from '@/features/reports/browse/client/first-page/SavedListCheck'
import { decodeText } from '@/features/reports/shared/address-params'
import { breadcrumbData, emulatorPageData } from '@/lib/seo/structured-data'
import { getFirstEmulator } from '@/server/api/first-pages'
import { getEmulatorForSEO } from '@/server/db/seo-queries'
import { EmulatorPage } from './EmulatorPage'

interface Props {
  params: Promise<{ name: string }>
}

export async function EmulatorPageContent(props: Props) {
  const requested = decodeText((await props.params).name)
  const emulator = await getEmulatorForSEO(requested)
  if (!emulator) notFound()

  const path = `/emulators/${emulator.address}`
  if (requested !== emulator.address) permanentRedirect(path)

  const pageData = emulatorPageData({
    path,
    description: getEmulatorDescription(emulator),
    name: emulator.name,
    officialUrl: emulator.officialUrl,
  })
  const breadcrumbs = breadcrumbData([
    { name: 'Emulators', path: '/emulators' },
    { name: emulator.name, path },
  ])

  return (
    <PageWithMetadata structuredData={[pageData, breadcrumbs]}>
      <SavedListCheck />
      <EmulatorPage emulator={emulator} firstPage={getFirstEmulator(emulator.id)} />
    </PageWithMetadata>
  )
}

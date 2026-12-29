'use client'

import dynamic from 'next/dynamic'
import { LoadingSpinner, Modal } from '@/components/ui'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { EMULATOR_CONFIG_FORMATS } from '@/shared/emulator-config/formats'
import getErrorMessage from '@/utils/getErrorMessage'

const EmulatorConfigFile = dynamic(
  () => import('./EmulatorConfigFile').then((module) => module.EmulatorConfigFile),
  { loading: () => <LoadingSpinner text="Generating the config..." /> },
)

interface Props {
  reportType: ListingType
  reportId: string
  onClose: () => void
}

/** Mount it only while it is open, so the file is generated again for every opening. */
export function EmulatorConfigDialog(props: Props) {
  const router = props.reportType === 'handheld' ? api.listings : api.pcListings
  const configQuery = router.getConfig.useQuery(
    { id: props.reportId },
    { staleTime: 0, gcTime: 0, refetchOnWindowFocus: false },
  )
  const config = configQuery.data

  return (
    <Modal
      isOpen
      onClose={props.onClose}
      title={
        config
          ? `${EMULATOR_CONFIG_FORMATS[config.type].emulatorName} Configuration`
          : 'Emulator Config'
      }
      description={
        config && `${config.listing.game} on ${config.listing.emulator} (${config.listing.system})`
      }
      size="4xl"
    >
      {config ? (
        <EmulatorConfigFile file={config} />
      ) : configQuery.error ? (
        <p role="alert" className="py-8 text-center text-danger">
          Failed to generate config: {getErrorMessage(configQuery.error)}
        </p>
      ) : (
        <LoadingSpinner text="Generating the config..." />
      )}
    </Modal>
  )
}

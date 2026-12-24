'use client'

import { Settings } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { CACHE_DURATIONS } from '@/data/constants'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import ViewConfigModal from './ViewConfigModal'

interface Props {
  reportType: ListingType
  reportId: string
  emulatorId: string
}

type ConfigFile = RouterOutput['listings']['getConfig']

function ViewConfigButton(props: Props) {
  const [configData, setConfigData] = useState<ConfigFile | null>(null)

  const currentUserQuery = api.users.me.useQuery()
  const isAdmin = roleIncludesRole(currentUserQuery.data?.role, Role.ADMIN)
  const isDeveloper = roleIncludesRole(currentUserQuery.data?.role, Role.DEVELOPER)

  const verifiedDeveloperQuery = api.users.isVerifiedDeveloper.useQuery(
    { emulatorId: props.emulatorId },
    {
      enabled: !!currentUserQuery.data?.id && isDeveloper && !isAdmin,
      staleTime: CACHE_DURATIONS.MEDIUM,
    },
  )

  const isVerifiedDeveloper = verifiedDeveloperQuery.data === true
  const canViewConfig = isAdmin || (isDeveloper && isVerifiedDeveloper)

  const router = props.reportType === 'handheld' ? api.listings : api.pcListings
  const fetchConfigQuery = router.getConfig.useQuery(
    { id: props.reportId },
    { enabled: false, staleTime: 0 },
  )

  if (!canViewConfig) return null

  const handleViewConfig = async () => {
    try {
      const result = await fetchConfigQuery.refetch()
      if (result.data) {
        setConfigData(result.data)
      }
      if (result.error) {
        toast.error(`Failed to generate config: ${getErrorMessage(result.error)}`)
      }
    } catch (error) {
      toast.error(`Failed to generate config: ${getErrorMessage(error)}`)
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        icon={Settings}
        onClick={handleViewConfig}
        isLoading={fetchConfigQuery.isFetching}
      >
        Emulator Config
      </Button>

      {configData && (
        <ViewConfigModal onClose={() => setConfigData(null)} configData={configData} />
      )}
    </>
  )
}

export default ViewConfigButton

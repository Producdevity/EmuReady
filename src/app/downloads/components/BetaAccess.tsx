'use client'

import { Check } from 'lucide-react'
import { useState } from 'react'
import { Button, Card, ListRow, ListSkeleton, LocalizedDate, Section } from '@/components/ui'
import { api } from '@/lib/api'
import { env } from '@/lib/env'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { EntitlementSource } from '@orm'
import { VerifyPlayPurchaseDialog } from './VerifyPlayPurchaseDialog'

export function BetaAccess() {
  const [isVerifying, setIsVerifying] = useState(false)
  const accessQuery = api.entitlements.getMy.useQuery()
  const connectPatreon = api.entitlements.linkPatreonStart.useMutation({
    onSuccess: ({ url }) => {
      window.location.href = url
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Patreon could not be opened'))
    },
  })

  if (accessQuery.isPending) return <ListSkeleton rows={3} />
  if (accessQuery.isError) return null

  const { items, playVerificationEnabled } = accessQuery.data
  const grantedAt = (source: EntitlementSource) =>
    items.find((item) => item.source === source)?.grantedAt
  const playDate = grantedAt(EntitlementSource.PLAY)
  const patreonDate = grantedAt(EntitlementSource.PATREON)
  const manualDate = grantedAt(EntitlementSource.MANUAL)
  const granted = <Check aria-hidden className="size-5 shrink-0 text-success" />

  return (
    <Card>
      <Section title="Beta access">
        <ul className="inset-lines -mx-4 -mb-2 desk:-mx-5">
          <ListRow
            title="Google Play purchase"
            detail={
              playDate ? (
                <>
                  Verified on <LocalizedDate date={playDate} format="date" />
                </>
              ) : (
                'Not verified'
              )
            }
            trailing={
              playDate
                ? granted
                : playVerificationEnabled && (
                    <Button variant="secondary" size="sm" onClick={() => setIsVerifying(true)}>
                      Verify
                    </Button>
                  )
            }
          />
          <ListRow
            title="Patreon"
            detail={
              patreonDate ? (
                <>
                  Connected on <LocalizedDate date={patreonDate} format="date" />
                </>
              ) : env.ENABLE_PATREON_VERIFICATION ? (
                'Not connected'
              ) : (
                'Connecting is not available yet'
              )
            }
            trailing={
              patreonDate
                ? granted
                : env.ENABLE_PATREON_VERIFICATION && (
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label="Connect Patreon"
                      isLoading={connectPatreon.isPending || connectPatreon.isSuccess}
                      onClick={() => connectPatreon.mutate({})}
                    >
                      Connect
                    </Button>
                  )
            }
          />
          <ListRow
            title="Access given by EmuReady"
            detail={
              manualDate ? (
                <>
                  Since <LocalizedDate date={manualDate} format="date" />
                </>
              ) : (
                'None'
              )
            }
            trailing={manualDate && granted}
          />
        </ul>
      </Section>
      {isVerifying && <VerifyPlayPurchaseDialog onClose={() => setIsVerifying(false)} />}
    </Card>
  )
}

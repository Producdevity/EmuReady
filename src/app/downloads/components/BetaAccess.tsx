import { Check, Gift, Heart } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, DialogPresence, IconTile, ListRow, LocalizedDate } from '@/components/ui'
import { api } from '@/lib/api'
import { env } from '@/lib/env'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { EntitlementSource } from '@orm'
import { VerifyPlayPurchaseDialog } from './VerifyPlayPurchaseDialog'

interface Props {
  access: RouterOutput['entitlements']['getMy']
}

export function BetaAccess(props: Props) {
  const { items, playVerificationEnabled } = props.access
  const [isVerifying, setIsVerifying] = useState(false)
  const connectPatreon = api.entitlements.linkPatreonStart.useMutation({
    onSuccess: ({ url }) => {
      window.location.assign(url)
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Patreon could not be opened'))
    },
  })

  const grantedAt = (source: EntitlementSource) =>
    items.find((item) => item.source === source)?.grantedAt
  const playDate = grantedAt(EntitlementSource.PLAY)
  const patreonDate = grantedAt(EntitlementSource.PATREON)
  const manualDate = grantedAt(EntitlementSource.MANUAL)
  const active = <Badge variant="success">Active</Badge>

  return (
    <>
      <ul className="inset-lines border-t">
        <ListRow
          leading={<IconTile icon={Check} />}
          title="Google Play purchase"
          detail={
            playDate ? (
              <>
                Verified <LocalizedDate date={playDate} format="date" />
              </>
            ) : playVerificationEnabled ? (
              'Enter the order number'
            ) : (
              'Checking purchases is not available yet'
            )
          }
          trailing={
            playDate
              ? active
              : playVerificationEnabled && (
                  <Button variant="secondary" size="sm" onClick={() => setIsVerifying(true)}>
                    Verify
                  </Button>
                )
          }
        />
        <ListRow
          leading={<IconTile icon={Heart} />}
          title="Patreon"
          detail={
            patreonDate ? (
              <>
                Connected <LocalizedDate date={patreonDate} format="date" />
              </>
            ) : env.ENABLE_PATREON_VERIFICATION ? (
              'Connect your account'
            ) : (
              'Connecting is not available yet'
            )
          }
          trailing={
            patreonDate
              ? active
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
        {manualDate && (
          <ListRow
            leading={<IconTile icon={Gift} />}
            title="Access given by EmuReady"
            detail={
              <>
                Since <LocalizedDate date={manualDate} format="date" />
              </>
            }
            trailing={active}
          />
        )}
      </ul>
      <DialogPresence>
        {isVerifying && <VerifyPlayPurchaseDialog onClose={() => setIsVerifying(false)} />}
      </DialogPresence>
    </>
  )
}

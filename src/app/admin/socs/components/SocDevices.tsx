import { ChevronRight } from 'lucide-react'
import { List, ListRow, ListSkeleton } from '@/components/ui'
import { api } from '@/lib/api'
import { brandedName } from '@/utils/hardware-label'
import { formatCountLabel } from '@/utils/text'
import { Prisma } from '@orm'

const SHOWN = 5

interface Props {
  socId: string
  count: number
}

export function SocDevices(props: Props) {
  const query = api.devices.get.useQuery(
    {
      socId: props.socId,
      limit: SHOWN,
      sortField: 'listings',
      sortDirection: Prisma.SortOrder.desc,
    },
    { enabled: props.count > 0 },
  )
  const devices = query.data?.devices ?? []
  const hiddenCount = props.count - devices.length

  return (
    <section className="mt-6">
      <h3 className="mb-1 font-semibold">Devices with this chip</h3>
      {query.isLoading ? (
        <ListSkeleton rows={2} />
      ) : devices.length === 0 ? (
        <p className="text-soft">No devices</p>
      ) : (
        <>
          <List surface="flat" className="-mx-4 bg-transparent desk:-mx-5">
            {devices.map((device) => (
              <ListRow
                key={device.id}
                title={brandedName(device)}
                detail={formatCountLabel('report', device._count.listings)}
                trailing={<ChevronRight aria-hidden className="size-5 text-soft" />}
                href={{
                  pathname: '/admin/devices',
                  query: { search: brandedName(device), open: device.id },
                }}
              />
            ))}
          </List>
          {hiddenCount > 0 && (
            <p className="mt-2 text-sm text-soft">
              {`And ${formatCountLabel('other device', hiddenCount)}`}
            </p>
          )}
        </>
      )}
    </section>
  )
}

'use client'

import { SlidersHorizontal } from 'lucide-react'
import Link from 'next/link'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { AdminPage } from '@/components/admin'
import { Button, Card } from '@/components/ui'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { EmulatorEditForm } from './components/EmulatorEditForm'
import { ManagedEmulatorState } from './components/ManagedEmulatorState'
import { SupportedSystemsForm } from './components/SupportedSystemsForm'
import { useManagedEmulator } from './useManagedEmulator'

interface Props {
  emulatorId: string
}

export default function EditEmulatorClientPage(props: Props) {
  const { query, viewer, canManage } = useManagedEmulator(props.emulatorId)
  const emulator = query.data

  return (
    <AdminPage
      title={emulator?.name ?? 'Emulator'}
      back={{ href: ADMIN_ROUTES.EMULATORS, label: 'Emulators' }}
      actions={
        emulator &&
        canManage && (
          <Button asChild variant="secondary" icon={SlidersHorizontal}>
            <Link href={`${ADMIN_ROUTES.EMULATORS}/${emulator.id}/custom-fields`}>
              {`Settings, ${emulator._count.customFieldDefinitions}`}
            </Link>
          </Button>
        )
      }
    >
      {emulator && canManage ? (
        <div className="grid grid-cols-1 items-start gap-6 desk:grid-cols-2">
          <Card>
            <h2 className="mb-5 text-section">Details</h2>
            <EmulatorEditForm emulator={emulator} />
          </Card>
          <Card>
            <h2 className="mb-4 text-section">Systems</h2>
            <SupportedSystemsForm
              key={emulator.systems.map((system) => system.id).join()}
              emulator={emulator}
              canChange={roleIncludesRole(viewer?.role, Role.SUPER_ADMIN)}
            />
          </Card>
        </div>
      ) : (
        <ManagedEmulatorState query={query} canManage={canManage} />
      )}
    </AdminPage>
  )
}

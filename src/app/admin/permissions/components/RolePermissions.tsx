import { useState } from 'react'
import {
  groupPermissions,
  type MatrixPermission,
  type PermissionChanges,
  toggleChange,
} from '@/app/admin/permissions/permission-changes'
import { SaveBar } from '@/components/admin'
import { WIDE_QUERY } from '@/components/catalog/CatalogLayout'
import { Section } from '@/components/ui'
import { useMediaQuery } from '@/hooks'
import { type Role } from '@orm'
import { PermissionGrid } from './PermissionGrid'
import { PermissionSwitches } from './PermissionSwitches'
import { SavePermissionsDialog } from './SavePermissionsDialog'

const FORM_ID = 'role-permissions'

interface Props {
  permissions: MatrixPermission[]
  canChange: boolean
}

export function RolePermissions(props: Props) {
  const isWide = useMediaQuery(WIDE_QUERY)
  const [changes, setChanges] = useState<PermissionChanges>(new Map())
  const [isConfirming, setIsConfirming] = useState(false)
  const groups = groupPermissions(props.permissions)
  const toggle = (permission: MatrixPermission, role: Role) =>
    setChanges((current) => toggleChange(current, permission, role))

  return (
    <form
      id={FORM_ID}
      onSubmit={(event) => {
        event.preventDefault()
        setIsConfirming(true)
      }}
    >
      {isWide ? (
        <div className="space-y-7">
          {groups.map((group) => (
            <Section key={group.name} title={group.name}>
              <PermissionGrid
                label={group.name}
                permissions={group.permissions}
                changes={changes}
                canChange={props.canChange}
                onToggle={toggle}
              />
            </Section>
          ))}
        </div>
      ) : (
        <PermissionSwitches
          groups={groups}
          changes={changes}
          canChange={props.canChange}
          onToggle={toggle}
        />
      )}
      <SaveBar
        changeCount={changes.size}
        isSaving={isConfirming}
        onCancel={() => setChanges(new Map())}
        formId={FORM_ID}
      />
      {isConfirming && (
        <SavePermissionsDialog
          changes={changes}
          onChange={setChanges}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </form>
  )
}

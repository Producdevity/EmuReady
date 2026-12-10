'use client'

import { useState, useMemo } from 'react'
import { Button, Checkbox, Input } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterInput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { type System } from '@orm'

interface Props {
  emulatorId: string
  allSystems: System[]
  currentlySupportedSystems: Pick<System, 'id' | 'name'>[]
}

function ManageSupportedSystems(props: Props) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedSystemIds, setSelectedSystemIds] = useState(
    () => new Set(props.currentlySupportedSystems.map((system) => system.id)),
  )
  const [previousSystems, setPreviousSystems] = useState(props.currentlySupportedSystems)

  if (previousSystems !== props.currentlySupportedSystems) {
    setPreviousSystems(props.currentlySupportedSystems)
    setSelectedSystemIds(new Set(props.currentlySupportedSystems.map((system) => system.id)))
  }

  const filteredSystems = useMemo(
    () =>
      props.allSystems
        .filter((system) => system.name.toLowerCase().includes(searchQuery.toLowerCase()))
        .sort((a, b) => {
          const aSelected = selectedSystemIds.has(a.id) ? -1 : 1
          const bSelected = selectedSystemIds.has(b.id) ? -1 : 1
          const aName = a.name.toLowerCase()
          const bName = b.name.toLowerCase()
          if (aSelected !== bSelected) return aSelected
          if (aName < bName) return -1
          if (aName > bName) return 1
          return 0
        }),
    [props.allSystems, searchQuery, selectedSystemIds],
  )

  const utils = api.useUtils()
  const updateMutation = api.emulators.updateSupportedSystems.useMutation({
    onSuccess: async () => {
      toast.success('Supported systems updated successfully!')
      await utils.emulators.byId.invalidate({ id: props.emulatorId })
    },
    onError: (error) => {
      toast.error(`Error updating systems: ${getErrorMessage(error)}`)
      console.error('Error updating supported systems:', error)
    },
  })

  const handleCheckboxChange = (systemId: string, isChecked: boolean) => {
    setSelectedSystemIds((prev) => {
      const newSet = new Set(prev)
      if (isChecked) {
        newSet.add(systemId)
      } else {
        newSet.delete(systemId)
      }
      return newSet
    })
  }

  const handleSaveChanges = () => {
    updateMutation.mutate({
      emulatorId: props.emulatorId,
      systemIds: Array.from(selectedSystemIds),
    } satisfies RouterInput['emulators']['updateSupportedSystems'])
  }

  if (!props.allSystems || props.allSystems.length === 0) {
    return (
      <p className="text-gray-600 dark:text-gray-400">
        No systems available in the database to assign.
      </p>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center mb-4">
        <Input
          aria-label="Search systems"
          placeholder="Search systems..."
          value={searchQuery}
          onChange={(ev) => setSearchQuery(ev.target.value)}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 h-full overflow-y-auto p-1 border dark:border-gray-700 rounded-md">
        {filteredSystems.map((system) => (
          <div
            key={system.id}
            className="flex items-center p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-600/70 transition-colors duration-150"
          >
            <Checkbox
              className="min-w-0 grow font-medium text-gray-800 dark:text-gray-100"
              label={
                <span className="truncate" title={system.name}>
                  {system.name}
                </span>
              }
              checked={selectedSystemIds.has(system.id)}
              onChange={(e) => handleCheckboxChange(system.id, e.target.checked)}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-end mt-8 pt-6 border-t dark:border-gray-700">
        <Button
          onClick={handleSaveChanges}
          isLoading={updateMutation.isPending}
          disabled={updateMutation.isPending}
          variant="primary"
          size="lg"
        >
          Save Changes
        </Button>
      </div>
    </div>
  )
}
export default ManageSupportedSystems

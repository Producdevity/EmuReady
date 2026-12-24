'use client'

import { useRef, useEffect, useState, type SubmitEvent } from 'react'
import { Input, Button } from '@/components/ui'
import { type api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterInput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { type Props as SystemModalProps } from './SystemModal'

type Props = Omit<SystemModalProps, 'isOpen'> & {
  createSystem: ReturnType<typeof api.systems.create.useMutation>
  updateSystem: ReturnType<typeof api.systems.update.useMutation>
}

export function SystemForm(props: Props) {
  const active = useRef(false)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const [name, setName] = useState(props.systemName)
  const [key, setKey] = useState(props.systemKey)
  const [error, setError] = useState('')

  const handleSubmit = async (ev: SubmitEvent) => {
    ev.preventDefault()
    if (props.createSystem.isPending || props.updateSystem.isPending) return
    setError('')
    try {
      if (props.editId) {
        await props.updateSystem.mutateAsync({
          id: props.editId,
          name,
          key: key || null,
        } satisfies RouterInput['systems']['update'])
      } else {
        await props.createSystem.mutateAsync({
          name,
          key: key || null,
        } satisfies RouterInput['systems']['create'])
      }
      toast.success(props.editId ? 'System updated!' : 'System created!')
      props.onSuccess()
      if (active.current) props.onClose()
    } catch (err) {
      if (active.current) setError(getErrorMessage(err, 'Failed to save system.'))
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="name" className="block mb-2 font-medium text-gray-700 dark:text-gray-300">
          System Name
        </label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="w-full"
          placeholder="Enter system name"
        />
      </div>

      <div>
        <label htmlFor="key" className="block mb-2 font-medium text-gray-700 dark:text-gray-300">
          System Key (optional)
        </label>
        <Input
          id="key"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          className="w-full font-mono"
          placeholder="e.g., nintendo_switch, sony_playstation_5"
        />
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          Used for API integrations (IGDB, TGDB, RAWG)
        </p>
      </div>

      {error && (
        <div className="text-red-500 text-sm bg-red-50 dark:bg-red-900/20 p-3 rounded">{error}</div>
      )}

      <div className="flex gap-3 justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
        <Button
          type="button"
          variant="secondary"
          onClick={props.onClose}
          disabled={props.createSystem.isPending || props.updateSystem.isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          isLoading={props.createSystem.isPending || props.updateSystem.isPending}
          disabled={props.createSystem.isPending || props.updateSystem.isPending}
        >
          {props.editId ? 'Save' : 'Create'}
        </Button>
      </div>
    </form>
  )
}

import { type SubmitEvent, useId, useRef, useState } from 'react'
import {
  Autocomplete,
  Button,
  Field,
  getFieldControlProps,
  Input,
  Modal,
  Select,
} from '@/components/ui'
import { PC_OS_OPTIONS } from '@/data/pc-os'
import { toCpuOption, useCpuOptions } from '@/features/hardware/cpu/client/hooks/useCpuOptions'
import { toGpuOption, useGpuOptions } from '@/features/hardware/gpu/client/hooks/useGpuOptions'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { PcOs } from '@orm'

interface Props {
  /** Null adds a preset. */
  preset: RouterOutput['pcListings']['presets']['get'][number] | null
  onClose: () => void
}

export function PcPresetDialog(props: Props) {
  const { preset, onClose } = props
  const id = useId()
  const utils = api.useUtils()
  const cpuOptions = useCpuOptions()
  const cpuButton = useRef<HTMLButtonElement>(null)
  const gpuOptions = useGpuOptions()

  const [name, setName] = useState(preset?.name ?? '')
  const [cpuId, setCpuId] = useState(preset?.cpuId ?? null)
  const [gpuId, setGpuId] = useState(preset?.gpuId ?? null)
  const [memory, setMemory] = useState(preset?.memorySize.toString() ?? '')
  const [os, setOs] = useState<PcOs>(preset?.os ?? PcOs.WINDOWS)
  const [osVersion, setOsVersion] = useState(preset?.osVersion ?? '')
  const [isCpuMissing, setIsCpuMissing] = useState(false)

  async function finish() {
    await utils.pcListings.presets.get.invalidate()
    onClose()
  }
  const create = api.pcListings.presets.create.useMutation({ onSuccess: finish })
  const update = api.pcListings.presets.update.useMutation({ onSuccess: finish })
  const isSaving = create.isPending || update.isPending
  const error = create.error ?? update.error

  const fields = {
    name: { id: `${id}-name`, hint: 'Up to 50 characters' },
    cpu: { id: `${id}-cpu`, error: isCpuMissing ? 'Choose a processor' : undefined },
    gpu: { id: `${id}-gpu`, hint: 'Leave empty for integrated graphics' },
  }

  function save(event: SubmitEvent) {
    event.preventDefault()
    if (!cpuId) {
      setIsCpuMissing(true)
      cpuButton.current?.focus()
      return
    }
    const values = { name, cpuId, gpuId, memorySize: Number(memory), os, osVersion }
    if (preset) update.mutate({ id: preset.id, ...values })
    else create.mutate(values)
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={preset ? 'Edit PC preset' : 'Add PC preset'}
      size="3xl"
      isBusy={isSaving}
      closeOnBackdropClick={false}
    >
      <form onSubmit={save}>
        <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
          <Field {...fields.name} label="Name">
            <Input
              {...getFieldControlProps(fields.name)}
              required
              maxLength={50}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field {...fields.cpu} label="Processor">
            <Autocomplete
              {...getFieldControlProps({ ...fields.cpu, isRequired: true })}
              ref={cpuButton}
              aria-label="Processor"
              value={cpuId}
              onChange={(value) => {
                setCpuId(value)
                setIsCpuMissing(false)
              }}
              options={cpuOptions}
              selectedOption={preset?.cpu && toCpuOption(preset.cpu)}
              placeholder="Choose a processor"
              searchPlaceholder="Search processors"
            />
          </Field>
          <Field {...fields.gpu} label="Graphics card">
            <Autocomplete
              {...getFieldControlProps(fields.gpu)}
              aria-label="Graphics card"
              value={gpuId}
              onChange={setGpuId}
              options={gpuOptions}
              selectedOption={preset?.gpu && toGpuOption(preset.gpu)}
              placeholder="Integrated graphics"
              searchPlaceholder="Search graphics cards"
            />
          </Field>
          <Field id={`${id}-memory`} label="Memory in GB">
            <Input
              id={`${id}-memory`}
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={256}
              value={memory}
              onChange={(event) => setMemory(event.target.value)}
            />
          </Field>
          <Select label="Operating system" options={PC_OS_OPTIONS} value={os} onChange={setOs} />
          <Field id={`${id}-version`} label="Version">
            <Input
              id={`${id}-version`}
              required
              placeholder="11 25H2"
              value={osVersion}
              onChange={(event) => setOsVersion(event.target.value)}
            />
          </Field>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-danger">
            {getErrorMessage(error, 'The preset could not be saved')}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3 max-sm:*:flex-1">
          <Button variant="secondary" disabled={isSaving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSaving}>
            Save preset
          </Button>
        </div>
      </form>
    </Modal>
  )
}

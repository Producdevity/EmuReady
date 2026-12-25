import { type SubmitEvent, useId, useState } from 'react'
import { Autocomplete, Button, Input, Modal, Select } from '@/components/ui'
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

  function save(event: SubmitEvent) {
    event.preventDefault()
    if (!cpuId) return setIsCpuMissing(true)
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
          <div>
            <label htmlFor={`${id}-name`} className="mb-2 block font-medium">
              Name
            </label>
            <Input
              id={`${id}-name`}
              required
              maxLength={50}
              aria-describedby={`${id}-name-hint`}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <p id={`${id}-name-hint`} className="mt-2 px-1 text-sm text-soft">
              Up to 50 characters
            </p>
          </div>
          <div>
            <Autocomplete
              label="Processor"
              aria-required
              aria-invalid={isCpuMissing}
              aria-describedby={isCpuMissing ? `${id}-cpu-error` : undefined}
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
            {isCpuMissing && (
              <p id={`${id}-cpu-error`} role="alert" className="mt-2 px-1 text-sm text-danger">
                Choose a processor
              </p>
            )}
          </div>
          <div>
            <Autocomplete
              label="Graphics card"
              aria-describedby={`${id}-gpu-hint`}
              value={gpuId}
              onChange={setGpuId}
              options={gpuOptions}
              selectedOption={preset?.gpu && toGpuOption(preset.gpu)}
              placeholder="Integrated graphics"
              searchPlaceholder="Search graphics cards"
            />
            <p id={`${id}-gpu-hint`} className="mt-2 px-1 text-sm text-soft">
              Leave empty for integrated graphics
            </p>
          </div>
          <div>
            <label htmlFor={`${id}-memory`} className="mb-2 block font-medium">
              Memory in GB
            </label>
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
          </div>
          <Select label="Operating system" options={PC_OS_OPTIONS} value={os} onChange={setOs} />
          <div>
            <label htmlFor={`${id}-version`} className="mb-2 block font-medium">
              Version
            </label>
            <Input
              id={`${id}-version`}
              required
              placeholder="11 25H2"
              value={osVersion}
              onChange={(event) => setOsVersion(event.target.value)}
            />
          </div>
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

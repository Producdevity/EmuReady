'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import updateEmulatorSchema, {
  type UpdateEmulatorFormData,
} from '@/app/admin/emulators/[emulatorId]/form-schemas/updateEmulatorSchema'
import { Button, FormField, Input, LockableFieldset } from '@/components/ui'
import { api } from '@/lib/api'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import { type RouterOutput } from '@/types/trpc'
import { runWithToast } from '@/utils/runWithToast'
import { LogoPicker } from './LogoPicker'

const EDITED = { shouldDirty: true, shouldValidate: true } as const

const ADDRESSES = [
  { name: 'officialUrl', label: 'Website' },
  { name: 'repositoryUrl', label: 'Source code' },
  { name: 'androidGithubRepoUrl', label: 'Android releases on GitHub' },
] as const

interface Props {
  emulator: RouterOutput['emulators']['byId']
}

export function EmulatorEditForm(props: Props) {
  const { emulator } = props
  const utils = api.useUtils()
  const updateEmulator = api.emulators.update.useMutation()
  const { register, handleSubmit, formState, setValue, reset, control } =
    useForm<UpdateEmulatorFormData>({
      resolver: zodResolver(updateEmulatorSchema),
      defaultValues: {
        name: emulator.name,
        logo: emulator.logo ?? '',
        description: emulator.description ?? '',
        repositoryUrl: emulator.repositoryUrl ?? '',
        officialUrl: emulator.officialUrl ?? '',
        androidGithubRepoUrl: emulator.androidGithubRepoUrl ?? '',
      },
    })
  const { errors, isSubmitting } = formState
  const [name, logo, description] = useWatch({
    control,
    name: ['name', 'logo', 'description'] as const,
  })

  async function save(data: UpdateEmulatorFormData) {
    const succeeded = await runWithToast(async () => {
      await updateEmulator.mutateAsync({
        id: emulator.id,
        name: data.name,
        logo: data.logo || null,
        description: data.description || null,
        repositoryUrl: data.repositoryUrl || null,
        officialUrl: data.officialUrl || null,
        androidGithubRepoUrl: data.androidGithubRepoUrl || null,
      })
      return `${data.name} saved`
    }, 'Failed to save the emulator')
    if (!succeeded) return
    reset(data)
    await Promise.all([
      utils.emulators.byId.invalidate({ id: emulator.id }),
      utils.emulators.getForAdmin.invalidate(),
      utils.emulators.get.invalidate(),
    ])
  }

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(save)(event)}>
      <LockableFieldset isLocked={isSubmitting} className="min-w-0 space-y-5">
        <FormField label="Name" error={errors.name?.message} isRequired>
          {(field) => <Input {...field} {...register('name')} />}
        </FormField>
        <LogoPicker
          name={name}
          value={logo ?? ''}
          onChange={(value) => setValue('logo', value, EDITED)}
          error={errors.logo?.message}
        />
        <MarkdownEditor
          label="Description"
          value={description}
          onChange={(value) => setValue('description', value, EDITED)}
          placeholder="What the emulator is and where it runs"
          rows={6}
          maxLength={5000}
          error={errors.description?.message}
        />
        {ADDRESSES.map((address) => (
          <FormField key={address.name} label={address.label} error={errors[address.name]?.message}>
            {(field) => (
              <Input
                {...field}
                {...register(address.name)}
                inputMode="url"
                placeholder="https://"
              />
            )}
          </FormField>
        ))}
        <Button type="submit" isLoading={isSubmitting} disabled={!formState.isDirty}>
          Save details
        </Button>
      </LockableFieldset>
    </form>
  )
}

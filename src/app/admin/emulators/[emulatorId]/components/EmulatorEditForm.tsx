'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { motion } from 'framer-motion'
import { Check, Save, X, ExternalLink } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import updateEmulatorSchema, {
  type UpdateEmulatorFormData,
} from '@/app/admin/emulators/[emulatorId]/form-schemas/updateEmulatorSchema'
import { EmulatorIcon, GitHubIcon } from '@/components/icons'
import { Button, Input } from '@/components/ui'
import { api } from '@/lib/api'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'

type Emulator = NonNullable<RouterOutput['emulators']['byId']>

interface Props {
  emulator: Emulator
}

const logoOptions = [
  'aethersx2.webp',
  'aps3e.webp',
  'armsx2.webp',
  'armsx3.webp',
  'astris.webp',
  'ax360e.webp',
  'azahar.webp',
  'bachata-s4.webp',
  'banana-native.webp',
  'bannerhub.webp',
  'bizhawk.webp',
  'cemu.webp',
  'citra.webp',
  'citron.webp',
  'cxbx.webp',
  'dolphin.webp',
  'dolphin_mmjr.webp',
  'drastic.webp',
  'droiddeck.webp',
  'duckstation.webp',
  'eden.webp',
  'epsxe.webp',
  'exagear.webp',
  'fin.webp',
  'flycast.webp',
  'gamefusion.webp',
  'gamehub.webp',
  'gamenative.webp',
  'hakux.webp',
  'horizon.webp',
  'idtech4amm.webp',
  'joiplay.webp',
  'kenjinx.webp',
  'lemon.webp',
  'lemuroid.webp',
  'lichii.webp',
  'lime3ds.webp',
  'mame.webp',
  'manicemu.webp',
  'melonds.webp',
  'melondualds.webp',
  'melonx.webp',
  'micewine.webp',
  'mobox.webp',
  'nethersx2.webp',
  'nx.webp',
  'openmw-ds.webp',
  'pcsx2.webp',
  'peanuts-native.webp',
  'picpic.webp',
  'play.webp',
  'pluvia.webp',
  'ppsspp.webp',
  'psx2.webp',
  'redream.webp',
  'retroarch.webp',
  'rmg.webp',
  'rpcs3.webp',
  'rpcsx.webp',
  'ryujinx.webp',
  'shadps4.webp',
  'skyemu.webp',
  'skyline.webp',
  'sudachi.webp',
  'sumi.webp',
  'torzu.webp',
  'touchhle.webp',
  'utm.webp',
  'vita3k-plus.webp',
  'vita3k.webp',
  'watermelonds.webp',
  'winlator.webp',
  'winnative.webp',
  'wpr.webp',
  'x1-box.webp',
  'x360mobile.webp',
  'xbsx2.webp',
  'xemu.webp',
  'xendroid-plus.webp',
  'xendroid.webp',
  'xenia.webp',
  'yaba.webp',
  'yuzu.webp',
  'zomdroid.webp',
] as const

function EmulatorEditForm(props: Props) {
  const utils = api.useUtils()

  const updateEmulator = api.emulators.update.useMutation({
    onSuccess: async () => {
      toast.success('Emulator updated successfully')
      try {
        await utils.emulators.byId.invalidate({ id: props.emulator.id })
        await utils.emulators.get.invalidate()
      } catch (error) {
        console.error('Error invalidating emulator cache:', error)
      }
    },
    onError: (error) => {
      toast.error(`Failed to update emulator: ${getErrorMessage(error)}`)
      console.error('Error updating emulator:', error)
    },
  })

  const { register, handleSubmit, formState, setValue, reset, control } =
    useForm<UpdateEmulatorFormData>({
      resolver: zodResolver(updateEmulatorSchema),
      defaultValues: {
        name: props.emulator.name,
        logo: props.emulator.logo ?? '',
        description: props.emulator.description ?? '',
        repositoryUrl: props.emulator.repositoryUrl ?? '',
        officialUrl: props.emulator.officialUrl ?? '',
        androidGithubRepoUrl: props.emulator.androidGithubRepoUrl ?? '',
      },
    })

  const [watchedLogo, watchedName, watchedDescription] = useWatch({
    control,
    name: ['logo', 'name', 'description'] as const,
  })
  const selectedLogo = watchedLogo?.replace(/\.png$/, '.webp')

  const onSubmit = (data: UpdateEmulatorFormData) => {
    updateEmulator.mutate(
      {
        id: props.emulator.id,
        name: data.name,
        logo: data.logo || null,
        description: data.description || null,
        repositoryUrl: data.repositoryUrl || null,
        officialUrl: data.officialUrl || null,
        androidGithubRepoUrl: data.androidGithubRepoUrl || null,
      },
      { onSuccess: () => reset(data) },
    )
  }

  const handleLogoSelect = (logoFileName: string) => {
    setValue('logo', logoFileName, {
      shouldValidate: true,
      shouldDirty: true,
      shouldTouch: true,
    })
  }

  const handleLogoClear = () => {
    setValue('logo', '', {
      shouldValidate: true,
      shouldDirty: true,
      shouldTouch: true,
    })
  }

  return (
    <motion.form
      onSubmit={handleSubmit(onSubmit)}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <fieldset disabled={updateEmulator.isPending} className="min-w-0 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label
              htmlFor="name"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Emulator Name
            </label>
            <Input id="name" {...register('name')} placeholder="Enter emulator name" />
            {formState.errors.name && (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-sm text-red-600 dark:text-red-400"
              >
                {formState.errors.name.message}
              </motion.p>
            )}
          </div>

          <div className="space-y-2">
            <p className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Logo Preview
            </p>
            <div className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <EmulatorIcon
                logo={watchedLogo}
                name={watchedName}
                showLogo={!!watchedLogo}
                size="lg"
              />
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {watchedLogo ? (
                  <>
                    <p className="font-medium">Using: {watchedLogo}</p>
                    <button
                      type="button"
                      onClick={handleLogoClear}
                      className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 flex items-center gap-1 mt-1"
                    >
                      <X className="h-3 w-3" />
                      Clear logo
                    </button>
                  </>
                ) : (
                  <p>No logo selected</p>
                )}
              </div>
            </div>
          </div>
        </div>

        <fieldset className="min-w-0 space-y-2">
          <legend className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Available Logos
          </legend>
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-3 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg max-h-64 overflow-y-auto">
            {logoOptions.map((logoFileName) => (
              <motion.button
                key={logoFileName}
                type="button"
                aria-pressed={selectedLogo === logoFileName}
                onClick={() => handleLogoSelect(logoFileName)}
                className={`
                relative p-2 rounded-lg border-2 transition-all duration-200 hover:scale-105
                ${
                  selectedLogo === logoFileName
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                }
              `}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                title={logoFileName.replace(/\.[^.]+$/, '')}
              >
                <EmulatorIcon
                  logo={logoFileName}
                  name={logoFileName.replace(/\.[^.]+$/, '')}
                  className="w-full"
                  showLogo={true}
                  size="sm"
                />
                {selectedLogo === logoFileName && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1 -right-1 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center"
                  >
                    <Check className="h-3 w-3 text-white" />
                  </motion.div>
                )}
              </motion.button>
            ))}
          </div>
          {formState.errors.logo && (
            <motion.p
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-sm text-red-600 dark:text-red-400"
            >
              {formState.errors.logo.message}
            </motion.p>
          )}
        </fieldset>

        <MarkdownEditor
          label="Description"
          value={watchedDescription}
          onChange={(value) =>
            setValue('description', value, {
              shouldValidate: true,
              shouldDirty: true,
              shouldTouch: true,
            })
          }
          placeholder="Enter a description for this emulator (supports Markdown)..."
          rows={6}
          maxLength={5000}
          error={formState.errors.description?.message}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label
              htmlFor="repositoryUrl"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Repository URL
            </label>
            <Input
              id="repositoryUrl"
              {...register('repositoryUrl')}
              placeholder="https://github.com/..."
              leftIcon={<GitHubIcon className="w-4 h-4" />}
            />
            {formState.errors.repositoryUrl && (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-sm text-red-600 dark:text-red-400"
              >
                {formState.errors.repositoryUrl.message}
              </motion.p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="officialUrl"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Official URL
            </label>
            <Input
              id="officialUrl"
              {...register('officialUrl')}
              placeholder="https://emulator-official-site.com"
              leftIcon={<ExternalLink className="w-4 h-4" />}
            />
            {formState.errors.officialUrl && (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-sm text-red-600 dark:text-red-400"
              >
                {formState.errors.officialUrl.message}
              </motion.p>
            )}
          </div>

          <div className="space-y-2 md:col-span-2">
            <label
              htmlFor="androidGithubRepoUrl"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Android GitHub Repo URL
            </label>
            <Input
              id="androidGithubRepoUrl"
              {...register('androidGithubRepoUrl')}
              placeholder="https://github.com/owner/repo"
              leftIcon={<GitHubIcon className="w-4 h-4" />}
            />
            {formState.errors.androidGithubRepoUrl && (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-sm text-red-600 dark:text-red-400"
              >
                {formState.errors.androidGithubRepoUrl.message}
              </motion.p>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
          <Button
            type="submit"
            icon={Save}
            isLoading={updateEmulator.isPending}
            disabled={!formState.isDirty}
          >
            Save Changes
          </Button>
        </div>
      </fieldset>
    </motion.form>
  )
}

export default EmulatorEditForm

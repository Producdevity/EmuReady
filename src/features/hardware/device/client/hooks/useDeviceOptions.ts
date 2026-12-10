import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { getSocLabel } from '@/utils/soc-label'

type DeviceSummary = RouterOutput['devices']['options']['devices'][number]

/** The device fields that a picker or a selected-device card needs. */
export interface DeviceChoice extends Pick<DeviceSummary, 'id' | 'modelName'> {
  brand: Pick<DeviceSummary['brand'], 'id' | 'name'>
  soc: Pick<NonNullable<DeviceSummary['soc']>, 'id' | 'name' | 'manufacturer'> | null
}

export interface DeviceOption extends SelectOption {
  device: DeviceChoice
}

export function toDeviceOption(device: DeviceChoice): DeviceOption {
  return {
    id: device.id,
    name: `${device.brand.name} ${device.modelName}`,
    badgeName: device.modelName,
    description: device.soc ? getSocLabel(device.soc) : undefined,
    device,
  }
}

export function useDeviceOptions(): RemoteOptions<DeviceOption> {
  const utils = api.useUtils()

  return {
    queryKey: getQueryKey(api.devices.options),
    loadPage: async (input) => {
      const page = await utils.client.devices.options.query(input)
      return { options: page.devices.map(toDeviceOption), hasMore: page.hasMore }
    },
  }
}

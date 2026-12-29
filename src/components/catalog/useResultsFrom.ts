import { useMyDevices } from '@/hooks/useMyDevices'
import { type UrlParams } from '@/hooks/useUrlParams'
import { setUrlParam } from '@/utils/url-params'

const PARAM = 'results'
const ALL_DEVICES = 'all'

export function useResultsFrom({ params, changeParams }: UrlParams) {
  const myDevices = useMyDevices()
  const ownDevice = myDevices.devices.at(0) ?? null

  return {
    myDevices,
    ownDevice,
    device: params.get(PARAM) === ALL_DEVICES ? null : ownDevice,
    isPending: myDevices.isPending,
    setIsAllDevices: (isAll: boolean) =>
      changeParams((next) => setUrlParam(next, PARAM, isAll ? ALL_DEVICES : null)),
  }
}

export type ResultsFrom = ReturnType<typeof useResultsFrom>

import { useMyDevices } from '@/hooks/useMyDevices'
import { type UrlParams } from '@/hooks/useUrlParams'
import { setUrlParam } from '@/utils/url-params'

const PARAM = 'results'
const ALL_DEVICES = 'all'

/** Whose reports a page counts: those of the first of My devices, or of all devices. */
export function useResultsFrom({ params, changeParams }: UrlParams) {
  const myDevices = useMyDevices()
  const ownDevice = myDevices.devices.at(0) ?? null

  return {
    myDevices,
    ownDevice,
    /** `null` counts the reports of all devices. */
    device: params.get(PARAM) === ALL_DEVICES ? null : ownDevice,
    isPending: myDevices.isPending,
    setIsAllDevices: (isAll: boolean) =>
      changeParams((next) => setUrlParam(next, PARAM, isAll ? ALL_DEVICES : null)),
  }
}

export type ResultsFrom = ReturnType<typeof useResultsFrom>

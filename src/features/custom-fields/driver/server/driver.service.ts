import { findDriverReleaseByFilename } from '@/features/custom-fields/driver/shared/driver-version'
import {
  type DriverRelease,
  type DriverVersionsPage,
  type SearchDriverVersionsInput,
} from '@/features/custom-fields/driver/shared/driver-version.schemas'
import { searchItems } from '@/utils/simpleSearch'
import { getDriverVersions } from './driver-catalog'

export async function searchDriverVersions(
  input: SearchDriverVersionsInput,
): Promise<DriverVersionsPage> {
  const catalog = await getDriverVersions()
  const matches = searchItems(
    catalog.releases,
    input.search,
    (release) => `${release.label} ${release.value}`,
  )
  const end = input.offset + input.limit

  return {
    ...catalog,
    releases: matches.slice(input.offset, end),
    hasMore: end < matches.length,
  }
}

export async function getDriverVersionByFilename(filename: string): Promise<DriverRelease | null> {
  const catalog = await getDriverVersions()
  return findDriverReleaseByFilename(catalog.releases, filename)
}

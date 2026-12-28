import {
  DriverReleaseSchema,
  DriverVersionsPageSchema,
  GetDriverVersionByFilenameSchema,
  SearchDriverVersionsSchema,
} from '@/features/custom-fields/driver/shared/driver-version.schemas'
import { createTRPCRouter, publicProcedure } from '@/server/api/trpc'
import { getDriverVersionByFilename, searchDriverVersions } from './driver.service'

export const driverVersionsRouter = createTRPCRouter({
  search: publicProcedure
    .input(SearchDriverVersionsSchema)
    .output(DriverVersionsPageSchema)
    .query(({ input }) => searchDriverVersions(input)),

  byFilename: publicProcedure
    .input(GetDriverVersionByFilenameSchema)
    .output(DriverReleaseSchema.nullable())
    .query(({ input }) => getDriverVersionByFilename(input.filename)),
})

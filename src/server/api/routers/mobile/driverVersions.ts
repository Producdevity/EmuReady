import { searchDriverVersions } from '@/features/custom-fields/driver/server/driver.service'
import {
  DriverVersionsPageSchema,
  SearchDriverVersionsSchema,
} from '@/features/custom-fields/driver/shared/driver-version.schemas'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'

export const mobileDriverVersionsRouter = createMobileTRPCRouter({
  /**
   * Search graphics drivers by name or file, one page at a time
   */
  search: mobilePublicProcedure
    .input(SearchDriverVersionsSchema)
    .output(DriverVersionsPageSchema)
    .query(({ input }) => searchDriverVersions(input)),
})

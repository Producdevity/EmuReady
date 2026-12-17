import { type z } from 'zod'
import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { type UpdateListingUserSchema } from '@/schemas/listing'
import { type UpdatePcListingUserSchema } from '@/schemas/pcListing'
import { PrismaWriteRepository } from '@/server/persistence/prisma.repository'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { toCustomFieldValueRows } from '@/server/utils/prisma-json'
import { validateCustomFields } from '@/server/utils/validate-custom-fields'
import { Prisma } from '@orm/client'
import {
  HANDHELD_EDIT_FORM_SELECT,
  HANDHELD_EDIT_SELECT,
  PC_EDIT_FORM_SELECT,
  PC_EDIT_SELECT,
} from './persistence/report-edit.prisma'

type EditInput<Input extends { id: string }> = Pick<Input, 'id'> & Partial<Input>

export type HandheldEditInput = EditInput<z.output<typeof UpdateListingUserSchema>>
export type PcEditInput = EditInput<z.output<typeof UpdatePcListingUserSchema>>
type CustomFieldValues = HandheldEditInput['customFieldValues'] | PcEditInput['customFieldValues']

export class ReportEditRepository extends PrismaWriteRepository<ListingType> {
  transaction<T>(operation: (repository: ReportEditRepository) => Promise<T>): Promise<T> {
    return this.inTransaction((tx) => operation(new ReportEditRepository(tx)))
  }

  findHandheld(id: string) {
    return this.prisma.listing.findUnique({ where: { id }, select: HANDHELD_EDIT_SELECT })
  }

  findPc(id: string) {
    return this.prisma.pcListing.findUnique({ where: { id }, select: PC_EDIT_SELECT })
  }

  findHandheldEditForm(id: string) {
    return this.prisma.listing.findUnique({ where: { id }, select: HANDHELD_EDIT_FORM_SELECT })
  }

  findPcEditForm(id: string) {
    return this.prisma.pcListing.findUnique({ where: { id }, select: PC_EDIT_FORM_SELECT })
  }

  // Locked, so a moderator's decision can't land between the access check and the save.
  async findHandheldForUpdate(id: string) {
    await this.prisma.$queryRaw(
      Prisma.sql`SELECT "id" FROM "Listing" WHERE "id" = ${id} FOR UPDATE`,
    )
    return this.findHandheld(id)
  }

  async findPcForUpdate(id: string) {
    await this.prisma.$queryRaw(
      Prisma.sql`SELECT "id" FROM "pc_listings" WHERE "id" = ${id} FOR UPDATE`,
    )
    return this.findPc(id)
  }

  async performanceExists(id: number): Promise<boolean> {
    const scale = await this.prisma.performanceScale.findUnique({
      where: { id },
      select: { id: true },
    })
    return scale !== null
  }

  validateCustomFields(emulatorId: string, values: CustomFieldValues): Promise<void> {
    return this.inTransaction((tx) => validateCustomFields(tx, emulatorId, values))
  }

  updateHandheld(input: HandheldEditInput): Promise<{ id: string }> {
    return this.executeWrite(
      () =>
        this.prisma.listing.update({
          where: { id: input.id },
          data: {
            performanceId: input.performanceId,
            notes: input.notes,
            customFieldValues: replaceCustomFieldValues(input.customFieldValues),
          },
          select: { id: true },
        }),
      'handheld',
    )
  }

  updatePc(input: PcEditInput): Promise<{ id: string }> {
    return this.executeWrite(
      () =>
        this.prisma.pcListing.update({
          where: { id: input.id },
          data: {
            performanceId: input.performanceId,
            memorySize: input.memorySize,
            os: input.os,
            osVersion: input.osVersion,
            notes: input.notes,
            customFieldValues: replaceCustomFieldValues(input.customFieldValues),
          },
          select: { id: true },
        }),
      'pc',
    )
  }

  protected translateWriteError(error: unknown, reportType: ListingType): never {
    if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND)) {
      return reportType === 'handheld'
        ? ResourceError.listing.notFound()
        : ResourceError.pcListing.notFound()
    }
    throw error
  }
}

function replaceCustomFieldValues(values: CustomFieldValues) {
  if (!values) return undefined
  return { deleteMany: {}, create: toCustomFieldValueRows(values) }
}

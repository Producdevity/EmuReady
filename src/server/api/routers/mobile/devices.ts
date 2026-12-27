import { recognizeDevice } from '@/features/hardware/device/recognition/server/device-recognition.service'
import {
  RecognizeDeviceSchema,
  RecognizedDevicesSchema,
} from '@/features/hardware/device/recognition/shared/device-recognition.schemas'
import { ResourceError } from '@/lib/errors'
import {
  GetDeviceByIdSchema,
  MobileDeviceOutputSchema,
  MobileDevicesOutputSchema,
} from '@/schemas/device'
import { DeviceBrandRefsOutputSchema } from '@/schemas/deviceBrand'
import { GetDevicesSchema } from '@/schemas/mobile'
import { SoCOptionListOutputSchema } from '@/schemas/soc'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'
import { DeviceBrandsRepository } from '@/server/repositories/device-brands.repository'
import { DevicesRepository } from '@/server/repositories/devices.repository'
import { SoCsRepository } from '@/server/repositories/socs.repository'

export const mobileDevicesRouter = createMobileTRPCRouter({
  /**
   * Get devices with optional search, brand filtering, and pagination
   */
  get: mobilePublicProcedure
    .input(GetDevicesSchema)
    .output(MobileDevicesOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new DevicesRepository(ctx.prisma)
      return repository.listMobile(input, ctx.session?.user?.showNsfw)
    }),

  /**
   * Get all device brands sorted alphabetically
   */
  brands: mobilePublicProcedure.output(DeviceBrandRefsOutputSchema).query(async ({ ctx }) => {
    const repository = new DeviceBrandsRepository(ctx.prisma)
    return repository.listForMobile()
  }),

  /**
   * Get SOCs (System on Chips)
   */
  socs: mobilePublicProcedure.output(SoCOptionListOutputSchema).query(async ({ ctx }) => {
    const repository = new SoCsRepository(ctx.prisma)
    return repository.listForMobile()
  }),

  /**
   * Find the device that reports a manufacturer and model, such as "samsung" and "SM-S938B"
   */
  recognize: mobilePublicProcedure
    .input(RecognizeDeviceSchema)
    .output(RecognizedDevicesSchema)
    .query(({ ctx, input }) =>
      recognizeDevice(new DevicesRepository(ctx.prisma), input, ctx.session?.user?.showNsfw),
    ),

  /**
   * Get device by ID
   */
  byId: mobilePublicProcedure
    .input(GetDeviceByIdSchema)
    .output(MobileDeviceOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new DevicesRepository(ctx.prisma)
      const device = await repository.byIdMobile(input.id, ctx.session?.user?.showNsfw)
      return device ?? ResourceError.device.notFound()
    }),
})

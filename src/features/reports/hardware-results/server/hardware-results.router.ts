import {
  DeviceGroupsSchema,
  DeviceListSchema,
  DeviceResultsSchema,
  EmulatorListSchema,
  EmulatorResultsSchema,
  GetDeviceGroupsSchema,
  GetDeviceListSchema,
  GetDeviceResultsSchema,
  GetEmulatorListSchema,
  GetEmulatorResultsSchema,
} from '@/features/reports/hardware-results/shared/hardware-results.schemas'
import { createTRPCRouter, publicProcedure } from '@/server/api/trpc'
import { createHardwareResults } from './hardware-results.service'

export const hardwareResultsRouter = createTRPCRouter({
  emulators: publicProcedure
    .input(GetEmulatorListSchema)
    .output(EmulatorListSchema)
    .query(({ ctx, input }) =>
      createHardwareResults(ctx.prisma).emulatorList.list(
        input.deviceId,
        ctx.session?.user?.showNsfw === true,
      ),
    ),

  emulator: publicProcedure
    .input(GetEmulatorResultsSchema)
    .output(EmulatorResultsSchema)
    .query(({ ctx, input }) =>
      createHardwareResults(ctx.prisma).emulatorResults.read(
        input,
        ctx.session?.user?.showNsfw === true,
      ),
    ),

  deviceGroups: publicProcedure
    .input(GetDeviceGroupsSchema)
    .output(DeviceGroupsSchema)
    .query(({ ctx, input }) =>
      createHardwareResults(ctx.prisma).deviceCatalog.groups(
        input.by,
        ctx.session?.user?.showNsfw === true,
      ),
    ),

  devices: publicProcedure
    .input(GetDeviceListSchema)
    .output(DeviceListSchema)
    .query(({ ctx, input }) =>
      createHardwareResults(ctx.prisma).deviceCatalog.list(
        input,
        ctx.session?.user?.showNsfw === true,
      ),
    ),

  device: publicProcedure
    .input(GetDeviceResultsSchema)
    .output(DeviceResultsSchema)
    .query(({ ctx, input }) =>
      createHardwareResults(ctx.prisma).deviceResults.read(
        input.device,
        ctx.session?.user?.showNsfw === true,
      ),
    ),
})

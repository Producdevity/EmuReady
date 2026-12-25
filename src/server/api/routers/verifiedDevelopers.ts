import {
  GetVerifiedDevelopersSchema,
  IsVerifiedDeveloperSchema,
  RemoveVerifiedDeveloperSchema,
  UpdateVerifiedDeveloperSchema,
  VerifiedDeveloperTotalsSchema,
  VerifyDeveloperSchema,
} from '@/schemas/verifiedDeveloper'
import {
  createTRPCRouter,
  manageEmulatorVerifiedDevelopersProcedure,
  protectedProcedure,
} from '@/server/api/trpc'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { createVerifiedDeveloperService } from '@/server/services/verified-developer.service'

export const verifiedDevelopersRouter = createTRPCRouter({
  getVerifiedDevelopers: manageEmulatorVerifiedDevelopersProcedure
    .input(GetVerifiedDevelopersSchema)
    .query(({ ctx, input }) => createVerifiedDeveloperService(ctx.prisma).list(input)),

  totals: manageEmulatorVerifiedDevelopersProcedure
    .output(VerifiedDeveloperTotalsSchema)
    .query(({ ctx }) => new VerifiedDeveloperRepository(ctx.prisma).totals()),

  verifyDeveloper: manageEmulatorVerifiedDevelopersProcedure
    .input(VerifyDeveloperSchema)
    .mutation(({ ctx, input }) =>
      createVerifiedDeveloperService(ctx.prisma).verify({
        ...input,
        verifierId: ctx.session.user.id,
      }),
    ),

  removeVerifiedDeveloper: manageEmulatorVerifiedDevelopersProcedure
    .input(RemoveVerifiedDeveloperSchema)
    .mutation(({ ctx, input }) => createVerifiedDeveloperService(ctx.prisma).remove(input.id)),

  isVerifiedDeveloper: protectedProcedure
    .input(IsVerifiedDeveloperSchema)
    .query(({ ctx, input }) =>
      new VerifiedDeveloperRepository(ctx.prisma).isVerified(input.userId, input.emulatorId),
    ),

  getMyVerifiedEmulators: protectedProcedure.query(({ ctx }) =>
    new VerifiedDeveloperRepository(ctx.prisma).emulators(ctx.session.user.id),
  ),

  updateVerifiedDeveloper: manageEmulatorVerifiedDevelopersProcedure
    .input(UpdateVerifiedDeveloperSchema)
    .mutation(({ ctx, input }) => createVerifiedDeveloperService(ctx.prisma).update(input)),
})

import { connection, type NextRequest, NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { getLimitHeaders } from '@/features/api-access/request-limits/server/limit-headers'
import { refuseRequest } from '@/features/api-access/request-limits/server/refuse-request'
import { RequestRefusedError } from '@/features/api-access/request-limits/server/request-refused-error'
import { validateAndConsumeApiKey } from '@/lib/api/validateApiKey'
import { DomainError, ERROR_CODES, ERROR_HTTP_STATUS } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { GetDeviceCompatibilitySchema } from '@/schemas/mobile'
import { recordApiCall } from '@/server/api/client-usage'
import { prisma } from '@/server/db'
import { getDeviceCompatibility } from '@/server/services/catalog.service'

export async function GET(request: NextRequest) {
  await connection()
  recordApiCall(request.headers, '/api/catalog/compatibility')

  try {
    const limit = await validateAndConsumeApiKey(request)

    const searchParams = request.nextUrl.searchParams

    const deviceId = searchParams.get('deviceId') ?? undefined
    const deviceModelName = searchParams.get('deviceModelName') ?? undefined
    const deviceBrandName = searchParams.get('deviceBrandName') ?? undefined
    const systemIdsParam = searchParams.get('systemIds')
    const includeEmulatorBreakdownParam = searchParams.get('includeEmulatorBreakdown')
    const minListingCountParam = searchParams.get('minListingCount')

    const systemIds = systemIdsParam ? systemIdsParam.split(',').filter(Boolean) : undefined
    const includeEmulatorBreakdown =
      includeEmulatorBreakdownParam !== null ? includeEmulatorBreakdownParam === 'true' : undefined
    const minListingCount = minListingCountParam ? parseInt(minListingCountParam, 10) : undefined

    const input = GetDeviceCompatibilitySchema.parse({
      deviceId,
      deviceModelName,
      deviceBrandName,
      systemIds,
      includeEmulatorBreakdown,
      minListingCount,
    })

    // An API key identifies a client, never a user, so results are always public.
    const result = await getDeviceCompatibility(input, { prisma })

    return NextResponse.json(result, {
      status: 200,
      headers: {
        // Every request consumes API-key quota, so intermediary caches must not answer it.
        'Cache-Control': 'private, no-store',
        ...(limit && getLimitHeaders(limit)),
      },
    })
  } catch (error) {
    if (error instanceof RequestRefusedError) {
      return refuseRequest(request, error, {
        body: { error: { code: ERROR_CODES.TOO_MANY_REQUESTS, message: error.message } },
      })
    }

    if (error instanceof DomainError) {
      return NextResponse.json(
        {
          error: {
            code: error.kind,
            message: error.message,
          },
        },
        { status: ERROR_HTTP_STATUS[error.kind] },
      )
    }

    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: ERROR_CODES.BAD_REQUEST,
            message: 'Invalid query parameters',
            details: error.issues,
          },
        },
        { status: 400 },
      )
    }

    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json(
        {
          error: {
            code: ERROR_CODES.NOT_FOUND,
            message: error.message,
          },
        },
        { status: 404 },
      )
    }

    logger.error('Catalog compatibility API error:', error)
    return NextResponse.json(
      {
        error: {
          code: ERROR_CODES.INTERNAL_SERVER_ERROR,
          message: 'An unexpected error occurred',
        },
      },
      { status: 500 },
    )
  }
}

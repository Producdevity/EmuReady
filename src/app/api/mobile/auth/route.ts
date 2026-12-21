import { auth } from '@clerk/nextjs/server'
import { connection, type NextRequest, NextResponse } from 'next/server'
import { getCORSHeaders } from '@/lib/cors'
import { recordApiCall } from '@/server/api/client-usage'
import { prisma } from '@/server/db'

export async function GET(request: NextRequest) {
  await connection()
  recordApiCall(request.headers, '/api/mobile/auth')

  try {
    const { userId } = await auth()

    if (!userId) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401, headers: getCORSHeaders(request) },
      )
    }

    const user = await prisma.user.findUnique({
      where: { clerkId: userId },
      select: { id: true, name: true, role: true, bio: true, createdAt: true },
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found in database' },
        { status: 404, headers: getCORSHeaders(request) },
      )
    }

    return NextResponse.json({ user }, { headers: getCORSHeaders(request) })
  } catch (error) {
    console.error('Mobile auth error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: getCORSHeaders(request) },
    )
  }
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: getCORSHeaders(request),
  })
}

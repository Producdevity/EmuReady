import { connection, NextResponse } from 'next/server'

/**
 * @openapi
 * /api/health/live:
 *   get:
 *     tags:
 *       - Health
 *     summary: Liveness probe
 *     description: Lightweight process liveness check with no dependency I/O
 *     responses:
 *       200:
 *         description: Process is alive
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   enum: [alive]
 */
export async function GET() {
  await connection()

  return NextResponse.json(
    {
      status: 'alive',
    },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' },
    },
  )
}

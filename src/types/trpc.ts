import { type AppRouter } from '@/server/api/root'
import type { inferRouterOutputs, inferRouterInputs } from '@trpc/server'

export type { AppRouter }

export type RouterOutput = inferRouterOutputs<AppRouter>

export type RouterInput = inferRouterInputs<AppRouter>

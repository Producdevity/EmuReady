import { createTRPCReact } from '@trpc/react-query'
import { type AppRouter } from '@/types/trpc'

export const api = createTRPCReact<AppRouter>()

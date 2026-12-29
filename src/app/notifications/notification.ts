import { type RouterOutput } from '@/types/trpc'

export type NotificationItem = RouterOutput['notifications']['get']['notifications'][number]

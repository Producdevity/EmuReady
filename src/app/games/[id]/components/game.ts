import { type RouterOutput } from '@/types/trpc'

export type Game = RouterOutput['games']['byId']

export type Viewer = NonNullable<RouterOutput['users']['me']>

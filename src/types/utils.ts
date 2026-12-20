export type Nullable<T> = T | null

export type Maybe<T> = T | null | undefined

type Without<T, U> = { [P in Exclude<keyof T, keyof U>]?: never }

export type XOR<T, U> = (T & Without<U, T>) | (U & Without<T, U>)

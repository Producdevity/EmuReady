export type Nullable<T> = T | null

export type Maybe<T> = T | null | undefined

/**
 * Utility type to create a type that has all properties of T except those in U
 */
export type Without<T, U> = { [P in Exclude<keyof T, keyof U>]?: never }

/**
 * XOR type that allows either T or U, but not both
 * Useful for cases where you want to enforce that only one of the two types can be used
 */
export type XOR<T, U> = (T & Without<U, T>) | (U & Without<T, U>)

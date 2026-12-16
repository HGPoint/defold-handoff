declare const typeBrand: unique symbol;

type Brand<TValue, TName extends string> = TValue & { readonly [typeBrand]: TName }

type WithNull<T> = T | null

type WithOptional<TData, TKey extends keyof TData> = Omit<TData, TKey> & Partial<Pick<TData, TKey>>

type NullableProperties<TData> = { [TKey in keyof TData]: WithNull<TData[TKey]> }

type PropertyKeyRegistry<TData> = Record<keyof TData, true>

type TransformMatrix = [
  [number, number, number],
  [number, number, number],
]

type TransformDecomposition = {
  rotation: number,
  scale: Vector4,
}

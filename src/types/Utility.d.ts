/**
 * Generic utility types.
 * @packageDocumentation
 */

/**
 * Brand marker.
 */
declare const typeBrand: unique symbol;

/**
 * Nominal type built on another type.
 */
type Brand<TValue, TName extends string> = TValue & { readonly [typeBrand]: TName }

/**
 * Type or null.
 */
type WithNull<T> = T | null

/**
 * Type with the given keys optional.
 */
type WithOptional<TData, TKey extends keyof TData> = Omit<TData, TKey> & Partial<Pick<TData, TKey>>

/**
 * Type with every property nullable.
 */
type NullableProperties<TData> = { [TKey in keyof TData]: WithNull<TData[TKey]> }

/**
 * Set of a type's keys.
 */
type PropertyKeyRegistry<TData> = Record<keyof TData, true>

/**
 * 2D affine transform matrix.
 */
type TransformMatrix = [
  [number, number, number],
  [number, number, number],
]

/**
 * Rotation and scale of a transform.
 */
type TransformDecomposition = {
  rotation: number,
  scale: Vector4,
}

/**
 * A node with its transform relative to its parent.
 */
type LocalTransformNode = {
  name: string,
  parent?: string,
  local: TransformMatrix,
}

/**
 * A node transform split into position, rotation and scale.
 */
type NodeTransformDecomposition = {
  position: Vector4,
  rotation: number,
  scale: Vector4,
}

/**
 * Spaces (or values) on the four sides of a box.
 */
type BoxSides = {
  left: number,
  right: number,
  top: number,
  bottom: number,
}

/**
 * Side of a box.
 */
type BoxSide = keyof BoxSides;

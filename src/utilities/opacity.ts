/**
 * Layer opacity on export: a layer's own opacity, and that of layers that do not become nodes.
 * @packageDocumentation
 */

import { findMainFigmaComponent, isFigmaComponentInstance, isLayerSprite } from "utilities/figma";
import { readableNumber, vector4 } from "utilities/math";

/**
 * Gets a layer's own opacity.
 * @param layer - Layer.
 * @returns Opacity, or 1 for layers without one.
 */
export function resolveLayerOpacity(layer: BaseNode): number {
  return "opacity" in layer ? layer.opacity : 1;
}

/**
 * Multiplies a color's alpha by an opacity.
 * @param color - RGBA color.
 * @param opacity - Opacity.
 * @returns Color; the same object if fully opaque.
 */
export function applyOpacity(color: Vector4, opacity: number): Vector4 {
  if (opacity === 1) {
    return color;
  }
  const alpha = readableNumber(color.w * opacity);
  return vector4(color.x, color.y, color.z, alpha);
}

/**
 * Calculates the opacity a sprite instance adds to its image, which already includes the component's opacity.
 * @param instanceOpacity - Opacity of the sprite instance.
 * @param componentOpacity - Opacity of the sprite component.
 * @returns Opacity from 0 to 1.
 */
export function calculateSpriteOpacity(instanceOpacity: number, componentOpacity: number): number {
  return componentOpacity > 0 ? Math.min(instanceOpacity / componentOpacity, 1) : instanceOpacity;
}

/**
 * Multiplies the opacity of the groups and slots between a layer and its container.
 * @param layer - Layer inside the container.
 * @param container - Box layer the layer is exported from.
 * @returns Combined opacity, without the layer's and the container's own.
 */
export function resolvePassThroughOpacity(layer: SceneNode, container: SceneNode): number {
  let opacity = 1;
  let ancestor: WithNull<BaseNode> = layer.parent;
  while (ancestor && ancestor.id !== container.id) {
    opacity *= resolveLayerOpacity(ancestor);
    ancestor = ancestor.parent;
  }
  return opacity;
}

/**
 * Resolves the opacity a box layer's node gets, leaving out what its sprite image already has.
 * @param layer - Box layer.
 * @returns Opacity.
 */
export async function resolveBoxLayerOpacity(layer: BoxLayer): Promise<number> {
  const opacity = resolveLayerOpacity(layer);
  if (isFigmaComponentInstance(layer) && await isLayerSprite(layer)) {
    const component = await findMainFigmaComponent(layer);
    return component ? calculateSpriteOpacity(opacity, resolveLayerOpacity(component)) : opacity;
  }
  return opacity;
}

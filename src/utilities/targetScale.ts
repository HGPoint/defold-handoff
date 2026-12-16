/**
 * Pure helpers for exporting at a target scale (target over design ratio).
 * @packageDocumentation
 */

import { isGameObjectLabelType, isGameObjectSpriteType } from "utilities/gameCollection";
import { isGUITemplateType, isGUITextType } from "utilities/gui";
import { readableNumber, vector4 } from "utilities/math";

/**
 * Ratio that leaves values unchanged.
 */
const IDENTITY_RATIO = 1;

/**
 * Resolves the ratio of the target scale to the design scale.
 * @param designScale - Scale the design is drawn at (for example 1 for @1x).
 * @param targetScale - Scale the game runs at.
 * @returns Ratio, or 1 when either scale is not a positive number.
 */
export function resolveTargetScaleRatio(designScale: number, targetScale: number): number {
  const isValid = designScale > 0 && targetScale > 0 && Number.isFinite(designScale) && Number.isFinite(targetScale);
  return isValid ? targetScale / designScale : IDENTITY_RATIO;
}

/**
 * Converts the screen size (in target units) to design units.
 * @param screenSize - Screen size in target units.
 * @param ratio - Target / design ratio.
 * @returns Screen size in design units.
 */
export function resolveDesignScreenSize(screenSize: Vector4, ratio: number): Vector4 {
  return vector4(screenSize.x / ratio, screenSize.y / ratio, screenSize.z, screenSize.w);
}

/**
 * Multiplies the x and y of a vector by the ratio, keeping z (depth) and w.
 * @param vector - Vector to scale.
 * @param ratio - Ratio.
 * @returns Scaled vector.
 */
export function scalePlanarVector(vector: Vector4, ratio: number): Vector4 {
  const x = readableNumber(vector.x * ratio);
  const y = readableNumber(vector.y * ratio);
  return vector4(x, y, vector.z, vector.w);
}

/**
 * Multiplies every border of a slice 9 vector (left, top, right, bottom) by the ratio.
 * @param slice9 - Slice 9 borders.
 * @param ratio - Ratio.
 * @returns Scaled slice 9 borders.
 */
export function scaleSlice9(slice9: Vector4, ratio: number): Vector4 {
  const left = readableNumber(slice9.x * ratio);
  const top = readableNumber(slice9.y * ratio);
  const right = readableNumber(slice9.z * ratio);
  const bottom = readableNumber(slice9.w * ratio);
  return vector4(left, top, right, bottom);
}

/**
 * Gets the scale atlas images are exported at.
 * @param ratio - Target / design ratio.
 * @param skipTargetScale - Whether the export stays in design units.
 * @returns Image export scale.
 */
export function resolveAtlasImageExportScale(ratio: number, skipTargetScale: boolean): number {
  return skipTargetScale ? IDENTITY_RATIO : ratio;
}

/**
 * Scales the GUI node to the target scale.
 * @param node - GUI node.
 * @param ratio - Target / design ratio.
 * @returns Scaled GUI node.
 */
export function scaleGUINode(node: GUINodeData, ratio: number): GUINodeData {
  const position = scalePlanarVector(node.position, ratio);
  let scaledNode: GUINodeData = { ...node, position };
  if (isGUITextType(node.type)) {
    const scale = scalePlanarVector(node.scale, ratio);
    scaledNode = { ...scaledNode, scale };
  } else if (!isGUITemplateType(node.type)) {
    const size = scalePlanarVector(node.size, ratio);
    const slice9 = scaleSlice9(node.slice9, ratio);
    scaledNode = { ...scaledNode, size, slice9 };
  }
  return scaledNode;
}

/**
 * Scales the GUI nodes to the target scale.
 * @param nodes - (flat) GUI nodes.
 * @param ratio - Target / design ratio.
 * @returns Scaled GUI nodes; the same nodes when the ratio is 1.
 */
export function scaleGUINodes(nodes: GUINodeData[], ratio: number): GUINodeData[] {
  return ratio === IDENTITY_RATIO ? nodes : nodes.map(node => scaleGUINode(node, ratio));
}

/**
 * Scales a label's font scale.
 * @param gameObject - Label component.
 * @param ratio - Target / design ratio.
 * @returns Label component with a scaled scale.
 */
function scaleLabelScale(gameObject: GameObjectData, ratio: number): GameObjectData {
  let scaledGameObject = gameObject;
  if (gameObject.scale) {
    const scale = scalePlanarVector(gameObject.scale, ratio);
    scaledGameObject = { ...gameObject, scale };
  } else if (gameObject.scale3) {
    const scale3 = scalePlanarVector(gameObject.scale3, ratio);
    scaledGameObject = { ...gameObject, scale3 };
  }
  return scaledGameObject;
}

/**
 * Scales a sprite component's size and slice 9 borders.
 * @param gameObject - Sprite component.
 * @param ratio - Target / design ratio.
 * @returns Sprite component with a scaled size and slice 9.
 */
function scaleSpriteComponent(gameObject: GameObjectData, ratio: number): GameObjectData {
  let scaledGameObject = gameObject;
  if (gameObject.size) {
    const size = scalePlanarVector(gameObject.size, ratio);
    scaledGameObject = { ...scaledGameObject, size };
  }
  if (gameObject.slice9) {
    const slice9 = scaleSlice9(gameObject.slice9, ratio);
    scaledGameObject = { ...scaledGameObject, slice9 };
  }
  return scaledGameObject;
}

/**
 * Scales a game object's positions, label scales, sprite sizes and slice 9.
 * @param gameObject - Game object or component.
 * @param ratio - Target / design ratio.
 * @returns Scaled game object.
 */
export function scaleGameObject(gameObject: GameObjectData, ratio: number): GameObjectData {
  const position = scalePlanarVector(gameObject.position, ratio);
  let scaledGameObject: GameObjectData = { ...gameObject, position };
  if (gameObject.components) {
    const components = gameObject.components.map(component => scaleGameObject(component, ratio));
    scaledGameObject = { ...scaledGameObject, components };
  }
  if (isGameObjectLabelType(gameObject.type)) {
    scaledGameObject = scaleLabelScale(scaledGameObject, ratio);
  } else if (isGameObjectSpriteType(gameObject.type)) {
    scaledGameObject = scaleSpriteComponent(scaledGameObject, ratio);
  }
  return scaledGameObject;
}

/**
 * Scales the game objects to the target scale.
 * @param gameObjects - Game objects.
 * @param ratio - Target / design ratio.
 * @returns Scaled game objects; the same objects when the ratio is 1.
 */
export function scaleGameObjects(gameObjects: GameObjectData[], ratio: number): GameObjectData[] {
  return ratio === IDENTITY_RATIO ? gameObjects : gameObjects.map(gameObject => scaleGameObject(gameObject, ratio));
}

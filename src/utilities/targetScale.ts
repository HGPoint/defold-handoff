/**
 * Pure helpers for exporting at a target scale: everything measured in Figma (design) units is multiplied by the target / design ratio.
 * Atlas images are exported at the same ratio, so slice 9 borders (texture pixels) are scaled too and size modes are kept.
 * Figma itself is never changed.
 * @packageDocumentation
 */

import { isGameObjectLabelType, isGameObjectSpriteType } from "utilities/gameCollection";
import { isGUITemplateType, isGUITextType } from "utilities/gui";
import { readableNumber, vector4 } from "utilities/math";

const IDENTITY_RATIO = 1;

/**
 * Resolves the ratio of the target scale to the design scale.
 * @param designScale - The scale the design is drawn at (for example 1 for @1x).
 * @param targetScale - The scale the game runs at.
 * @returns The ratio, or 1 when either scale is not a positive number.
 */
export function resolveTargetScaleRatio(designScale: number, targetScale: number): number {
  const isValid = designScale > 0 && targetScale > 0 && Number.isFinite(designScale) && Number.isFinite(targetScale);
  return isValid ? targetScale / designScale : IDENTITY_RATIO;
}

/**
 * Converts the screen size (in target units) to design units.
 * @param screenSize - The screen size in target units.
 * @param ratio - The target / design ratio.
 * @returns The screen size in design units.
 */
export function resolveDesignScreenSize(screenSize: Vector4, ratio: number): Vector4 {
  return vector4(screenSize.x / ratio, screenSize.y / ratio, screenSize.z, screenSize.w);
}

/**
 * Multiplies the x and y of a vector by the ratio, keeping z (depth) and w.
 * @param vector - The vector to scale.
 * @param ratio - The ratio.
 * @returns The scaled vector.
 */
export function scalePlanarVector(vector: Vector4, ratio: number): Vector4 {
  const x = readableNumber(vector.x * ratio);
  const y = readableNumber(vector.y * ratio);
  return vector4(x, y, vector.z, vector.w);
}

/**
 * Multiplies every border of a slice 9 vector (left, top, right, bottom) by the ratio.
 * @param slice9 - The slice 9 borders.
 * @param ratio - The ratio.
 * @returns The scaled slice 9 borders.
 */
export function scaleSlice9(slice9: Vector4, ratio: number): Vector4 {
  const left = readableNumber(slice9.x * ratio);
  const top = readableNumber(slice9.y * ratio);
  const right = readableNumber(slice9.z * ratio);
  const bottom = readableNumber(slice9.w * ratio);
  return vector4(left, top, right, bottom);
}

/**
 * Resolves the scale atlas images are exported at.
 * @param ratio - The target / design ratio.
 * @param skipTargetScale - Whether the export stays in design units (PSD and Spine exports).
 * @returns The image export scale.
 */
export function resolveAtlasImageExportScale(ratio: number, skipTargetScale: boolean): number {
  return skipTargetScale ? IDENTITY_RATIO : ratio;
}

/**
 * Scales the GUI node to the target scale.
 * Positions are scaled for every node; text grows through its scale (its size is in font units); templates only move;
 * other nodes get a scaled size and scaled slice 9 borders (their textures are exported at the same ratio, so size modes are kept).
 * @param node - The GUI node.
 * @param ratio - The target / design ratio.
 * @returns The scaled GUI node.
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
 * @param nodes - The (flat) GUI nodes.
 * @param ratio - The target / design ratio.
 * @returns The scaled GUI nodes; the same nodes when the ratio is 1.
 */
export function scaleGUINodes(nodes: GUINodeData[], ratio: number): GUINodeData[] {
  return ratio === IDENTITY_RATIO ? nodes : nodes.map(node => scaleGUINode(node, ratio));
}

/**
 * Scales the scale of a label component, which carries its font scale (whichever of scale or scale3 it uses).
 * @param gameObject - The label component.
 * @param ratio - The target / design ratio.
 * @returns The label component with a scaled scale.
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
 * Scales the size and slice 9 borders of a sprite component (its texture is exported at the same ratio, so the size mode is kept).
 * @param gameObject - The sprite component.
 * @param ratio - The target / design ratio.
 * @returns The sprite component with a scaled size and slice 9.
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
 * Scales the game object and its components to the target scale: positions (not depth), label scales, sprite sizes and slice 9.
 * @param gameObject - The game object or component.
 * @param ratio - The target / design ratio.
 * @returns The scaled game object.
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
 * @param gameObjects - The game objects.
 * @param ratio - The target / design ratio.
 * @returns The scaled game objects; the same objects when the ratio is 1.
 */
export function scaleGameObjects(gameObjects: GameObjectData[], ratio: number): GameObjectData[] {
  return ratio === IDENTITY_RATIO ? gameObjects : gameObjects.map(gameObject => scaleGameObject(gameObject, ratio));
}

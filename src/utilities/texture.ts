/**
 * Collects the textures used by exported layers.
 * @packageDocumentation
 */

import { TEXT_SPRITES_ATLAS_NAME } from "config/constants";
import { findMainFigmaComponent, getPluginData, hasChildren, isFigmaBox, isFigmaComponentInstance, isFigmaSceneNode, isFigmaSlice, isFigmaText, isLayerAtlas, isLayerContextSection, isLayerExportable, isVisible, resolveExportChildren, resolveFigmaNodeId } from "utilities/figma";
import { keepTextureAtlases } from "utilities/atlasExtractionPlan";
import { generateAtlasPath } from "utilities/path";
import { isTextExportedAsSprite } from "utilities/textSprite";
import { runVariantPipeline } from "utilities/variantPipeline";

/**
 * Pipeline that collects textures from a layer and its variants.
 */
const TEXTURE_VARIANT_PIPELINE: VariantPipeline<TextureVariantPipelineData, TextureResourceData> = {
  process: extractTextureData,
};

/**
 * Collects textures from a layer tree.
 * @param data - Layer, variant and atlas options.
 * @param textureData - Textures so far.
 * @returns Textures.
 */
export async function extractTextureData(data: TextureVariantPipelineData, textureData: TextureResourceData = {}): Promise<TextureResourceData> {
  const { layer, skipVariants, textAsSprites, textSpriteDataKey, atlasIds } = data;
  if (isLayerExportable(layer)) {
    textureData = await collectLayerTextureData(data, textureData);
    if (isFigmaBox(layer)) {
      if (hasChildren(layer)) {
        for (const child of resolveExportChildren(layer)) {
          const parameters = { layer: child, skipVariants, textAsSprites, textSpriteDataKey, atlasIds };
          const childData = await extractTextureData(parameters, textureData);
          textureData = { ...textureData, ...childData };
        }
      }
      if (!skipVariants && isFigmaComponentInstance(layer)) {
        const parameters = { layer, skipVariants: true, textAsSprites, textSpriteDataKey, atlasIds };
        const variantData = await runVariantPipeline(TEXTURE_VARIANT_PIPELINE, parameters, textureData);
        textureData = { ...textureData, ...variantData };
      }
    }
  }
  return textureData;
}

/**
 * Collects the texture of one layer, without its children or variants.
 * @param data - Layer and atlas options.
 * @param textureData - Textures so far.
 * @returns Textures.
 */
export async function collectLayerTextureData(data: TextureVariantPipelineData, textureData: TextureResourceData): Promise<TextureResourceData> {
  const { layer, textAsSprites, textSpriteDataKey, atlasIds } = data;
  let collectedData = textureData;
  if (isFigmaComponentInstance(layer)) {
    const allStaticData = await processStaticTextureData(layer, textAsSprites);
    const staticData = keepTextureAtlases(allStaticData, atlasIds);
    collectedData = { ...collectedData, ...staticData };
  } else if (isFigmaSlice(layer) && shouldProcessSlice(layer)) {
    const { name: atlasName } = layer.parent ? layer.parent : layer;
    collectedData = collectDynamicTextureData(layer, atlasName, collectedData);
  } else if (isFigmaText(layer) && shouldProcessText(layer, textAsSprites, textSpriteDataKey)) {
    collectedData = collectDynamicTextureData(layer, TEXT_SPRITES_ATLAS_NAME, collectedData);
  }
  return collectedData;
}

/**
 * Adds a slice or text sprite to its dynamic atlas.
 * @param layer - Slice or text.
 * @param atlasName - Dynamic atlas name.
 * @param textureData - Textures so far.
 * @returns Textures.
 */
function collectDynamicTextureData(layer: SliceNode | TextNode, atlasName: string, textureData: TextureResourceData): TextureResourceData {
  const layerId = resolveFigmaNodeId(layer);
  let collectedData = textureData;
  if (shouldAppendDynamicTextureData(textureData[atlasName], layerId)) {
    textureData[atlasName].sprites.ids.push(layerId);
  } else {
    const dynamicData = processDynamicTextureData(layer, atlasName);
    collectedData = { ...textureData, ...dynamicData };
  }
  return collectedData;
}

/**
 * Checks whether a slice is visible.
 * @param layer - Slice.
 * @returns Whether to process it.
 */
function shouldProcessSlice(layer: SliceNode) {
  return isVisible(layer);
}

/**
 * Checks whether a text layer is visible and exported as a sprite.
 * @param layer - Text layer.
 * @param textAsSprites - Whether all text becomes sprites.
 * @param textSpriteDataKey - Plugin data key holding the sprite setting.
 * @returns Whether to process it.
 */
function shouldProcessText(layer: TextNode, textAsSprites: boolean, textSpriteDataKey: "defoldGUINode" | "defoldGameObject") {
  const exportedAsSprite = isTextExportedAsSprite(layer, textSpriteDataKey, textAsSprites);
  return exportedAsSprite && isVisible(layer);
}

/**
 * Checks whether a dynamic atlas still lacks a sprite.
 * @param textureAtlasData - Atlas texture data.
 * @param id - Sprite id.
 * @returns Whether to add it.
 */
function shouldAppendDynamicTextureData(textureAtlasData: TextureAtlasData, id: FigmaNodeId): textureAtlasData is TextureDynamicAtlasData {
  return textureAtlasData && "sprites" in textureAtlasData && !textureAtlasData.sprites.ids.includes(id);
}

/**
 * Processes dynamic texture data for a Figma slice.
 * @param layer - Figma slice to process texture data for.
 * @param atlasName - Name of the atlas.
 * @returns Texture data.
 */
function processDynamicTextureData(layer: SliceNode | TextNode, atlasName: string): TextureResourceData {
  const path = generateAtlasPath(atlasName);
  const layerId = resolveFigmaNodeId(layer);
  return {
    [atlasName]: {
      path,
      sprites: {
        atlasName,
        ids: [layerId],
      }
    }
  };
}

/**
 * Collects the texture of an atlas sprite instance.
 * @param layer - Layer to process texture data for.
 * @param textAsSprites - Whether all text becomes sprites.
 * @returns Texture data.
 */
async function processStaticTextureData(layer: InstanceNode, textAsSprites: boolean = false): Promise<TextureResourceData> {
  const mainComponent = await findMainFigmaComponent(layer);
  if (mainComponent) {
    const { parent } = mainComponent;
    if (parent && isLayerAtlas(parent)) {
      return updateStaticTextureData(parent, textAsSprites);
    }
  }
  return {};
}

/**
 * Builds texture data for an atlas with its section settings.
 * @param atlas - Atlas to generate texture data for.
 * @param sectionData - Settings of the section the atlas is in, or null.
 * @param textAsSprites - Whether text layers are exported as sprites.
 * @returns Texture data of the atlas.
 */
function generateSingleAtlasTextureData(atlas: ComponentSetNode, sectionData: WithNull<PluginSectionData>, textAsSprites: boolean): TextureResourceData {
  const atlasData = getPluginData(atlas, "defoldAtlas");
  const extension = resolveExtension(atlasData, sectionData);
  const ignore = resolveIgnore(atlasData, sectionData, textAsSprites);
  const atlasId = resolveFigmaNodeId(atlas);
  return generateStaticTextureData(atlas.name, atlasId, ignore, extension);
}

/**
 * Builds texture data for every atlas of a bundled section.
 * @param section - Section.
 * @param sectionData - Settings of the section.
 * @param textAsSprites - Whether text layers are exported as sprites.
 * @returns Texture data of the section's atlases.
 */
function generateBundledSectionTextureData(section: SectionNode, sectionData: PluginSectionData, textAsSprites: boolean): TextureResourceData {
  let textureData: TextureResourceData = {};
  for (const child of section.children) {
    if (isFigmaSceneNode(child) && isLayerAtlas(child)) {
      const childTextureData = generateSingleAtlasTextureData(child, sectionData, textAsSprites);
      textureData = { ...textureData, ...childTextureData };
    }
  }
  return textureData;
}

/**
 * Generates static texture data for the one atlas a section combines its atlases into.
 * @param section - Section.
 * @param sectionData - Settings of the section, with the combined atlas name.
 * @param textAsSprites - Whether text layers are exported as sprites.
 * @returns Texture data of the combined atlas.
 */
function generateCombinedSectionTextureData(section: SectionNode, sectionData: PluginSectionData, textAsSprites: boolean): TextureResourceData {
  const extension = resolveExtension(null, sectionData);
  const ignore = resolveIgnore(null, sectionData, textAsSprites);
  const sectionId = resolveFigmaNodeId(section);
  return generateStaticTextureData(sectionData.jumbo, sectionId, ignore, extension);
}

/**
 * Builds texture data for an atlas, its bundled section or its jumbo atlas.
 * @param atlas - Atlas to update texture data for.
 * @param textAsSprites - Whether text layers are exported as sprites.
 * @returns Updated texture data.
 */
function updateStaticTextureData(atlas: ComponentSetNode, textAsSprites: boolean): TextureResourceData {
  const { parent } = atlas;
  const section = parent && isLayerContextSection(parent) ? parent : null;
  const sectionData = section ? getPluginData(section, "defoldSection") : null;
  let textureData: TextureResourceData;
  if (section && sectionData?.bundled) {
    textureData = generateBundledSectionTextureData(section, sectionData, textAsSprites);
  } else if (section && sectionData?.jumbo) {
    textureData = generateCombinedSectionTextureData(section, sectionData, textAsSprites);
  } else {
    textureData = generateSingleAtlasTextureData(atlas, sectionData, textAsSprites);
  }
  return textureData;
}

/**
 * Generates the texture data of the given atlases, looked up by id.
 * @param atlasIds - Ids of the atlases.
 * @param textAsSprites - Whether text layers are exported as sprites.
 * @returns Texture data of the atlases found.
 */
export async function generateAtlasesTextureData(atlasIds: FigmaNodeId[], textAsSprites: boolean = false): Promise<TextureResourceData> {
  let textureData: TextureResourceData = {};
  for (const atlasId of atlasIds) {
    const atlas = await figma.getNodeByIdAsync(atlasId);
    if (atlas && isLayerAtlas(atlas)) {
      const atlasTextureData = updateStaticTextureData(atlas, textAsSprites);
      textureData = { ...textureData, ...atlasTextureData };
    }
  }
  return textureData;
}

/**
 * Gets the atlas extension from the section or atlas.
 * @param atlas - Atlas settings.
 * @param section - Section settings.
 * @returns Extension, or undefined.
 */
function resolveExtension(atlas: WithNull<PluginAtlasData>, section: WithNull<PluginSectionData>): string | undefined {
  return section?.extension || atlas?.extension || undefined;
}

/**
 * Checks whether an atlas is left out of bundles.
 * @param atlas - Atlas settings.
 * @param section - Section settings.
 * @param textAsSprites - Whether all text becomes sprites.
 * @returns Whether to ignore it.
 */
function resolveIgnore(atlas: WithNull<PluginAtlasData>, section: WithNull<PluginSectionData>, textAsSprites: boolean): boolean {
  return !textAsSprites && (section?.ignore || atlas?.ignore || false);
}

/**
 * Builds texture data for an atlas.
 * @param atlasName - Atlas name.
 * @param id - Atlas id.
 * @param ignore - Whether it is left out of bundles.
 * @param extension - Atlas extension.
 * @returns Texture data.
 */
function generateStaticTextureData(atlasName: string, id: FigmaNodeId, ignore: boolean, extension?: string): TextureResourceData {
  const path = generateAtlasPath(atlasName, extension);
  return {
    [atlasName]: {
      path,
      id,
      ignore,
    }
  };
}

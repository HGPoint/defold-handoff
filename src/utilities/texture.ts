/**
 * Handles texture data, including extraction and processing of it.
 * @packageDocumentation
 */

import { findMainFigmaComponent, getPluginData, hasChildren, isFigmaBox, isFigmaComponentInstance, isFigmaSceneNode, isFigmaSlice, isFigmaText, isLayerAtlas, isLayerContextSection, isLayerExportable, isVisible, resolveExportChildren, resolveFigmaNodeId } from "utilities/figma";
import { keepTextureAtlases } from "utilities/atlasExtractionPlan";
import { generateAtlasPath } from "utilities/path";
import { isTextExportedAsSprite, TEXT_SPRITES_ATLAS_NAME } from "utilities/textSprite";
import { runVariantPipeline } from "utilities/variantPipeline";

const TEXTURE_VARIANT_PIPELINE: VariantPipeline<TextureVariantPipelineData, TextureResourceData> = {
  process: extractTextureData,
};

/**
 * Recursively extracts texture data from a tree of Figma layers.
 * @param layer - The Figma layer to generate texture data for.
 * @param skipVariants - Indicates if variants should be skipped.
 * @param atlasIds - The ids of the only static atlases to reference (dynamic atlases are always referenced), or undefined for every atlas.
 * Filtering here, before merging, matters: texture data is keyed by atlas name, so an atlas with the same name could otherwise replace a kept one.
 * @param textureData - The texture data to append to.
 * @returns The generated texture data.
 */
export async function extractTextureData(data: TextureVariantPipelineData, textureData: TextureResourceData = {}): Promise<TextureResourceData> {
  const { layer, skipVariants, textAsSprites, textSpriteDataKey, atlasIds } = data;
  if (isLayerExportable(layer)) {
    if (isFigmaComponentInstance(layer)) {
      const allStaticData = await processStaticTextureData(layer, textAsSprites);
      const staticData = keepTextureAtlases(allStaticData, atlasIds);
      textureData = { ...textureData, ...staticData };
    } else if (isFigmaSlice(layer) && shouldProcessSlice(layer)) {
      const { name: atlasName } = layer.parent ? layer.parent : layer;
      const layerId = resolveFigmaNodeId(layer);
      if (shouldAppendDynamicTextureData(textureData[atlasName], layerId)) {
        textureData[atlasName].sprites.ids.push(layerId);
      } else {
        const dynamicData = processDynamicTextureData(layer, atlasName);
        textureData = { ...textureData, ...dynamicData };
      }
    } else if (isFigmaText(layer) && shouldProcessText(layer, textAsSprites, textSpriteDataKey)) {
      const atlasName = TEXT_SPRITES_ATLAS_NAME;
      const layerId = resolveFigmaNodeId(layer);
      if (shouldAppendDynamicTextureData(textureData[atlasName], layerId)) {
        textureData[atlasName].sprites.ids.push(layerId);
      } else {
        const dynamicData = processDynamicTextureData(layer, atlasName);
        textureData = { ...textureData, ...dynamicData };
      }
    }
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

function shouldProcessSlice(layer: SliceNode) {
  return isVisible(layer);
}

function shouldProcessText(layer: TextNode, textAsSprites: boolean, textSpriteDataKey: "defoldGUINode" | "defoldGameObject") {
  const exportedAsSprite = isTextExportedAsSprite(layer, textSpriteDataKey, textAsSprites);
  return exportedAsSprite && isVisible(layer);
}

function shouldAppendDynamicTextureData(textureAtlasData: TextureAtlasData, id: FigmaNodeId): textureAtlasData is TextureDynamicAtlasData {
  return textureAtlasData && "sprites" in textureAtlasData && !textureAtlasData.sprites.ids.includes(id);
}

/**
 * Processes dynamic texture data for a Figma slice. 
 * @param layer - The Figma slice to process texture data for.
 * @param atlasName - The name of the atlas.
 * @returns The generated texture data.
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
 * Processes static texture data for an atlas sprite.
 * @param layer - The Figma layer to process texture data for.
 * @returns The generated texture data.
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
 * Generates static texture data for a single atlas, with the settings of its section, if any.
 * @param atlas - The atlas to generate texture data for.
 * @param sectionData - The settings of the section the atlas is in, or null.
 * @param textAsSprites - Whether text layers are exported as sprites.
 * @returns The texture data of the atlas.
 */
function generateSingleAtlasTextureData(atlas: ComponentSetNode, sectionData: WithNull<PluginSectionData>, textAsSprites: boolean): TextureResourceData {
  const atlasData = getPluginData(atlas, "defoldAtlas");
  const extension = resolveExtension(atlasData, sectionData);
  const ignore = resolveIgnore(atlasData, sectionData, textAsSprites);
  const atlasId = resolveFigmaNodeId(atlas);
  return generateStaticTextureData(atlas.name, atlasId, ignore, extension);
}

/**
 * Generates static texture data for every atlas of a section that exports its atlases together.
 * @param section - The section.
 * @param sectionData - The settings of the section.
 * @param textAsSprites - Whether text layers are exported as sprites.
 * @returns The texture data of the section's atlases.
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
 * @param section - The section.
 * @param sectionData - The settings of the section, with the combined atlas name.
 * @param textAsSprites - Whether text layers are exported as sprites.
 * @returns The texture data of the combined atlas.
 */
function generateCombinedSectionTextureData(section: SectionNode, sectionData: PluginSectionData, textAsSprites: boolean): TextureResourceData {
  const extension = resolveExtension(null, sectionData);
  const ignore = resolveIgnore(null, sectionData, textAsSprites);
  const sectionId = resolveFigmaNodeId(section);
  return generateStaticTextureData(sectionData.jumbo, sectionId, ignore, extension);
}

/**
 * Updates static texture data for an atlas: the atlas itself, every atlas of its section when the section exports them together,
 * or the section's combined atlas. An atlas in a section with settings but neither option is referenced on its own, with the section's settings.
 * @param atlas - The atlas to update texture data for.
 * @param textAsSprites - Whether text layers are exported as sprites.
 * @returns The updated texture data.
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
 * @param atlasIds - The ids of the atlases.
 * @param textAsSprites - Whether text layers are exported as sprites.
 * @returns The texture data of the atlases found.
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

function resolveExtension(atlas: WithNull<PluginAtlasData>, section: WithNull<PluginSectionData>): string | undefined {
  return section?.extension || atlas?.extension || undefined;
}

function resolveIgnore(atlas: WithNull<PluginAtlasData>, section: WithNull<PluginSectionData>, textAsSprites: boolean): boolean {
  return !textAsSprites && (section?.ignore || atlas?.ignore || false);
}

/**
 * Generates static texture data for an atlas.
 * @param atlasName - The name of the atlas.
 * @param layer - The atlas to generate texture data for.
 * @returns The generated texture data.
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

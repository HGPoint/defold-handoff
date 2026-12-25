/**
 * Finds what an export would lose or change, before the files reach Defold.
 * @packageDocumentation
 */

import config from "config/config.json";
import { hasNonPlainVisuals } from "utilities/atlasExtractionPlan";
import { generateContextData } from "utilities/context";
import { isLayerSkipped } from "utilities/data";
import { findMainFigmaComponent, getPluginData, isFigmaBox, isFigmaComponent, isFigmaComponentInstance, isFigmaGroup, isFigmaRectangle, isFigmaSlice, isFigmaSlot, isFigmaText, isLayerSprite, withMainComponentCache } from "utilities/figma";
import { tryFindFont } from "utilities/font";
import { isSlice9PlaceholderLayer } from "utilities/slice9";
import { isTextExportedAsSprite } from "utilities/textSprite";

/**
 * Titles and explanations of the problems, in report order.
 */
const EXPORT_PROBLEMS: Record<ExportProblemKind, { title: string, note: string }> = {
  shape: { title: "Not Exported", note: "Shapes export only as sprites. Turn them into sprites with Create Atlas or Extract Atlas, or export a bundle with Dynamic Atlas." },
  visuals: { title: "Exported as Plain Boxes", note: "Images, gradients, strokes, effects and rounded corners need a sprite; without one only a plain color is left." },
  mask: { title: "Masks", note: "Masks aren't exported, so the content isn't cut off. Use a sprite, or Clipping Mode on the parent node." },
  text: { title: "Text Styling", note: "Defold text has one font, size and color, an outline and one shadow. Turn on Export as Sprite to keep the look." },
  font: { title: "Missing Fonts", note: "These fonts aren't in the project's Font Families, so the first project font is used. Add Font to Project adds them." },
  blend: { title: "Blend Modes", note: "The layer's Figma blend mode isn't exported. Set Blend Mode in the plugin." },
  opacity: { title: "Sprite Opacity", note: "Defold sprite components have no opacity, so these export opaque." },
  excludedSprite: { title: "Sprites Left Out of the Atlas", note: "These use a sprite marked Don't Export, so the image must already be in the game." },
  id: { title: "Repeated Ids", note: "Only the first keeps its id; the others get a number, which can change when layers do. Rename the layers scripts look up." },
};

/**
 * Figma blend modes that need no counterpart.
 */
const PLAIN_BLEND_MODES: readonly BlendMode[] = [ "NORMAL", "PASS_THROUGH" ];

/**
 * Settings of a check.
 */
type ExportCheckContext = {
  target: ExportCheckTarget,
  options: ExportCheckOptions,
  problems: ExportProblemData[],
  usedIds: Set<string>,
  cloneableComponentIds: Set<string>,
}

/**
 * Where a checked layer is in the export.
 */
type ExportCheckPlace = {
  namePrefix: string,
  parentId: string,
  isFaded: boolean,
}

/* Functional core */

/**
 * Gets the id of the layer an instance's sublayer comes from, so repeated instances count as one place.
 * @param id - Layer id.
 * @returns Source layer id.
 */
function resolveSourceLayerId(id: string): string {
  return id.slice(id.lastIndexOf(";") + 1);
}

/**
 * Groups problems by kind and joins the ones that repeated instances share.
 * @param problems - Found problems.
 * @returns Groups with at least one item, in report order.
 */
export function groupExportProblems(problems: readonly ExportProblemData[]): ExportProblemGroupUIData[] {
  const kinds = Object.keys(EXPORT_PROBLEMS) as ExportProblemKind[];
  const groups = kinds.map(kind => {
    const places = new Map<string, ExportProblemData[]>();
    for (const problem of problems.filter(candidate => candidate.kind === kind)) {
      const key = `${resolveSourceLayerId(problem.id)} ${problem.detail}`;
      places.set(key, [ ...places.get(key) ?? [], problem ]);
    }
    const items = [ ...places.values() ].map(createProblemItem);
    return { kind, ...EXPORT_PROBLEMS[kind], items };
  });
  return groups.filter(group => group.items.length > 0);
}

/**
 * Creates the report item of one or several equal problems.
 * @param problems - Problems of the same source layer.
 * @returns Report item, leading to the first layer.
 */
function createProblemItem(problems: ExportProblemData[]): ExportProblemItemUIData {
  const [ { id, name, detail } ] = problems;
  const repeatedDetail = problems.length > 1 ? `${detail} · in ${problems.length} places` : detail;
  return { id, name, detail: repeatedDetail };
}

/**
 * Counts the problems of a report.
 * @param report - Export check report.
 * @returns Number of listed items.
 */
export function countExportProblems(report: ExportCheckReportUIData): number {
  return report.groups.reduce((count, group) => count + group.items.length, 0);
}

/**
 * Adds the number of problems to an export message.
 * @param message - Export notification.
 * @param problemCount - Number of problems.
 * @returns Notification text.
 */
export function formatExportCheckNotice(message: string, problemCount: number): string {
  const noun = problemCount === 1 ? "problem" : "problems";
  return problemCount > 0 ? `${message}. ${problemCount} ${noun} found by Check Before Export` : message;
}

/**
 * Checks whether paints include something other than plain colors.
 * @param paints - Fills or strokes; a symbol means mixed ones.
 * @returns Whether a visible paint is an image or a gradient.
 */
function hasNonSolidPaint(paints: readonly Paint[] | symbol): boolean {
  return Array.isArray(paints) && paints.some((paint: Paint) => paint.visible !== false && paint.type !== "SOLID");
}

/**
 * Describes the text styling Defold cannot show.
 * @param layer - Text layer.
 * @returns Descriptions, empty if the text exports as it looks.
 */
export function describeUnsupportedTextStyle(layer: Pick<TextNode, "fontName" | "fontSize" | "fills" | "strokes" | "effects">): string[] {
  const { fontName, fontSize, fills, strokes, effects } = layer;
  const visibleEffects = effects.filter(effect => effect.visible);
  const shadows = visibleEffects.filter(effect => effect.type === "DROP_SHADOW");
  const hasMixedStyles = [ fontName, fontSize, fills ].some(value => typeof value === "symbol");
  const styles = [
    { isUsed: hasMixedStyles, description: "mixed fonts, sizes or colors" },
    { isUsed: hasNonSolidPaint(fills), description: "gradient or image fill" },
    { isUsed: hasNonSolidPaint(strokes), description: "gradient or image outline" },
    { isUsed: shadows.length > 1, description: "several shadows" },
    { isUsed: visibleEffects.length > shadows.length, description: "blur or inner shadow" },
  ];
  return styles.filter(style => style.isUsed).map(style => style.description);
}

/* Imperative shell */

/**
 * Records a problem.
 * @param context - Check settings and results.
 * @param kind - Kind of problem.
 * @param layer - Layer.
 * @param detail - What is wrong with it.
 */
function addProblem(context: ExportCheckContext, kind: ExportProblemKind, layer: SceneNode, detail: string) {
  context.problems.push({ kind, id: layer.id as FigmaNodeId, name: layer.name, detail });
}

/**
 * Reads the layer's settings for the checked export.
 * @param layer - Layer.
 * @param target - Kind of export.
 * @returns Settings, or null.
 */
function readSettings(layer: SceneNode, target: ExportCheckTarget): WithNull<PluginGUINodeData | PluginGameObjectData> {
  const canHaveSettings = isFigmaBox(layer) || isFigmaText(layer) || isFigmaRectangle(layer);
  return canHaveSettings ? getPluginData(layer, target === "gui" ? "defoldGUINode" : "defoldGameObject") : null;
}

/**
 * Checks for a blend mode that the export ignores.
 * @param layer - Layer.
 * @param context - Check settings and results.
 */
function checkBlendMode(layer: SceneNode, context: ExportCheckContext) {
  const settings = readSettings(layer, context.target);
  const exportedBlendMode = settings?.blend_mode ?? config.guiNodeDefaultValues.blend_mode;
  const isIgnored = "blendMode" in layer && !PLAIN_BLEND_MODES.includes(layer.blendMode) && exportedBlendMode === config.guiNodeDefaultValues.blend_mode;
  if (isIgnored) {
    const modeName = layer.blendMode.toLowerCase().replace(/_/g, " ");
    addProblem(context, "blend", layer, `Figma: ${modeName}, exports as Alpha`);
  }
}

/**
 * Checks whether a layer's id repeats an earlier one. A layer named like its parent is left out: the two usually merge.
 * @param layer - Exported layer.
 * @param place - Where the layer is.
 * @param context - Check settings and results.
 * @returns Layer's id.
 */
function checkId(layer: BoxLayer | TextLayer | RectangleNode, place: ExportCheckPlace, context: ExportCheckContext): string {
  const { ignorePrefixes } = generateContextData(layer);
  const id = ignorePrefixes ? layer.name : `${place.namePrefix}${layer.name}`;
  if (context.usedIds.has(id) && id !== place.parentId) {
    addProblem(context, "id", layer, id);
  }
  context.usedIds.add(id);
  return id;
}

/**
 * Checks a text layer.
 * @param layer - Text.
 * @param context - Check settings and results.
 */
function checkText(layer: TextNode, context: ExportCheckContext) {
  const { target, options } = context;
  const dataKey = target === "gui" ? "defoldGUINode" : "defoldGameObject";
  if (!isTextExportedAsSprite(layer, dataKey, options.textAsSprites)) {
    const styles = describeUnsupportedTextStyle(layer);
    if (styles.length) {
      addProblem(context, "text", layer, styles.join(", "));
    }
    if (target === "gui" && typeof layer.fontName !== "symbol" && !tryFindFont(layer.fontName.family)) {
      addProblem(context, "font", layer, layer.fontName.family);
    }
  }
}

/**
 * Checks a sprite instance.
 * @param layer - Sprite instance.
 * @param place - Where the layer is.
 * @param context - Check settings and results.
 */
async function checkSprite(layer: InstanceNode, place: ExportCheckPlace, context: ExportCheckContext) {
  const component = await findMainFigmaComponent(layer);
  if (component && getPluginData(component, "defoldSprite")?.exclude) {
    addProblem(context, "excludedSprite", layer, component.name);
  }
  if (context.target === "gameCollection" && (place.isFaded || layer.opacity < 1)) {
    addProblem(context, "opacity", layer, "Semi-transparent in Figma");
  }
}

/**
 * Checks a layer's own fill, strokes and effects.
 * @param layer - Box or rectangle.
 * @param context - Check settings and results.
 */
function checkVisuals(layer: BoxLayer | RectangleNode, context: ExportCheckContext) {
  if (!context.options.graphicsAsSprites && hasNonPlainVisuals(layer)) {
    const isExported = context.target === "gui";
    addProblem(context, isExported ? "visuals" : "shape", layer, isExported ? "Needs a sprite" : "Background needs a sprite");
  }
}

/**
 * Checks the layers inside a container.
 * @param layers - Child layers.
 * @param place - Where they are.
 * @param context - Check settings and results.
 */
async function checkLayers(layers: readonly SceneNode[], place: ExportCheckPlace, context: ExportCheckContext) {
  for (const layer of layers) {
    if (layer.visible && !isSlice9PlaceholderLayer(layer)) {
      if ("isMask" in layer && layer.isMask) {
        if (!context.options.graphicsAsSprites) {
          addProblem(context, "mask", layer, "Mask");
        }
      } else {
        await checkLayer(layer, place, context);
      }
    }
  }
}

/**
 * Checks whether a cloneable instance was already exported, so this one is left out.
 * @param layer - Box layer.
 * @param settings - Layer's settings.
 * @param context - Check settings and results.
 * @returns Whether the layer isn't exported again.
 */
async function isRepeatedClone(layer: BoxLayer, settings: WithNull<PluginGUINodeData | PluginGameObjectData>, context: ExportCheckContext): Promise<boolean> {
  const isCloneable = !!settings && "cloneable" in settings && settings.cloneable;
  const component = isCloneable && isFigmaComponentInstance(layer) ? await findMainFigmaComponent(layer) : null;
  const isRepeated = !!component && context.cloneableComponentIds.has(component.id);
  if (component) {
    context.cloneableComponentIds.add(component.id);
  }
  return isRepeated;
}

/**
 * Checks a frame, component or instance and its content.
 * @param layer - Box layer.
 * @param place - Where the layer is.
 * @param context - Check settings and results.
 */
async function checkBox(layer: BoxLayer, place: ExportCheckPlace, context: ExportCheckContext) {
  const settings = readSettings(layer, context.target);
  const isReplaced = !!settings && "replace_template" in settings && (settings.replace_template || settings.replace_spine);
  if (!isReplaced && !await isRepeatedClone(layer, settings, context)) {
    const isSkipped = isLayerSkipped(layer, settings);
    const isTemplate = !!settings && "template" in settings && settings.template;
    const isPrefixed = !isSkipped && !isTemplate && (isFigmaComponent(layer) || isFigmaComponentInstance(layer));
    let { parentId } = place;
    if (!isSkipped) {
      checkVisuals(layer, context);
      checkBlendMode(layer, context);
      parentId = checkId(layer, place, context);
    }
    const namePrefix = isPrefixed ? `${place.namePrefix}${layer.name}_` : place.namePrefix;
    const isFaded = place.isFaded || layer.opacity < 1;
    await checkLayers(layer.children, { namePrefix, parentId, isFaded }, context);
  }
}

/**
 * Checks a visible layer the way the export would go through it.
 * @param layer - Layer.
 * @param place - Where the layer is.
 * @param context - Check settings and results.
 */
async function checkLayer(layer: SceneNode, place: ExportCheckPlace, context: ExportCheckContext) {
  const settings = readSettings(layer, context.target);
  const isExcluded = !!settings?.exclude;
  if (!isExcluded) {
    if (isFigmaGroup(layer) || isFigmaSlot(layer)) {
      const isFaded = place.isFaded || layer.opacity < 1;
      checkBlendMode(layer, context);
      await checkLayers(layer.children, { ...place, isFaded }, context);
    } else if (isFigmaComponentInstance(layer) && await isLayerSprite(layer)) {
      checkBlendMode(layer, context);
      checkId(layer, place, context);
      await checkSprite(layer, place, context);
    } else if (isFigmaBox(layer)) {
      await checkBox(layer, place, context);
    } else if (isFigmaText(layer)) {
      if (!isLayerSkipped(layer, settings)) {
        checkBlendMode(layer, context);
        checkId(layer, place, context);
        checkText(layer, context);
      }
    } else if (isFigmaRectangle(layer) && context.target === "gui") {
      checkVisuals(layer, context);
      checkBlendMode(layer, context);
      checkId(layer, place, context);
    } else if (!isFigmaSlice(layer) && !context.options.graphicsAsSprites) {
      const typeName = layer.type.toLowerCase().replace(/_/g, " ");
      addProblem(context, "shape", layer, `${typeName}, needs a sprite`);
    }
  }
}

/**
 * Checks layers for things their export would lose or change. Reads only.
 * @param layers - Layers to export.
 * @param target - Kind of export.
 * @param options - What the export turns into sprites.
 * @returns Report.
 */
export async function checkExport(layers: readonly SceneNode[], target: ExportCheckTarget, options: ExportCheckOptions = {}): Promise<ExportCheckReportUIData> {
  const problems: ExportProblemData[] = [];
  await withMainComponentCache(async () => {
    for (const layer of layers) {
      const context: ExportCheckContext = { target, options, problems, usedIds: new Set(), cloneableComponentIds: new Set() };
      await checkLayer(layer, { namePrefix: "", parentId: "", isFaded: false }, context);
    }
  });
  const groups = groupExportProblems(problems);
  const names = layers.map(layer => layer.name).join(", ");
  return { names, groups };
}

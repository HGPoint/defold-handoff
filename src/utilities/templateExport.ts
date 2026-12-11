/**
 * Tracks GUI template files written by exports and switches exported templates to references ("Replace with Template").
 * @packageDocumentation
 */

import { updateGUINode } from "handoff/gui";
import { findMainFigmaComponent, getPluginData, isFigmaComponentInstance, isLayerData, isLayerNode, setPluginData } from "utilities/figma";
import { getGUINodePluginData } from "utilities/gui";
import { packGUI } from "utilities/guiExport";
import { canSwitchTemplateToReplacement, switchTemplateToReplacement } from "utilities/templateReplacement";

/**
 * Finds the layers an export writes as separate template files.
 * @param layers - The exported GUI layers.
 * @param packOptions - How the GUI is packed for the export.
 * @returns The layers exported as template files.
 */
export function findExportedTemplateLayers(layers: ExportableLayer[], packOptions: GUIPackOptions): ExportableLayer[] {
  const packedGUI = packGUI(layers, packOptions);
  const templates = packedGUI.filter(({ parameters }) => parameters.asTemplate);
  return templates.map(({ layer }) => layer);
}

/**
 * Resolves the layer that holds the template settings of the layer: templates belong to the component, so an instance uses its main component
 * (unless it comes from a library and can't be changed).
 * @param layer - The GUI layer.
 * @returns The layer whose template settings apply, or null if there is none.
 */
async function resolveGUISettingsOwner(layer: SceneNode): Promise<WithNull<DataLayer>> {
  let owner: WithNull<DataLayer> = isLayerData(layer) ? layer : null;
  if (isFigmaComponentInstance(layer)) {
    const mainComponent = await findMainFigmaComponent(layer);
    owner = mainComponent && !mainComponent.remote ? mainComponent : owner;
  }
  return owner;
}

/**
 * Resolves the distinct layers holding the template settings of the given layers.
 * @param layers - The template layers (instances share their main component).
 * @returns The distinct settings owners.
 */
export async function resolveTemplateOwners(layers: SceneNode[]): Promise<DataLayer[]> {
  const owners = new Map<string, DataLayer>();
  for (const layer of layers) {
    const owner = await resolveGUISettingsOwner(layer);
    if (owner && !owners.has(owner.id)) {
      owners.set(owner.id, owner);
    }
  }
  return [ ...owners.values() ];
}

/**
 * Remembers when the templates were last written by an export.
 * @param owners - The layers holding the template settings.
 * @param exportedAt - The export time as an ISO string.
 */
export function recordTemplateExports(owners: DataLayer[], exportedAt: string) {
  owners.forEach(owner => { setPluginData(owner, { defoldTemplateExport: { exportedAt } }); });
}

/**
 * Reads when the layer's template was last written by an export.
 * @param layer - The GUI layer (an instance reads its main component's record unless it has its own settings).
 * @returns The export time as an ISO string, or null if it was never exported.
 */
export async function readTemplateLastExport(layer: SceneNode): Promise<WithNull<string>> {
  const owner = await resolveGUISettingsOwner(layer);
  const record = owner ? getPluginData(owner, "defoldTemplateExport") : null;
  return record?.exportedAt ?? null;
}

/**
 * Switches the exported templates to references to their files, through the regular GUI update (so instance overrides stay consistent).
 * @param owners - The layers holding the template settings.
 * @returns The number of switched templates.
 */
export async function switchTemplatesToReplacement(owners: DataLayer[]): Promise<number> {
  let switchedCount = 0;
  for (const owner of owners) {
    if (isLayerNode(owner)) {
      const data = getGUINodePluginData(owner);
      if (canSwitchTemplateToReplacement(data)) {
        const switchedData = switchTemplateToReplacement(data);
        await updateGUINode(owner, switchedData);
        switchedCount += 1;
      }
    }
  }
  return switchedCount;
}

/**
 * Keeps the settings owners whose templates are still exported as files (not yet switched to references).
 * @param owners - The layers holding the template settings.
 * @returns The owners that can be switched.
 */
export function filterSwitchableTemplateOwners(owners: DataLayer[]): DataLayer[] {
  return owners.filter(owner => {
    const data = getPluginData(owner, "defoldGUINode");
    return !!data && canSwitchTemplateToReplacement(data);
  });
}

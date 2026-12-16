/**
 * Tracks written GUI template files and switches them to references.
 * @packageDocumentation
 */

import { findMainFigmaComponent, getPluginData, isFigmaComponentInstance, isLayerData, isLayerNode, setPluginData } from "utilities/figma";
import { getGUINodePluginData, GUI_UPDATE_PIPELINE } from "utilities/gui";
import { packGUI } from "utilities/guiExport";
import { canSwitchTemplateToReplacement, switchTemplateToReplacement } from "utilities/templateReplacement";
import { runUpdatePipeline } from "utilities/updatePipeline";

/**
 * Finds the layers an export writes as separate template files.
 * @param layers - Exported GUI layers.
 * @param packOptions - How the GUI is packed for the export.
 * @returns Layers exported as template files.
 */
export function findExportedTemplateLayers(layers: ExportableLayer[], packOptions: GUIPackOptions): ExportableLayer[] {
  const packedGUI = packGUI(layers, packOptions);
  const templates = packedGUI.filter(({ parameters }) => parameters.asTemplate);
  return templates.map(({ layer }) => layer);
}

/**
 * Gets the layer holding a layer's template settings: its main component if possible.
 * @param layer - GUI layer.
 * @returns Layer whose template settings apply, or null if there is none.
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
 * @param layers - Template layers (instances share their main component).
 * @returns Distinct settings owners.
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
 * @param owners - Layers holding the template settings.
 * @param exportedAt - Export time as an ISO string.
 */
export function recordTemplateExports(owners: DataLayer[], exportedAt: string) {
  owners.forEach(owner => { setPluginData(owner, { defoldTemplateExport: { exportedAt } }); });
}

/**
 * Reads when a layer's template was last written.
 * @param layer - GUI layer.
 * @returns Export time as an ISO string, or null if it was never exported.
 */
export async function readTemplateLastExport(layer: SceneNode): Promise<WithNull<string>> {
  const owner = await resolveGUISettingsOwner(layer);
  const record = owner ? getPluginData(owner, "defoldTemplateExport") : null;
  return record?.exportedAt ?? null;
}

/**
 * Switches exported templates to references to their files.
 * @param owners - Layers holding the template settings.
 * @returns Number of switched templates.
 */
export async function switchTemplatesToReplacement(owners: DataLayer[]): Promise<number> {
  let switchedCount = 0;
  for (const owner of owners) {
    if (isLayerNode(owner)) {
      const data = getGUINodePluginData(owner);
      if (canSwitchTemplateToReplacement(data)) {
        const switchedData = switchTemplateToReplacement(data);
        await runUpdatePipeline(GUI_UPDATE_PIPELINE, owner, switchedData);
        switchedCount += 1;
      }
    }
  }
  return switchedCount;
}

/**
 * Keeps owners whose templates are still exported as files.
 * @param owners - Layers holding the template settings.
 * @returns Owners that can be switched.
 */
export function filterSwitchableTemplateOwners(owners: DataLayer[]): DataLayer[] {
  return owners.filter(owner => {
    const data = getPluginData(owner, "defoldGUINode");
    return !!data && canSwitchTemplateToReplacement(data);
  });
}

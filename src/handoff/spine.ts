/**
 * Spine endpoints: exporting GUI as Spine skeletons.
 * @packageDocumentation
 */

import { exportGUIAtlases } from "handoff/atlas";
import { GUI_EXPORT_PIPELINE, GUI_SPINES_EXPORT_PIPELINE, GUI_SPINE_ATTACHMENTS_EXPORT_PIPELINE } from "utilities/gui";
import { packGUI } from "utilities/guiExport";
import { SPINE_SERIALIZATION_PIPELINE } from "utilities/spine";
import { runTransformPipelines } from "utilities/transformPipeline";

/**
 * Exports GUI layers as Spine skeletons with their atlases.
 * @param layers - GUI nodes to export.
 * @returns Bundle with spines and atlases.
 */
export async function exportGUISpines(layers: Exclude<ExportableLayer, SliceLayer>[]): Promise<BundleData> {
  const options: GUIPackOptions = {
    textAsSprites: true,
    collapseEmpty: false,
    collapseTemplates: true,
    skipTargetScale: true,
  };
  const data = packGUI(layers, options);
  const exportGUIData = await runTransformPipelines(GUI_EXPORT_PIPELINE, data);
  const exportSpineData = await runTransformPipelines(GUI_SPINES_EXPORT_PIPELINE, exportGUIData);
  const serializedGUIAtlasData = await exportGUIAtlases(layers, true, options);
  const serializedSpineData = await runTransformPipelines(SPINE_SERIALIZATION_PIPELINE, exportSpineData);
  const bundle: BundleData = {
    spines: serializedSpineData,
    atlases: serializedGUIAtlasData,
  };
  return bundle;
}

/**
 * Exports GUI layers as Spine attachments with their atlases.
 * @param layers - GUI nodes to export.
 * @returns Bundle with spines and atlases.
 */
export async function exportGUISpineAttachments(layers: Exclude<ExportableLayer, SliceLayer>[]): Promise<BundleData> {
  const options: GUIPackOptions = {
    textAsSprites: true,
    collapseEmpty: false,
    collapseTemplates: true,
    skipTargetScale: true,
  };
  const data = packGUI(layers, options);
  const exportGUIData = await runTransformPipelines(GUI_EXPORT_PIPELINE, data);
  const exportSpineData = await runTransformPipelines(GUI_SPINE_ATTACHMENTS_EXPORT_PIPELINE, exportGUIData);
  const serializedGUIAtlasData = await exportGUIAtlases(layers, true, options);
  const serializedSpineData = await runTransformPipelines(SPINE_SERIALIZATION_PIPELINE, exportSpineData);
  const bundle: BundleData = {
    spines: serializedSpineData,
    atlases: serializedGUIAtlasData,
  };
  return bundle;
}

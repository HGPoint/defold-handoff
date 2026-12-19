/**
 * PSD endpoints: exporting GUI as Photoshop files.
 * @packageDocumentation
 */

import { GUI_EXPORT_PIPELINE, GUI_PSD_EXPORT_PIPELINE } from "utilities/gui";
import { packGUI } from "utilities/guiExport";
import { PSD_SERIALIZATION_PIPELINE } from "utilities/psd";
import { runTransformPipelines } from "utilities/transformPipeline";

/**
 * Export options that rasterize everything.
 */
const RASTERIZED_PSD_OPTIONS: PSDExportOptions = {
  textAsText: false,
  effectsAsLayerStyles: false,
};

/**
 * Export options that keep text and effects editable.
 */
export const EDITABLE_PSD_OPTIONS: PSDExportOptions = {
  textAsText: true,
  effectsAsLayerStyles: true,
};

/**
 * Exports GUI layers as PSD files.
 * @param layers - GUI nodes to export.
 * @param psdOptions - What to keep editable.
 * @returns Serialized PSD files.
 */
export async function exportGUIPSD(layers: Exclude<ExportableLayer, SliceLayer>[], psdOptions: PSDExportOptions = RASTERIZED_PSD_OPTIONS): Promise<SerializedPSDData[]> {
  const options: GUIPackOptions = {
    textAsSprites: true,
    collapseEmpty: false,
    collapseTemplates: true,
    skipTargetScale: true,
  };
  const data = packGUI(layers, options);
  const exportGUIData = await runTransformPipelines(GUI_EXPORT_PIPELINE, data);
  const exportPSDData = await runTransformPipelines(GUI_PSD_EXPORT_PIPELINE, exportGUIData);
  const optionedPSDData = exportPSDData.map((psdData) => ({ ...psdData, options: psdOptions }));
  const serializedGUIPSDData = await runTransformPipelines(PSD_SERIALIZATION_PIPELINE, optionedPSDData);
  return serializedGUIPSDData;
}

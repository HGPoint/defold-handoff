/**
 * Pure helpers for GUI templates: keeping the "Replace with Template" reference in step with the exported template,
 * switching a template to a reference once its file exists, and describing template exports.
 * @packageDocumentation
 */

const MONTH_NAMES = [ "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec" ];

/**
 * Resolves the template file name of the node: its Template Name, otherwise its id.
 * @param data - The GUI node data.
 * @returns The template name.
 */
export function resolveTemplateName(data: Pick<PluginGUINodeData, "template_name" | "id">): string {
  return data.template_name || data.id;
}

/**
 * Keeps the replacement reference (name and path) equal to the template's own name and path while the node is exported as a template,
 * so that switching to "Replace with Template" later needs no typing.
 * @param data - The complete GUI node data.
 * @returns The data with the replacement reference mirrored, or unchanged when the node is not an exported template.
 */
export function mirrorTemplateReplacement(data: PluginGUINodeData): PluginGUINodeData {
  let mirroredData = data;
  if (data.template && !data.replace_template) {
    const replaceTemplateName = resolveTemplateName(data);
    mirroredData = { ...data, replace_template_name: replaceTemplateName, replace_template_path: data.template_path };
  }
  return mirroredData;
}

/**
 * Determines whether the node is exported as a template and can be switched to reference it instead.
 * @param data - The GUI node data.
 * @returns True if the node can be switched, otherwise false.
 */
export function canSwitchTemplateToReplacement(data: Pick<PluginGUINodeData, "template" | "replace_template">): boolean {
  return !!data.template && !data.replace_template;
}

/**
 * Switches the node from exporting its template file to referencing that file ("Replace with Template").
 * @param data - The GUI node data.
 * @returns The switched data, or the data unchanged when it is not an exported template.
 */
export function switchTemplateToReplacement(data: PluginGUINodeData): PluginGUINodeData {
  let switchedData = data;
  if (canSwitchTemplateToReplacement(data)) {
    const mirroredData = mirrorTemplateReplacement(data);
    switchedData = { ...mirroredData, template: false, replace_template: true };
  }
  return switchedData;
}

/**
 * Formats the time of a template export for the panel, e.g. "11 Dec 2026, 17:05".
 * @param exportedAt - The export time as an ISO string.
 * @returns The formatted time, or an empty string for an invalid time.
 */
export function formatTemplateExportTime(exportedAt: string): string {
  const date = new Date(exportedAt);
  const isValid = !Number.isNaN(date.getTime());
  let formattedTime = "";
  if (isValid) {
    const day = date.getDate();
    const month = MONTH_NAMES[date.getMonth()];
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    formattedTime = `${day} ${month} ${year}, ${hours}:${minutes}`;
  }
  return formattedTime;
}

/**
 * Describes an export that wrote template files, for the notification that offers switching them to references.
 * @param exportMessage - The export notification, e.g. "Bundle exported".
 * @param templateCount - The number of template files written.
 * @returns The notification message.
 */
export function formatTemplatesWrittenMessage(exportMessage: string, templateCount: number): string {
  const templates = templateCount === 1 ? "1 template file" : `${templateCount} template files`;
  return `${exportMessage} with ${templates}`;
}

/**
 * Resolves how the GUI part of a bundle is packed from the bundle export options.
 * @param options - The bundle export options.
 * @returns The GUI pack options.
 */
export function resolveBundleGUIPackOptions(options: BundleExportOptions): GUIPackOptions {
  return {
    textAsSprites: options.textAsSprites,
    collapseTemplates: options.collapseTemplates,
    collapseEmpty: false,
    skipTemplateFiles: !options.writeTemplateFiles,
  };
}

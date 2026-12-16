/**
 * Pure helpers for GUI templates and their Replace with Template references.
 * @packageDocumentation
 */

/**
 * Short month names.
 */
const MONTH_NAMES = [ "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec" ];

/**
 * Resolves the template file name of the node: its Template Name, otherwise its id.
 * @param data - GUI node data.
 * @returns Template name.
 */
export function resolveTemplateName(data: Pick<PluginGUINodeData, "template_name" | "id">): string {
  return data.template_name || data.id;
}

/**
 * Keeps the replacement reference equal to the template's name and path.
 * @param data - Complete GUI node data.
 * @returns Mirrored data, or the data unchanged.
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
 * Checks whether a node exports a template that can become a reference.
 * @param data - GUI node data.
 * @returns Whether the node can be switched.
 */
export function canSwitchTemplateToReplacement(data: Pick<PluginGUINodeData, "template" | "replace_template">): boolean {
  return !!data.template && !data.replace_template;
}

/**
 * Switches a node from writing its template to referencing it.
 * @param data - GUI node data.
 * @returns Switched data, or the data unchanged.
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
 * Formats a template export time for the panel ("11 Dec 2026, 17:05").
 * @param exportedAt - Export time as an ISO string.
 * @returns Formatted time, or an empty string for an invalid time.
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
 * Formats a notification for an export that wrote templates.
 * @param exportMessage - Export notification.
 * @param templateCount - Number of templates written.
 * @returns Notification message.
 */
export function formatTemplatesWrittenMessage(exportMessage: string, templateCount: number): string {
  const templates = templateCount === 1 ? "1 template file" : `${templateCount} template files`;
  return `${exportMessage} with ${templates}`;
}

/**
 * Resolves how the GUI part of a bundle is packed from the bundle export options.
 * @param options - Bundle export options.
 * @returns GUI pack options.
 */
export function resolveBundleGUIPackOptions(options: BundleExportOptions): GUIPackOptions {
  return {
    textAsSprites: options.textAsSprites,
    collapseTemplates: options.collapseTemplates,
    collapseEmpty: false,
    skipTemplateFiles: !options.writeTemplateFiles,
  };
}

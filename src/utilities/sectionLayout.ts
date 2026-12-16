/**
 * Pure section sizing helpers.
 * @packageDocumentation
 */

/**
 * Gets a section size that fits its atlases and padding without cutting off other layers.
 * @param layout - Atlas layout.
 * @param padding - Padding around the atlases.
 * @param otherLayersExtent - Right and bottom edges of other layers.
 * @returns The section size.
 */
export function resolveSectionSize(layout: PackingLayout, padding: number, otherLayersExtent: { right: number, bottom: number }): { width: number, height: number } {
  const width = Math.max(layout.width + padding * 2, otherLayersExtent.right + padding);
  const height = Math.max(layout.height + padding * 2, otherLayersExtent.bottom + padding);
  return { width, height };
}

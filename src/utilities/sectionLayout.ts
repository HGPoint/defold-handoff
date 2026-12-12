/**
 * Pure layouts for arranging the atlases of a section.
 * @packageDocumentation
 */

/**
 * Resolves the section size that holds the arranged atlases with padding, without cutting off other layers of the section.
 * @param layout - The atlas layout.
 * @param padding - The padding around the atlases.
 * @param otherLayersExtent - The right and bottom edges of the section's other layers, in section space.
 * @returns The section size.
 */
export function resolveSectionSize(layout: PackingLayout, padding: number, otherLayersExtent: { right: number, bottom: number }): { width: number, height: number } {
  const width = Math.max(layout.width + padding * 2, otherLayersExtent.right + padding);
  const height = Math.max(layout.height + padding * 2, otherLayersExtent.bottom + padding);
  return { width, height };
}

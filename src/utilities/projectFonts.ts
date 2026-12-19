/**
 * Adds the font families of text layers to the project fonts.
 * @packageDocumentation
 */

/**
 * Normalizes a font family name for comparison.
 * @param family - Font family name.
 * @returns Lower-case name without surrounding spaces.
 */
function normalizeFontFamilyName(family: string): string {
  return family.trim().toLowerCase();
}

/**
 * Checks whether the project already has a font with this family name.
 * @param fontFamilies - Project fonts.
 * @param family - Font family name.
 * @returns Whether a project font has the same name.
 */
export function hasProjectFontFamily(fontFamilies: ProjectFontData[], family: string): boolean {
  const normalizedFamily = normalizeFontFamilyName(family);
  return fontFamilies.some((font) => normalizeFontFamilyName(font.name) === normalizedFamily);
}

/**
 * Lists font families once each, in first-seen order, without empty names.
 * @param families - Font family names.
 * @returns Distinct family names.
 */
export function collectDistinctFontFamilies(families: string[]): string[] {
  const trimmedFamilies = families.map((family) => family.trim());
  const namedFamilies = trimmedFamilies.filter((family) => family.length > 0);
  return namedFamilies.filter((family, index) => namedFamilies.findIndex((other) => normalizeFontFamilyName(other) === normalizeFontFamilyName(family)) === index);
}

/**
 * Adds the families the project does not have yet.
 * @param fontFamilies - Project fonts.
 * @param families - Font family names found in text layers.
 * @param createId - Creates an id for a new project font.
 * @returns Updated project fonts, with the families that were added and those already present.
 */
export function addProjectFontFamilies(fontFamilies: ProjectFontData[], families: string[], createId: () => string): ProjectFontsUpdateData {
  const distinctFamilies = collectDistinctFontFamilies(families);
  const existingFamilies = distinctFamilies.filter((family) => hasProjectFontFamily(fontFamilies, family));
  const addedFamilies = distinctFamilies.filter((family) => !hasProjectFontFamily(fontFamilies, family));
  const addedFonts = addedFamilies.map((family) => ({ id: createId(), name: family }));
  return {
    fontFamilies: [ ...fontFamilies, ...addedFonts ],
    addedFamilies,
    existingFamilies,
  };
}

/**
 * Builds the notification shown after adding fonts.
 * @param update - Fonts update.
 * @returns Message.
 */
export function formatProjectFontsMessage(update: ProjectFontsUpdateData): string {
  const { addedFamilies, existingFamilies } = update;
  const addedNote = addedFamilies.length > 0 ? `Added to project fonts: ${addedFamilies.join(", ")}` : "";
  const existingNote = existingFamilies.length > 0 ? `Already in project fonts: ${existingFamilies.join(", ")}` : "";
  const notes = [ addedNote, existingNote ].filter((note) => note.length > 0);
  return notes.length > 0 ? notes.join(". ") : "No text with a font selected";
}

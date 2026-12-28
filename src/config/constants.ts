/**
 * Constants shared across modules; dependency-free, so both the plugin and the UI can import it.
 * @packageDocumentation
 */

/**
 * Default GUI pack options.
 */
export const DEFAULT_PACK_OPTIONS: GUIPackOptions = {
  textAsSprites: false,
  collapseTemplates: false,
  collapseEmpty: false,
};

/**
 * Custom node type of Spine GUI nodes (hash of "Spine").
 */
export const SPINE_GUI_NODE_CUSTOM_TYPE = 405028931;

/**
 * The name of the generated atlas holding the images of text layers exported as sprites.
 */
export const TEXT_SPRITES_ATLAS_NAME = "text_layers";

/**
 * Document key prefix of mirrored overrides.
 */
export const GUI_NODE_OVERRIDES_DATA_KEY_PREFIX = "defoldGUINodeOverride-";

/**
 * Variant property holding the sprite name.
 */
export const SPRITE_VARIANT_PROPERTY = "Sprite";

/**
 * Separator between variant properties.
 */
export const VARIANT_PAIR_SEPARATOR = ",";

/**
 * Separator between a variant property and its value.
 */
export const VARIANT_VALUE_SEPARATOR = "=";

/**
 * Variant prefix of sprite component names.
 */
export const SPRITE_VARIANT_PREFIX = `${SPRITE_VARIANT_PROPERTY}${VARIANT_VALUE_SEPARATOR}`;

/**
 * Name prefix of slice 9 service frames.
 */
export const SLICE9_SERVICE_FRAME_PREFIX = "slice9Frame-";

/**
 * Size mode of a slice 9 node: its borders only stretch in Defold in manual size mode.
 */
export const SLICE9_SIZE_MODE: SizeMode = "SIZE_MODE_MANUAL";

/**
 * Relative tolerance for treating border ratios as one uniform scale.
 */
export const SLICE9_SCALE_TOLERANCE = 0.01;

/**
 * The tolerance used when comparing transformation values.
 */
export const TRANSFORM_EPSILON = 1e-6;

/**
 * Tooltip element id.
 */
export const TOOLTIP_ELEMENT_ID = "tooltip";

/**
 * Attribute marking a tooltip's owner element.
 */
export const TOOLTIP_OWNER_ATTRIBUTE = "data-tooltip-owner";

/**
 * Side facing away from each side.
 */
export const OPPOSITE_BOX_SIDES: Record<BoxSide, BoxSide> = {
  left: "right",
  right: "left",
  top: "bottom",
  bottom: "top",
};

/**
 * Divider between the lines of multiline text: an escaped line break, then adjacent string literals.
 */
export const MULTILINE_TEXT_DIVIDER = "\\n\"\n\"";

/**
 * Characters that end or break a quoted Defold string.
 */
export const DEFOLD_STRING_SPECIAL_CHARACTER_PATTERN = /[\\"]/g;

/**
 * Start of each word: the text start or whitespace, then the first letter.
 */
export const WORD_START_PATTERN = /(^|\s)(\S)/g;

/**
 * Multiply blend mode as saved by version 1.0.2 and earlier; Defold does not know this name.
 */
export const LEGACY_MULTIPLY_BLEND_MODE = "BLEND_MODE_MULTIPLY";

/**
 * Largest number of tools pinned in one UI mode.
 */
export const PINNED_TOOLS_LIMIT = 5;

/**
 * Attribute holding a panel section's title.
 */
export const SECTION_TITLE_ATTRIBUTE = "data-section-title";

/**
 * Smallest height of the expanded panel.
 */
export const MINIMUM_PANEL_HEIGHT = 300;

/**
 * Room left for the plugin window's title bar and a small gap.
 */
export const PANEL_HEIGHT_MARGIN = 60;

/**
 * How much one click changes the panel height.
 */
export const PANEL_HEIGHT_STEP = 150;

/**
 * Client storage key of the UI preferences.
 */
export const UI_PREFERENCES_STORAGE_KEY = "uiPreferences";

/**
 * Selector of the page element.
 */
export const PAGE_SELECTOR = ".page";

/**
 * Selector of the sticky bar whose bottom edge is the top of the visible area.
 */
export const TOP_BAR_SELECTOR = ".pinnedTools";

/**
 * Smallest difference, in pixels, worth scrolling for.
 */
export const SCROLL_TOLERANCE = 1;

/**
 * Largest distance, in pixels, at which a section still counts as at the top; covers fractional layouts.
 */
export const ANCHOR_TOLERANCE = 1;

/**
 * How long an element is followed while its content loads, in milliseconds.
 */
export const FOLLOW_DURATION = 3000;

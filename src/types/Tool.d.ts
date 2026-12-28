/**
 * Pinnable tool and UI preference types.
 * @packageDocumentation
 */

/**
 * Id of a tool that is a whole section.
 */
type ToolSectionId = "exportSection" | "bundleExportSection" | "slice9TrimSection"

/**
 * Tool id; button tools use their plugin action.
 */
type ToolId = PluginRequestAction | ToolSectionId

/**
 * What a pinned tool does: sends its action, or opens its section and scrolls to it.
 */
type ToolKind = "action" | "section"

/**
 * Pinned tool as stored; the label is shown while the tool is not on the page.
 */
type PinnedToolData = {
  id: ToolId,
  label: string,
  kind: ToolKind,
}

/**
 * Tool present on the current page.
 */
type PageToolData = PinnedToolData & {
  ownerId: string,
  isDisabled: boolean,
  onRun: () => void,
}

/**
 * Tools present on the current page.
 */
type PageToolsData = Partial<Record<ToolId, PageToolData>>

/**
 * Pinned tool as shown in the pinned bar.
 */
type PinnedToolUIData = PinnedToolData & {
  isAvailable: boolean,
}

/**
 * Pinned tools of each UI mode, in the order they were pinned.
 */
type PinnedToolsData = Partial<Record<UIMode, PinnedToolData[]>>

/**
 * Collapse flags that differ from the defaults.
 */
type CollapsedSectionsData = Partial<Record<UICollapseKey, boolean>>

/**
 * UI preferences kept between launches, per user.
 */
type UIPreferencesData = {
  collapsedSections: CollapsedSectionsData,
  pinnedTools: PinnedToolsData,
  panelHeight?: number,
}

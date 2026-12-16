/**
 * Slice 9 property views: regular border inputs or the visual editor.
 * @packageDocumentation
 */

const REGULAR_VIEW_ICON_PATH = "M1.5 3h9M1.5 6h9M1.5 9h9";
const EDITOR_VIEW_ICON_PATH = "M1.5 1.5h9v9h-9zM4.5 1.5v9M7.5 1.5v9M1.5 4.5h9M1.5 7.5h9";

/**
 * Views offered by the Slice 9 view switch.
 */
export const SLICE9_VIEW_OPTIONS: ViewSwitchOption[] = [
  { value: "regular", label: "Regular View", iconPath: REGULAR_VIEW_ICON_PATH },
  { value: "editor", label: "Editor View", iconPath: EDITOR_VIEW_ICON_PATH },
];

/**
 * Resolves the Slice 9 view from the editor flag kept in the UI state.
 * @param isEditorShown - Whether the visual editor is shown.
 * @returns The Slice 9 view.
 */
export function resolveSlice9View(isEditorShown: boolean): Slice9View {
  return isEditorShown ? "editor" : "regular";
}

/**
 * Checks whether a view is the Slice 9 visual editor.
 * @param view - View to check.
 * @returns True if the view is the visual editor.
 */
export function isSlice9EditorView(view: string): boolean {
  return view === "editor";
}

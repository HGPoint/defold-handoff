# Defold Handoff — Technical Documentation

This document is for people working on the plugin's code. For how to use the plugin, see the [User Guide](USER_GUIDE.md).

## Building and running

```sh
npm install
npm run build        # one build into dist/
npm run watch        # rebuild on every change
npm run watch:debug  # same, with readable (unminified) identifiers
npm run typecheck    # tsc
npm run lint         # eslint (TypeScript and Svelte)
npm run test         # vitest
npm run check        # typecheck + lint + test
```

The build (`esbuild.mjs`) writes two bundles to `dist/`: `plugin.js`, which runs in Figma's plugin sandbox, and `ui.html` with `app.js` and `app.css`, which runs in the plugin panel. `manifest.json` points Figma at both and declares the four modes as menu commands (`developer`, `designer`, `game-designer`, `maintenance`).

To try a build, open the Figma desktop app, choose **Plugins → Development → Import plugin from manifest…** and pick `manifest.json`.

Dependencies: [Svelte 5](https://github.com/sveltejs/svelte) for the UI (components use the legacy `export let` and slot syntax), [JSZip](https://github.com/Stuk/jszip) for archives, [ag-psd](https://github.com/Agamnentzar/ag-psd) for Photoshop files and [math-expression-evaluator](https://github.com/bugwheels94/math-expression-evaluator) for maths typed into number inputs.

## Architecture

```
Figma document ⇄ plugin.ts (sandbox) ⇄ postMessage ⇄ app.ts (Svelte UI)
                     │
                handoff/*  endpoints
                     │
                utilities/*  core logic and pipelines
```

- **`src/plugin.ts`** is the plugin entry point. It routes UI messages through a typed handler map (`UI_MESSAGE_HANDLERS`) to `on…` handlers, listens to Figma selection and document changes, and posts selection data back to the UI. Notifications (`figma.notify`) are shown here.
- **`src/app.ts`** mounts the Svelte app. The UI sends actions to the plugin and keeps its own state in `src/state/*` stores.
- **`src/handoff/*`** are the endpoints the plugin calls: thin imperative functions that combine utilities into one user action.
- **`src/utilities/*`** hold the logic. Pure modules (marked "pure" in their header and covered by `*.test.ts`) take and return data; shell modules talk to the Figma API.

### Pipelines

Most work runs through small, typed pipelines (types in `src/types/*Pipeline.d.ts`):

- **Transform pipelines** (`transformPipeline.ts`) turn layers into export data: optional resource extraction, `beforeTransform`, `transform`, `afterTransform`. Examples: `GUI_EXPORT_PIPELINE`, `GAME_COLLECTION_EXPORT_PIPELINE`, `ATLAS_EXPORT_PIPELINE`, the serialization pipelines and the Spine and PSD pipelines.
- **Update pipelines** (`updatePipeline.ts`) apply UI edits to layers: `ensureLayer`, `extractOriginalData`, `beforeUpdate`, `update`, `afterUpdate`. Examples: `GUI_UPDATE_PIPELINE`, `GAME_OBJECT_UPDATE_PIPELINE`, `ATLAS_UPDATE_PIPELINE`.
- **Variant pipelines** (`variantPipeline.ts`) run over the component variants a layer exports. Each switch waits 100 ms for Figma to catch up, so exports avoid switching the same variants more than once.

While a transform pipeline runs, `findMainFigmaComponent` caches main component lookups by instance id (`withMainComponentCache` in `figma.ts`). The cache is cleared after every variant switch and component swap, and dropped when the outermost pipeline ends.

### Jobs

Long-running actions started from the panel run as jobs, so the panel can show their progress and stay locked while they change the document.

- **Runner.** `createJobRunner` (`jobRunner.ts`) runs a task as a job and publishes the list of running jobs on every change. The plugin and the UI each have one (`idPrefix` `plugin` and `ui`). The job list logic is pure (`jobs.ts`).
- **Blocking.** Each job is defined by a label and a `blocking` flag. `PLUGIN_JOBS` at the top of `plugin.ts` lists the plugin's jobs: exports, the export check, copies, inference, override resets, template switching, atlas pull-outs, tidy-ups, slice 9 and Maintenance cleanups block; the page scan runs in the background. Property edits and the image requests the UI sends on its own are not jobs. A job is refused (`Wait for "…" to finish`) while a blocking job runs, and a blocking job is refused while any job runs. While a blocking job runs, selection refreshes are put off and run once at the end.
- **Presentation handshake.** The plugin code and the UI share one thread, so heavy work would run before the panel paints the job. A job's task therefore starts only once the job is on screen: the plugin sends `jobsChanged` with a revision, the UI applies it, waits for a paint (`uiPaint.ts`) and answers `jobsPresented`; `jobPresentation.ts` resolves the wait, or after 500 ms if the panel is hidden or busy. Finishing works the same way in reverse: a job's result comes back only once the panel no longer shows it, so the work that follows (selection refresh, notifications, downloads) can't freeze a stale overlay or progress bar on screen. The UI's own jobs (packing downloads) wait for paints the same way; they only prepare the files (`prepare…Downloads` in `resources.ts`), and the browser download starts after the job is gone. They block too, as the second half of an export: exports hand their result to the UI before their plugin job finishes (`runJobWithResult` in `plugin.ts`), so the overlay goes from "Exporting …" to "Packing …" without disappearing in between.
- **Progress.** A task receives a `reportProgress` callback. Await it: a shown update waits for a paint, and updates are published at most every 100 ms (plus every step change and the finish). Bundle export reports its stages; the page scan and leftover cleanup count layers. Other jobs show a moving bar, which only moves while the task waits on Figma. To add progress to a task, give it an optional `reportProgress: JobProgressReporter = ignoreJobProgress` parameter and pass the reporter in from `JOB_RUNNER.run`.
- **Panel.** `JobBlocker` covers the panel for blocking jobs and `JobList` lists background jobs at the bottom; both use `JobProgress`. While blocked, `App` makes the controls and pages `inert`, so neither clicks nor the keyboard reach them.

### Pinned tools and UI preferences

- **Tools.** `ActionTool` is an action button and `Tool` wraps a section; both take `pinnable` (on by default, off for buttons that clear settings) and render `ToolPin`, which registers the tool in the `pageTools` store while it is on the page. `PinnedTools` shows the pinned tools of the current mode and runs them through that store: an action is sent, a section is opened and scrolled to (`sectionReveal.ts`). `Actions` keeps its buttons mounted while collapsed, so pinned ones keep working.
- **Limit.** `PINNED_TOOLS_LIMIT` tools per mode. Pins store the tool's id, label and kind, so a tool that is not on the page can still be shown, dimmed.
- **Preferences.** Pins, collapse flags and the panel height are kept per user in Figma's client storage (`uiPreferenceStorage.ts`). The plugin sends `uiPreferencesLoaded` before the first selection; `PreferenceSignals` sends `saveUIPreferences` on every change. Only collapse flags that differ from `config.json` are saved, so changed defaults still apply.

### Scroll position

`PluginSignals` captures the panel's scroll position before it applies a selection of other layers and restores it after the page updates (`pageScrollKeeper.ts`). Positions are kept per page kind (GUI node, atlas, section…), not per layer, until the plugin closes. A position is the section at the top and how far it is scrolled past, so it survives rows that only some layers have. Data updates of the same layers never scroll.

### Plugin data

Settings are stored on layers as Figma plugin data (`defoldGUINode`, `defoldGameObject`, `defoldAtlas`, `defoldSection`, `defoldSprite`, `defoldSlice9`, `defoldSlice9Trim`, `defoldTemplateExport`; project settings in `defoldProject`). The stored objects stay flat, because saved files and UI bindings depend on their shape. Instance overrides of GUI data are mirrored to document-level keys (`defoldGUINodeOverride-…`) so Figma resets can be undone (`guiOverrides.ts`).

## Source layout

### Entry points

- `src/app.ts`: UI entry point; mounts the Svelte app.
- `src/plugin.ts`: plugin entry point; routes UI messages and Figma events to the endpoints.

### Endpoints (`src/handoff`)

- `atlas.ts`: creating, editing, sorting, tidying and exporting atlases.
- `bundle.ts`: exporting GUI, game collections and atlases together.
- `gameCollection.ts`: editing, fixing and exporting game collections.
- `gui.ts`: editing, fixing, resizing and exporting GUI nodes.
- `project.ts`: screen size, scales, paths and font settings.
- `psd.ts`: exporting GUI as Photoshop files.
- `section.ts`: section settings and atlas arrangement.
- `spine.ts`: exporting GUI as Spine skeletons.

### Utilities (`src/utilities`)

**Atlases and sprites**

- `atlas.ts`: atlas and sprite layer operations, plus the atlas pipelines.
- `atlasConversion.ts`: converts atlas and sprite layers into Defold properties.
- `atlasExport.ts`: exports atlas layers with their sprite images.
- `atlasExtraction.ts`: pulls a new atlas out of GUI layers (Extract Atlas, Clone With Atlas, Dynamic Atlas).
- `atlasExtractionPlan.ts`: pure helpers for pull-outs: graphic keys, grouping, naming and messages.
- `atlasPacking.ts`: packs sprites into compact atlas layouts.
- `atlasProcessing.ts`: combines and deduplicates exported atlases.
- `atlasSerialization.ts`: writes Defold `.atlas` files.
- `atlasSprite.ts`: sprite settings, renaming, resizing and tidying.
- `atlasUpdate.ts`: update pipeline stages for atlas layers.
- `sprite.ts`: collects the sprites used by exported layers.
- `spriteName.ts`, `spriteSettings.ts`: pure helpers for sprite names and settings.
- `spriteRename.ts`: renames sprite instances after their sprites.
- `spriteRender.ts`: renders sprite images (text sprites in the text's own space).
- `spriteTransformNotice.ts`: notification texts about sprites flipped or rotated on their atlas page.
- `textSprite.ts`: text layers exported as images in the shared text atlas.
- `texture.ts`: collects the textures used by exported layers.

**GUI**

- `gui.ts`: GUI node helpers, plus the GUI pipelines.
- `guiBackground.ts`: moves semi-transparent container fills into background nodes, after collapsing and id clean-up.
- `guiCollapse.ts`: merges children that exactly cover their parent into it on export.
- `guiConversion.ts`: converts layers into Defold GUI and GUI node properties.
- `guiCopyPlacement.ts`: works out where a copied GUI node sat in its parent, so it can be pasted back in place.
- `guiExport.ts`: exports layers as GUI data.
- `guiOverrides.ts`: instance overrides of GUI data, mirrored to the document.
- `guiProcessing.ts`: pre- and post-processing of GUI data around export, and Spine and PSD post-processing.
- `guiResources.ts`: collects a GUI's textures, fonts and Spine scenes in one walk, switching each instance's export variants once.
- `guiSerialization.ts`: writes Defold `.gui` files.
- `guiUpdate.ts`: update pipeline stages for GUI node layers.
- `scheme.ts`: the Lua table of node ids (Copy Node Ids).
- `templateExport.ts`: tracks written template files and switches them to references.
- `templateReplacement.ts`: pure helpers for templates and Replace with Template.

**Game collections**

- `gameCollection.ts`: game object and collection helpers, plus the game collection pipelines.
- `gameCollectionConversion.ts`: converts layers into game collection and game object properties.
- `gameCollectionExport.ts`: exports layers as game collections.
- `gameCollectionProcessing.ts`: pre- and post-processing of game collections.
- `gameCollectionSerialization.ts`: writes Defold `.collection` files.
- `gameCollectionUpdate.ts`: update pipeline stages for game object layers.

**Spine and PSD**

- `spine.ts`, `spineConversion.ts`, `spineExport.ts`, `spineSerialization.ts`: GUI nodes to Spine bones, slots, skins and JSON.
- `spineResource.ts`: Spine scenes that replace GUI nodes.
- `spineTransform.ts`: moves attachments onto the root bone while keeping where they are drawn.
- `psd.ts`, `psdConversion.ts`, `psdExport.ts`, `psdSerialization.ts`: GUI nodes to Photoshop layers.
- `psdLayerStyle.ts`, `psdText.ts`: Figma shadows, text strokes and text layers to Photoshop layer styles and text layers (editable PSD export).

**Slice 9**

- `slice9.ts`: Slice 9 layers and their placeholders.
- `slice9Cells.ts`: pure layout of the nine service frames.
- `slice9Scale.ts`: tells border changes from placeholder scale changes.
- `slice9Trim.ts`: pure image helpers for Slice 9 Trim.
- `slice9TrimLayer.ts`: Slice 9 Trim actions on layers.
- `slice9View.ts`: regular view or visual editor.

**Transforms and positions**

- `transform.ts`: 2D affine transforms of Figma layers (y-down) and their Defold equivalents.
- `nodeTransform.ts`: node transforms in Defold space (y-up): local and world matrices, decomposition and bounds.
- `pivot.ts`, `pivotDirection.ts`: positions relative to pivots and export parents.
- `targetScale.ts`: pure helpers for exporting at a target scale.

**Figma, data and selection**

- `figma.ts`: layer checks, properties and plugin data storage. Groups and slots never become nodes; `resolveExportChildren` replaces them with their content.
- `opacity.ts`: layer opacity on export, including that of groups, slots and skipped layers.
- `data.ts`: plugin data checks shared by GUI and game objects.
- `defaults.ts`: default Defold values from the configuration.
- `document.ts`: reacts to the local user's Figma document changes (renames, scaling, slice 9 refreshes); other users' changes are left to their own plugin.
- `exportCopies.ts`, `exportVariantCopies.ts`: temporary copies for exports that must leave the document unchanged.
- `exportVariantPlan.ts`: which variants a node exports.
- `inference.ts`: infers Defold properties from Figma layers.
- `layer.ts`: layer helpers shared by GUI, game objects and atlases, including editing locked layers and matching edits from the panel to the selected layers by id.
- `layerClone.ts`: Clone With Atlas.
- `layerOrder.ts`: reorders children in the layers panel.
- `context.ts`: section context: GUI layers, materials and naming settings.
- `sectionArrangement.ts`, `sectionLayout.ts`: arranging atlases inside sections.
- `selection.ts`: selection data for the plugin and the UI.
- `uniqueId.ts`: unique ids for exported nodes and game objects, and unique file names in export archives.
- `projectSettings.ts`: project settings used by the export core.
- `path.ts`: resource paths and file names from the project configuration.
- `font.ts`: fonts used by exported text (`collectLayerFontData`).

**Export check**

- `exportCheck.ts`: finds what an export would lose or change. Runs for Check Before Export and inside the GUI, collection and bundle export jobs; it only reads.

**Maintenance Mode**

- `maintenance.ts`: pure labels, values and scan findings.
- `maintenanceScan.ts`: inspecting plugin data, scanning for leftovers and removing data.

**Jobs**

- `jobs.ts`: pure job list changes, conflicts, progress and formatting.
- `jobRunner.ts`: the job runner, shared by the plugin and the UI.
- `jobPresentation.ts`: plugin-side wait for the UI to paint a job list.

**Pipelines and serialization**

- `transformPipeline.ts`, `updatePipeline.ts`, `variantPipeline.ts`: the pipeline runners.
- `dataSerialization.ts`: properties in Defold's text format.
- `defold.ts`: indenting, quoting and escaping for Defold's text format.

**UI helpers**

- `ui.ts`: messaging between the panel and the plugin, plugin version, ids and selection checks.
- `uiMode.ts`: mode checks, shared by the plugin and the UI.
- `imageCanvas.ts`: PNG bytes to RGBA pixels and back, using a canvas.
- `overrideValue.ts`: display and copy helpers for override values.
- `tips.ts`, `tooltip.ts`: property tips and the shared tooltip.
- `tools.ts`: pinned tools and the tools on the page.
- `sectionReveal.ts`: scrolls to a section and follows it while its content loads (`elementFollowing.ts`).
- `pageScroll.ts`, `pageScrollKeeper.ts`: the scroll position of each page kind.
- `selectionSummary.ts`: the selected layer's name and kind for the top bar.
- `panelHeight.ts`: limits of the panel height; the plugin applies them to the visible canvas (`resolveExpandedPanelSize`).
- `uiPreferences.ts`, `uiPreferenceStorage.ts`: UI preferences kept between launches.
- `uiPaint.ts`: waits until store changes are painted.
- `clipboard.ts`, `download.ts`, `resources.ts`, `archive.ts`, `blob.ts`: clipboard, downloads and zipping.

**General helpers**

- `array.ts`, `color.ts`, `delay.ts`, `error.ts`, `evaluation.ts`, `math.ts`, `nameComparison.ts`, `objectProperties.ts`, `text.ts`.

### UI state (`src/state`)

Svelte stores: `selection` (current Figma selection), `ui` (panel state such as collapsed groups), `clipboard`, `image`, `exportCheck` (the open report), `maintenance`, `slice9Trim`, `tooltip`, `pinnedTools`, `pageTools` (pinnable tools on the current page), `savedPreferences`, `panelHeight`, `pluginJobs` (jobs running in the plugin) and `uiJobs` (jobs running in the UI).

### Components (`src/components`)

One folder per Svelte component, each with an `index.ts` re-export. Pages are named by mode and selection (`DeveloperGUINodePage`, `GameDesignerAtlasesPage`, `MaintenanceLayerPage`…).

Property rows share the `Property` shell: it renders the label (with the optional tip), the row container and the Restore button for overridden values, and passes `id` and `isOverridden` to the widget in its slot. `NumberProperty`, `TextProperty`, `ToggleProperty`, `OptionsProperty`, `InfoProperty`, `TransformationProperty`, `LayerPositionProperty` and `ScaleProperty` use it. Properties with an Apply button (`Transformation`, `Scale`, `Sides`) edit a copy and change the value only on Apply.

### Configuration and types

- `src/config/config.json`: default values, described by `config.schema.json`.
- `src/config/tips.json`: property tip texts, by dotted key (`project.targetScale`).
- `src/config/constants.ts`: constants used by more than one module. It imports nothing, so both bundles can use it.
- `src/types/*.d.ts`: every type, as a global. Modules never declare or import types.

## Conventions

- **Functional core, imperative shell.** Keep logic in pure functions; push Figma calls, state changes and I/O to the edges.
- **Small, composable functions** with full, unabbreviated names (`index`, not `i`).
- **No nested calls.** Name intermediate results instead of passing a call as an argument (trivial built-ins and constructors are fine).
- **Message handlers** are named `on<MessageName>` and are the boundary between receiving a message and the core logic.
- **Few early returns.** Use guard clauses only for real preconditions; prefer one final return.
- **Declarations first.** Constants and shared variables come before functions; related functions sit together, helpers above the functions that use them.
- **Types** live only in `src/types/*.d.ts` as globals. A type derived from a runtime file uses a type-level import, e.g. `keyof typeof import("config/tips.json")`. Test fixture types stay in their tests.
- **Constants** used by more than one module go to `src/config/constants.ts`. Pipelines and `PROJECT_CONFIG` stay in their modules.
- **Comments** are minimal TSDoc: a one-line summary, a `@param` for every parameter, `@returns` for every non-void function, and a `@packageDocumentation` header in every file.
- **UI labels** use Title Case and say what happens ("Re-read from Figma", "Clear GUI Settings"). Long explanations go into tips, not labels.

## Key behaviors

### Transforms

Each layer's local transform is `inverse(parentTransform) · layer.absoluteTransform`, where the parent is the nearest exported ancestor (a slice 9 node uses its placeholder). The matrix is split into a rotation and a flip: an unmirrored layer gets scale (1, 1); a mirrored one flips the axis that gives the smaller rotation. The exported root is always its own reference frame, so its own rotation and flips are dropped.

Spine bones and PSD layers use the same transforms: bones carry each node's rotation and scale (flips included), and PSD layers are placed through the whole parent chain.

### Rendered images

Figma exports a layer with its own rotation and flips, while the Defold node carries them as rotation and scale. So:

- Atlas sprites are exported exactly as they look on the atlas page. A sprite component with its own flip or rotation looks different in its instances, so exports warn about it and **Tidy Up Atlas** moves it to the sprite's children, which keeps the sprite's look and makes instances match. Create Atlas, Add Sprites and Extract Atlas wrap flipped or rotated layers in a straight frame, so new sprites never have one.
- Text sprites have no stored image; a flipped or rotated text is rendered from a straight temporary copy.

### Target scale

Exports multiply positions, sizes and Slice 9 borders by Target Scale ÷ Design Scale. Text and labels grow through their scale; depth (z) is not scaled. Atlas images are exported at the same ratio, so size modes stay as they are. Spine and PSD exports stay in design units.

### Slice 9

Slice 9 is drawn in Figma with a placeholder frame (`…-slice9Placeholder`) holding nine service frames around the hidden sprite instance. The placeholder carries the node's position, size, rotation and flips. A node with Slice 9 borders is always in manual size mode: edits store it, the panel shows it, and exports write it even if an older automatic mode is still stored (`applySlice9SizeMode`).

## Tests

Pure modules have `*.test.ts` files next to them (Vitest, jsdom environment). Code that needs Figma layers is not unit tested; check it in Figma.

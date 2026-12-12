# Defold Handoff — User Guide

## What Defold Handoff does

Defold Handoff turns Figma designs into files the Defold game engine can open: GUI scenes, game collections and sprite atlases. You keep designing in Figma as usual; the plugin reads your frames and layers and exports them with Defold's own properties already set.

The plugin has four modes. Each one shows only the settings and buttons that person needs.

| Mode | Who it's for | What you do there |
| --- | --- | --- |
| GUI Developer Mode | Whoever prepares GUI for the game (usually a developer or technical artist) | Set every Defold GUI property, configure the project, export GUI files, atlases and bundles, copy GUI into Defold |
| GUI Designer Mode | UI designers | Adjust scale, edit Slice 9 visually, build atlases, export GUI as Spine or PSD |
| Game Designer Mode | Level and game designers | Turn layouts into Defold game objects and collections, control depth, export collections and atlases |
| Maintenance Mode | Whoever looks after the file | See the plugin data on any layer, review overrides, and clean up leftover or conflicting data |

The first three modes share the same atlas tools. Settings you make in one mode are saved in the Figma file and stay there when someone else opens it in another mode.

## Getting started

Open a Figma design file, then choose **Plugins → Defold Handoff** and pick a mode. The plugin panel opens on the right; its top bar shows the plugin version and a **Collapse** button that shrinks the panel to a thin strip so it stays out of your way. Click **Expand** to bring it back.

### The panel follows your selection

There is no menu to navigate. The panel changes to match whatever you select on the canvas:

| You select | The panel shows |
| --- | --- |
| Nothing (GUI Developer Mode only) | Project settings |
| One frame, component, instance, text or rectangle | That element's GUI node (or game object) settings and tools |
| Several of those | Settings you can change for all of them at once, plus export buttons |
| An atlas | Atlas settings and tools |
| A Figma section | Section settings that apply to everything inside it |
| Other layers (images, vectors) | Buttons to turn them into an atlas |

Each group of settings has a header you can click to fold it away. The plugin remembers which groups you folded.

### Changes save as you type

Every setting is applied to the Figma file the moment you change it; there is no Save button. A short notice at the bottom of Figma confirms each action, such as "Atlas created" or "GUI exported".

### Component instances

Settings on a main component are inherited by all its instances. If you change a setting on one instance, only that instance changes. A small restore button appears next to any setting that differs from the main component; hover it to see the main component's value, click it to go back to it.

## Project settings

Set these once per Figma file, before the first export. Open GUI Developer Mode and click an empty spot on the canvas so nothing is selected; the panel shows the project settings. They are saved in the Figma file and used by every mode.

| Setting | What it controls | Default |
| --- | --- | --- |
| Screen Size | The game's screen in pixels at the target scale. Used by **Resize to Screen** and to place on-screen elements | 1136 × 640 |
| Design Scale | The scale the Figma design is drawn at, for example 1 for @1x or 3 for @3x | 1 |
| Target Scale | The scale the game runs at. Exports multiply positions and sizes by Target Scale ÷ Design Scale (shown as **Export Ratio**) | 1 |
| Assets Path | The top folder exported files go into, matching your Defold project | assets |
| Atlases / Images / Fonts / Spines Path | Sub-folders for each kind of file inside the assets folder | atlases, images, fonts, spines |
| Font Size | The size your Defold fonts are made at. Text in Figma is scaled relative to it, so a 48 px Figma text with a 24 px project font exports at 2× scale | — |
| Outline Ratio | How thick a text outline is compared with the font size | — |
| Font Families | The fonts the game uses. Click **Add Font** for each one; they appear in the Font dropdown of text nodes | — |
| Skip Prefix | A name prefix. Any layer whose name starts with it is left out of the export, but its children are kept | skip\_ |
| Shorter Files (Omit Defaults) | Leaves out settings that equal Defold's defaults, so exported files are shorter | Off |

When the two scales differ, GUI, collection and clipboard exports are scaled by the ratio:

- Positions and sizes are multiplied. Depth (z) is not.
- Text and labels grow through their scale, so font sizes keep working.
- Atlas images keep their design size. Nodes and sprites that would take their size from the image switch to a manual size, so they still come out at the right size.
- Slice 9 borders are not changed, because they count pixels of the image.
- Exports to Spine and PSD stay in design units.

Screen Size is in target units, so for a 1136 × 640 design drawn at 1x and a 2x target, set it to 2272 × 1280. **Resize to Screen** sizes frames in design units.

**Purge Unused Plugin Data** cleans up leftover settings from component instances that have since been deleted. Run it occasionally on large, long-lived files; it does not touch anything you can see.

## Atlases

An atlas is a sheet of images (sprites) the game loads together. In Figma, an atlas is a component set on a checkered background; each sprite is one component inside it. You use sprites in your designs by placing instances of those components, and the plugin then knows which atlas and image each element uses.

### Create an atlas

1. Select the images, icons or vector layers you want as sprites.
2. Click **Create Atlas**. The plugin turns each layer into a sprite and groups them into a new atlas, which it then selects.
3. Rename the atlas layer; its name becomes the atlas file name in Defold.
4. Drag instances of the sprites into your screens.

A sprite instance you paste, drop from the assets panel or duplicate is named after its sprite (for example `button_bg`) instead of after the atlas, while the plugin is running. Instances you renamed yourself keep their names.

To add more sprites later, select the atlas together with the new layers and click **Add Sprites to Atlas**.

### Trim a layer for Slice 9

A Slice 9 image only needs its corners, its edges and a sliver of its middle: Defold stretches the rest. **Slice 9 Trim** cuts any layer (a vector shape, group, image or frame) down to that, so it takes less space in the atlas. It doesn't need an atlas and doesn't change the original.

1. Select the layer and open the **Slice 9 Trim** section (closed by default; it's on layer, GUI node and game object pages).
2. The borders are filled in from the layer's Slice 9, or detected automatically: the plugin finds the longest run of columns and rows that repeat exactly, pixel for pixel, and keeps everything around it. Adjust them, or click **Detect Borders** to detect them again.
3. **Cut Horizontally** and **Cut Vertically** choose which middle is removed: the middle columns (narrower copy) and the middle rows (shorter copy). Both are on by default. **Middle Size** is how many pixels of the stretchy middle are kept (2 by default). The preview, which shows the original with the parts to be cut striped, and **Size** (e.g. `300×80 → 50×50`) update as you type.
4. Click **Create Trimmed Copy**. An image layer named `<name>_9s` appears next to the original, rendered at 2× so it stays sharp.

The trimmed copy remembers its borders. Turn it into a sprite with **Create Atlas** as usual; when you then select an instance of that sprite whose Slice 9 is still empty, **Use Trimmed Slice 9** fills in the same borders.

### Pull an atlas out of a GUI component or game object

Select any GUI node or game object and click **Pull Out Atlas** in the tools. Everything it draws ends up in one new atlas placed next to it. The GUI itself is not changed: it keeps using its current sprites and graphics.

- **Sprites it already uses** are copied from their atlases into the new atlas, with their sprite settings. The original atlases stay as they are. Sprites inside slice 9 placeholders and masked content are copied too.
- **Graphics** become new sprites.


- **What you select:** a frame or component (its whole content), a component instance (what it shows: its main component, only the variant in use, and any instances swapped inside it), or a single graphic such as a vector, group or image rectangle. Only sprites the selection actually shows are moved; other variants and sprites swapped away are left out.
- **What counts as a graphic:** vectors and shapes; groups made only of shapes (one sprite per group); rectangles with an image or gradient fill, a stroke, an effect or rounded corners; frame backgrounds that aren't a plain square colour; and masked content without auto layout (flattened into one sprite).
- **Nested components** are followed into their main components, so their graphics end up in the atlas too. Library components are skipped.
- **Hidden layers** (disabled nodes) and everything inside them are left out, so the atlas holds only what is shown. Layers named with the skip prefix keep the prefix, and graphics inside them are pulled out too.
- Identical graphics share one sprite. The atlas is named after the selection, placed next to it and packed by size. One **Ctrl+Z** undoes everything.

Text, plain square colour boxes and slices stay as they are. The notification says how many sprites were made, how many were copied from other atlases and what was skipped. To export a GUI that uses such an atlas without changing the file, use **Export Bundle (Vectors as Sprites)**.

### Clone a GUI component or game object with its own atlas

Select GUI nodes or game objects and click **Clone With Atlas** to make standalone copies that no longer depend on the originals:

- Each clone is placed to the right of its original and keeps its name and settings. Rename it yourself if you need to.
- Every component instance inside the clone is detached, so later edits to those components don't reach it. Sprite instances stay instances.
- One new atlas is pulled out of the clones, the same way as **Pull Out Atlas** does it, and the clones are switched to it. The atlas is placed next to the clones and named like a pulled-out atlas, which can be the same name as the clone.
- The originals and their atlases are not changed. One **Ctrl+Z** undoes everything.

For a normal copy that keeps its components and atlases, copy and paste the layer in Figma.

### Keep atlases tidy

| Button | What it does |
| --- | --- |
| Tidy Up Atlas | Repairs sprite names, locks sprite contents so they aren't moved by accident, and trims each sprite to its visible area |
| Sort Sprites by Size | Packs sprites as tightly as possible, biggest first, and shrinks the atlas to fit |
| Sort Sprites by Name | Lays sprites out in rows in name order, keeping the atlas width |
| Fit Atlas | Resizes the atlas to fit its sprites, without moving them |
| Copy Atlas | Makes a duplicate atlas next to the original |
| Mark as Atlas | Turns a selected component set back into an atlas, for example after its atlas settings were removed |
| Unmark as Atlas | Removes the atlas settings. The layers stay; the component set is just no longer treated as an atlas |

With one atlas selected, the panel also shows how many sprites it holds.

### Edit a single sprite

Select a sprite inside an atlas to open the sprite page.

| Setting | What it does |
| --- | --- |
| Name | Renames the sprite. A name another sprite of the same atlas already uses is ignored, and commas and `=` are removed |
| Size | Resizes the sprite. With **Keep Proportions** on, changing one side changes the other; the atlas grows to fit (use **Sort Atlas** to repack) |
| Alias | Exports the sprite under this name instead. GUI textures and game object animations that use the sprite refer to the alias too |
| Don't Export | Leaves the sprite out of exported atlases. Nodes using it are still exported as they are |
| Theme | A free text label (for example `dark`) to help manage themed sprites. It is kept in Figma and not exported yet |
| Tidy Up Sprite | What **Tidy Up Atlas** does, for the selected sprites only |

With several sprites selected you can set **Don't Export** and **Theme** for all of them at once, and fix them together.

### Export atlases

In GUI Developer and Game Designer modes, select one or more atlases (or a section holding them) and click **Export Atlas**. You get a zip with the Defold `.atlas` file and the sprite images, already in the folders set in the project settings.

**Export Sprites at Scale** (GUI Developer Mode) exports only the images, one folder per atlas, at the scale you enter: 2 for double size, 0.5 for half.

Atlas settings in GUI Developer Mode:

- **Atlas File Extension**: the file type written instead of `.atlas`, if your project needs another.
- **Leave Out of Bundles**: the atlas is not packed into bundle exports or **Export Used Atlases**. Use it for shared atlases that already exist in the game. This setting is available in every mode, and you can set it for several selected atlases at once, or for a whole section from the section page.

### Group atlases with sections

Put atlases inside a Figma section, select the section, and set how they export together (GUI Developer Mode):

- **Always Export Together**: whenever one atlas from the section is exported, all of them are.
- **Combine into One Atlas Named**: merges every atlas in the section into a single atlas with the name you type.
- **Atlas File Extension** and **Leave Out of Bundles**: as above, for every atlas in the section.

**Clear Section Settings** clears these settings. Section settings for GUI (layers and name prefixes) are covered in the next part.

To tidy the atlases inside a section (any mode, one or several sections selected):

- **Sort Atlases by Name** packs the atlases as tightly as possible while keeping name order: each atlas goes to the highest free spot, so smaller atlases fill the gaps beside bigger ones. Numbers sort by value, so `icons2` comes before `icons10`.
- **Pack Atlases Tightly** packs them as tightly as possible, biggest first, regardless of their names. Use it when the section should take up the least space.

Both leave 100 px around and between atlases, and resize the section to fit. Other layers in the section aren't moved, but the section never shrinks over them.

Tip: a Figma **slice** placed inside a GUI frame is exported as a plain image, in an atlas named after the slice's parent. It is a quick way to export a piece of a design without building a sprite.

## GUI Developer Mode

In this mode a top-level frame or component is a whole GUI scene, one `.gui` file in Defold. Everything inside it becomes a GUI node: frames, components, instances and rectangles become box nodes, and text layers become text nodes. Groups don't become nodes; their contents are placed as if the group weren't there. The plugin reads position, size, rotation, color, opacity, sprites and text styling straight from Figma, so you rarely need to set them by hand.

### Node properties

Select one element to see its Defold properties. Most are filled in automatically; change them only when the game needs something Figma can't express.

| Property | What it means in the game |
| --- | --- |
| Id | The node's name, which developers use in code. Defaults to the layer name |
| Scale | Shrinks or enlarges the node without changing its size in Figma |
| Size Mode | Automatic: the node takes the sprite's own size. Manual: it keeps the size from Figma |
| Enabled / Visible | Whether the node starts switched on, and whether it is drawn |
| Export as Sprite | For text: exports an image of the text, exactly as drawn in Figma, instead of live text. The image goes into the shared `text_layers` atlas and the node becomes a box showing it. Use it for decorative text that never changes. Also available in GUI Designer Mode |
| Font | Which of the project's fonts a text node uses (not used when the text is exported as a sprite). **Text Scale** below it shows how much the text is scaled |
| Slice 9 | Border widths that stay unstretched when the node is resized (left, top, right, bottom) |
| Slice 9 Editor | Shows the visual Slice 9 editor from GUI Designer Mode under the Slice 9 fields. Off by default; it stays on for the rest of the session once turned on |
| Inherit Alpha | Whether the node fades together with its parent |
| Layer | The draw layer, from the list set on the section (see below) |
| Blend Mode | How the node mixes with what's behind it: alpha, add, multiply or screen |
| Pivot | The node's anchor point for positioning and rotation |
| X / Y Anchor | Which screen edge the node sticks to when the screen size changes |
| Adjust Mode | How the node reacts to other screen proportions: fit, zoom or stretch |
| Clipping Mode / Inverted | Use the node as a mask for its children |

**Material** is shown but can't be changed yet.

### Export settings

Under **Export Settings** you decide how an element is exported, not how it looks. Several of these can be set for many selected elements at once.

| Setting | Effect |
| --- | --- |
| Don't Export | The element and everything inside it are left out |
| Skip Node, Keep Children | The element itself is left out, but its children are kept and moved up to its parent. Same as starting the layer name with the skip prefix |
| On Screen | The element is placed where it sits on the game screen, rather than relative to its frame's centre |
| Keep as Separate Node | Keeps the element as its own node. Normally, a node that exactly overlaps its parent and adds nothing is merged into it to keep the scene lean: a sprite into a frame without its own image, or a text into an invisible frame of the same size when the text is the frame's bottom layer (the frame takes the text's alignment) |
| Export Once (Duplicated in Code) | For component instances: when the same component appears many times with the same settings, only the first is exported. Use it for list items or icons the game duplicates in code |
| Also Export Variants | For component instances: also exports other variants of the component inside this node. Type pairs separated by commas, e.g. `Status=Multiple,Status=Disabled` |
| Export as Template | Exports this component as its own reusable `.gui` template file, with the **Template Name** and **Template Path** you set, and places a reference to it |
| Attach Script | Attaches a GUI script with the given **Script Name** and **Script Path** |
| Save to Folder | The folder the exported file is saved in |
| Add Wrapper Node | Puts the node inside an extra invisible container, with the **Wrapper Padding** you set around it |
| Replace with Template | Exports a reference to an existing template file (**Replacement Name** and **Replacement Path**) instead of the element's contents. While **Export as Template** is on, the replacement name and path follow the template's own, so switching later needs no typing |
| Replace with Spine | Exports a Spine animation in its place, with the **Spine Scene Name**, **Spine Scene Path**, default animation and skin you set |

### Tools

| Button | What it does |
| --- | --- |
| Re-read from Figma | Re-reads the selected elements from Figma and fills in their Defold properties. Run it after big design changes |
| Re-read Text Style | Re-reads a text layer's font, size, color, outline and shadow |
| Resize to Screen | Resizes a frame or component to the project's screen size |
| Force Children on Screen | Turns on **On Screen** for every direct child |
| Fit to Parent / Fit Parent to This | Makes the element and its parent the same size, in either direction. Shown only when it applies |
| Refresh Slice 9 | Rebuilds the Slice 9 preview after you've edited the sprite |
| Pull Sprite Name from Atlas | Renames the selected sprite instance (or its Slice 9 placeholder) after its sprite in the atlas. Shown only when the names differ; works on several selected nodes too |
| Reset to Main Component | Throws away this instance's own settings so it follows the main component again |
| Clear GUI Settings | Removes all plugin settings from the element |

### Export and copy

| Button | You get |
| --- | --- |
| Export GUI | A `.gui` file, or a zip when several scenes are selected |
| Export Used Atlases | Only the atlases this GUI uses |
| Export Bundle | A zip with the GUI plus every atlas and image it uses, in project folders, ready to drop into the Defold project |
| Export Bundle (Used Sprites Only) | The same, but each atlas holds only the sprites this GUI actually uses |
| Export Bundle (Vectors as Sprites) | Like Export Bundle, but with a single atlas, named after the exported node, made just for this export: every shown sprite moves to it, and vectors, shapes, image rectangles and frame backgrounds become its sprites. No other atlas is exported. Nodes that export their variants get the sprites of every exported variant in that atlas too. It works like **Pull Out Atlas** on a temporary copy, so the Figma file is not changed. Graphics inside nested components are converted only if you pulled them out of the component before |
| Copy GUI | The selected node and its children on the clipboard, to paste into an open Defold GUI (see "Pasting into Defold") |
| Export Bundle (Skip Templates) | Like Export Bundle, but no template files are written; template nodes reference the files the game already has |
| Copy Node Ids (Lua) | A short Lua table listing the node ids, for developers to paste into a script |

**Custom Export**, below the export buttons, lets you pick the options yourself: include atlases or not, used sprites only, vectors as sprites, inline templates (templates become part of each GUI), write template files or not, and all text as sprites. Click **Export Bundle with These Options**. The choices are remembered until the plugin is closed. Game Designer Mode has the same section without the template and text options.

#### After a template is exported

Once a template file is in the game, you usually don't need to export it again. The plugin helps with that, but never switches anything by itself:

- **Last Exported**, under the template settings, shows when an export last wrote the template file.
- When an export writes template files, its notification offers **Switch to Replace with Template**. One click turns those templates into references to their files.
- **Switch to Replace with Template** is also in the Tools of a selected template.

To export the template again later, turn **Replace with Template** off and **Export as Template** on.

If Figma blocks the clipboard, a text box opens with the copied content. Click **Copy** there, then **Close**.

### Section settings for GUI

Select the Figma section your screens sit in to set:

- **Layers**: the draw layers the game uses. Click **Add Layer** for each; they then appear in every node's Layer dropdown.
- **Plain Ids (No Instance Prefix)**: by default, nodes inside a component instance get the instance name in front of their id, e.g. `play_button_label`, so ids never clash. Turn this on to keep plain layer names.

## GUI Designer Mode

GUI Designer Mode is a lighter view of the same GUI for designers. It hides the technical settings and keeps the visual ones: scale, Slice 9, atlases and exports to animation and image tools. What you set here is the same data developers see in GUI Developer Mode.

### Scale

Select an element and change **Scale** to make it bigger or smaller in the game without resizing it in Figma. For text layers, **Text Scale** shows how much the text will be scaled relative to the project font size.

### Edit Slice 9 visually

Slice 9 lets one sprite stretch to any size (a button background, a panel) while its corners and edges stay crisp. Select an element that uses a sprite, and the panel shows the sprite with four guide lines.

1. Type the left, top, right and bottom border widths in pixels; the guides move as you type.
2. Or use a shortcut: **Horizontal Stretch** (stretch only the middle column), **Vertical Stretch** (only the middle row), **4-Way Stretch** (both). **Reset** sets all borders to zero.
3. Click **Apply**. The element on the canvas updates to show how it will stretch in the game.

If the element has no sprite, the editor shows "No texture". After changing the sprite itself, click **Refresh Slice 9** to rebuild the preview.

Slice 9 adds a helper layer named `…-slice9Placeholder` around the element on the canvas. Leave it in place; the plugin uses it and never exports it.

### Tools and exports

| Button | What it does |
| --- | --- |
| Re-read Text Style | Re-reads a text layer's font, size, color, outline and shadow |
| Refresh Slice 9 | Rebuilds the Slice 9 preview |
| Pull Sprite Name from Atlas | Renames the selected sprite instance after its sprite in the atlas |
| Export GUI as Spine | A Spine project plus its images, keeping the layout's nesting as bones. Use it to animate the screen in Spine |
| Export GUI as Spine Attachments | The same images, all attached to a single root bone, for adding to an existing Spine rig |
| Export GUI as PSD | A layered Photoshop file of the selected screen |

For these exports, text is turned into images so it looks exactly as in Figma.

The atlas tools work as described in "Atlases", except exporting, which is done from the other modes.

## Game Designer Mode

Game Designer Mode turns a Figma layout, such as a level, a map or a board, into a Defold collection of game objects. A top-level frame becomes one `.collection` file. Inside it, sprite instances become sprites, text layers become labels, and other frames become empty game objects that group their children.

### Object properties

| Property | What it means |
| --- | --- |
| Id | The object's name in the collection. Defaults to the layer name |
| Scale | Read from Figma; shown for reference |
| Blend Mode | How a sprite or label mixes with what's behind it |
| Size Mode | Automatic (sprite's own size) or manual (size from Figma), for sprites |
| Slice 9 | Unstretched border widths, for sprites |
| Slice 9 Editor | Shows the visual Slice 9 editor under the Slice 9 fields. Off by default |
| Export as Sprite | For text: exports a sprite with an image of the text from the shared `text_layers` atlas, instead of a label |
| Text Scale | How much a label's text is scaled, shown for reference |

### Export settings

| Setting | Effect |
| --- | --- |
| Don't Export | The object and everything inside it are left out |
| Skip Node, Keep Children | The object itself is left out; its children are kept |
| Wrap in Own Game Object | Wraps a sprite or label in its own game object, so it can be moved and scripted on its own |
| Depth Layer | A whole number that puts objects in front of or behind each other. Higher numbers are drawn on top |
| Auto Depth | Works out each object's depth from a formula you type in **Depth Formula** |
| Save to Folder | The folder the exported collection is saved in |

**Depth Formula** can use `x`, `y` and `z` (the object's position), `layer` (its Depth Layer) and `index` (its order among its siblings in Figma). For example, `layer*10+y*0.001` keeps layers apart and, within a layer, orders objects by their height on screen.

### Tools and exports

| Button | What it does |
| --- | --- |
| Re-read from Figma | Re-reads the selected objects from Figma |
| Re-read Text Style | Re-reads a label's text styling |
| Refresh Slice 9 | Rebuilds the Slice 9 preview |
| Pull Sprite Name from Atlas | Renames the selected sprite instances after their sprites in the atlas |
| Clear Game Object Settings | Removes all plugin settings from the selected objects |
| Export Collection | A `.collection` file, or a zip for several |
| Export Used Atlases | Only the atlases the collection uses |
| Export Bundle | A zip with the collection and every atlas and image it uses |
| Export Bundle (Used Sprites Only) | The same, but each atlas holds only the sprites the collection actually uses |
| Export Bundle (Vectors as Sprites) | The same, but with a single atlas generated for this export: every shown sprite moves to it, and the collection's vectors, shapes, image rectangles and frame backgrounds become its sprites. The Figma file is not changed |
| Copy Collection | The selected object on the clipboard, as Defold collection text |

Atlases are created and exported here the same way as in the other modes.

## Pasting into Defold

**Copy GUI** puts GUI nodes on the clipboard; a small companion extension for the Defold editor pastes them straight into a GUI file. A developer adds it to the Defold project once (the `defold_handoff_paste_prototext` folder), then runs **Project → Reload Editor Scripts**.

### Paste as a new GUI file

1. In Figma, select a frame and click **Copy GUI**.
2. In Defold's **Assets** panel, right-click the folder (or any file in it) where the new file should go.
3. Choose **Paste from Defold Handoff as a New GUI File**.

The extension never overwrites an existing file. If the name is taken, it adds a number, e.g. `menu_1.gui`.

### Paste into an existing GUI

1. In Figma, select the element and click **Copy GUI**.
2. In Defold, open the target `.gui` file and select the node that should hold the pasted nodes in the **Outline** panel.
3. Choose **Edit → Defold Handoff**. This tells the extension which file you're working in.
4. Right-click that node in the Outline and choose **Paste from Defold Handoff**.

A message then reports how many nodes were pasted and anything it had to adjust:

- If an id already exists in the file, the pasted node is renamed, e.g. `title` becomes `title_1`.
- Fonts, textures and layers the pasted nodes need are added to the file. If the file already has one with the same name but different settings, the existing one is kept and you get a warning.
- If something would break the file, nothing is written and the file stays as it was.

The extension pastes GUI only. Collections copied with **Copy Collection** aren't handled by it.

## Maintenance Mode

Plugin settings are invisible in Figma. Maintenance Mode shows them and helps keep the file tidy. Open it from the plugin menu like the other modes.

### Inspect a layer

Select a layer to see every piece of plugin data on it, in readable form: GUI node and game object settings, atlas and sprite settings, Slice 9 flags, template export records, trim borders and so on. Data an instance takes from its main component is marked **From main component**.

- **Remove** deletes that one kind of data. With several layers selected, it removes it from all of them. Removing an instance's GUI settings makes it follow its main component again.
- For an instance, **Overrides** lists the GUI settings it changes, next to the main component's value, each with **Reset to Main Component**.
- If the layer has both GUI and game object settings, **Keep GUI** / **Keep Game Object** removes the other.

### Check the current page

Deselect everything and click **Scan Current Page**. The scan covers only the page you're on, as scanning a whole large file would take too long; switch pages and scan again to check another one (switching clears the old report). Scanning only reads; nothing changes until you click a button. Every item in the lists can be clicked to select that layer.

| Section | What it lists | What you can do |
| --- | --- | --- |
| Leftovers | Data nothing uses any more on the page: sprite settings on layers that are no longer sprites, Slice 9 flags without a helper layer, atlas or section settings on the wrong kind of layer, data from older plugin versions, and override copies of deleted instances (these are checked file-wide, as they belong to the file, not to a page) | **Clean Up Leftovers** removes all of them in one undo step |
| GUI and Game Object Settings | Layers that have both | **Keep GUI** / **Keep Game Object** per layer, or for all on the page |
| Unused Atlases | Atlases on the page that no sprite instance anywhere in the file uses (the game may still use them directly) | **Unmark as Atlas** per atlas |
| Instances with Overrides | Instances on the page with their own GUI settings | Click one to review it |

## Tips and troubleshooting

### Habits that make handoff smooth

- **Name layers the way the game should call them.** Layer names become node and object ids that developers type in code. Short, lowercase names with underscores work best, e.g. `play_button`.
- **Use sprite instances, not pasted images.** Only instances of atlas sprites are linked to an atlas; a loose image has no sprite to point to.
- **Use the skip prefix for helper layers.** Start a layer name with `skip_` (or the project's prefix) to drop a wrapper frame from the export while keeping what's inside it.
- **Keep screens in sections.** Section settings (draw layers, atlas grouping) apply to everything inside, so you set them once.
- **Run Re-read from Figma after big changes.** It brings the Defold settings back in line with the design.

### Common problems

| Problem | Likely cause and fix |
| --- | --- |
| The panel is empty | Nothing it understands is selected. Select a frame, text, instance, atlas or section. In GUI Developer Mode, deselect everything to see project settings |
| A setting won't change on one instance | It's controlled by the main component. Change it there, or change it on this instance to override it |
| An instance ignores changes on its main component | It has its own settings. Click **Reset to Main Component** |
| An element is missing from the export | Check **Don't Export**, and check whether its name starts with the skip prefix |
| Two nodes became one | The plugin merged a child that exactly covered its parent. Turn on **Keep as Separate Node** on the child |
| Text is the wrong size in the game | Check **Font Size** in project settings matches the font in Defold, then click **Re-read Text Style** |
| A sprite is named after its atlas | It was placed while the plugin wasn't running. Click **Pull Sprite Name from Atlas** |
| Slice 9 shows "No sprite to preview" | The element doesn't use an atlas sprite. Swap in a sprite instance |
| The Layer dropdown is empty | No draw layers are defined. Add them in the section's **Layers** setting |
| Ids get a long prefix | Nodes inside component instances are prefixed with the instance name. Turn on **Plain Ids (No Instance Prefix)** on the section if you don't want that |
| Copy did nothing | Figma blocked the clipboard. Use the **Copy** button in the text box that opens |

**Material** is shown greyed out because it isn't available yet.

# Defold Handoff — User Guide

Defold Handoff turns your Figma designs into files the Defold game engine can open: GUI scenes, game collections and sprite atlases. You design as usual; the plugin reads your frames and layers and exports them with Defold's properties already set.

**Contents**

- [Getting started](#getting-started): the basics every mode shares
- [Atlases](#atlases): sprite sheets, available in every mode
- [GUI Developer Mode](#gui-developer-mode): full GUI control, project settings and exports
- [GUI Designer Mode](#gui-designer-mode): scale, Slice 9, Spine and Photoshop exports
- [Game Designer Mode](#game-designer-mode): game objects and collections
- [Maintenance Mode](#maintenance-mode): inspect and clean up plugin data
- [Pasting into Defold](#pasting-into-defold)
- [Tips and troubleshooting](#tips-and-troubleshooting)

## Getting started

### Pick a mode

Open a Figma design file, choose **Plugins → Defold Handoff**, then pick the mode that fits your job:

| Mode | Pick it if you… |
| --- | --- |
| GUI Developer Mode | prepare GUI for the game and need every Defold setting |
| GUI Designer Mode | design UI and want to tune scale, Slice 9 and atlases |
| Game Designer Mode | build levels, maps or boards out of game objects |
| Maintenance Mode | look after the file and want to see or clean up plugin data |

Everything you set is saved in the Figma file, so whoever opens it next sees the same settings, whatever mode they use.

### The panel follows your selection

There's no menu to dig through: the panel changes with what you select.

| Select | To see |
| --- | --- |
| Nothing (GUI Developer Mode) | Project settings |
| A frame, component, instance, text or rectangle | Its GUI node or game object settings and tools |
| Several of those | Settings you can change for all of them, plus export buttons |
| An atlas, or a sprite inside one | Atlas or sprite settings and tools |
| A section | Settings for everything inside it |
| Images or vectors | Buttons to turn them into an atlas |

A few more things to know:

- **Changes save as you go.** There's no Save button; a short notice at the bottom of Figma confirms each action.
- **Fold what you don't need.** Click a group's header to fold it. The plugin remembers, also after you close it.
- **Pin what you use often.** Click the pin next to a button, or in the header of Export, Bundle Export or Slice 9 Trim, to keep it in the bar at the top. A pinned button does its action right away; a pinned group (marked with ↓) opens and scrolls into view. You can pin up to five tools in each mode. Tools that don't fit the current selection are dimmed. Click **×** in the bar, or the pin again, to unpin.
- **The panel keeps your place.** Click from one element to another and the panel stays at the same setting. Each kind of selection (an element, an atlas, a section…) has its own place until you close the plugin.
- **Need an explanation?** Click the **?** next to a setting.
- **Short on space?** **Collapse** in the top bar shrinks the panel to a thin strip; **Expand** brings it back.
- **Want more room?** Click **+** in the top bar to make the panel taller, or **−** to make it shorter. The plugin remembers the height.
- **Longer actions show progress.** Exports, copies, Infer Properties from Figma, atlas pull-outs, tidy-ups and cleanups lock the panel and show what they're doing until they finish, so nothing changes under them. A page scan doesn't lock anything; its progress shows at the bottom of the panel. Figma itself may pause while big exports run.

### Instances and Restore

Settings on a main component flow down to all its instances. Change a setting on one instance and only that instance changes. A **Restore** button then appears next to the setting, with the main component's value beside it; click it to go back.

## Atlases

An atlas is a sheet of images (sprites) the game loads together. In Figma, an atlas is a component set on a checkered background, and each sprite is a component inside it. Place instances of those sprites in your designs, and the plugin knows which atlas and image each element uses.

Atlas tools work in GUI Developer, GUI Designer and Game Designer modes. Exporting atlases is done in GUI Developer and Game Designer modes.

### Create an atlas

1. Select the images, icons or vectors you want as sprites.
2. Click **Create Atlas**. Each layer becomes a sprite in a new atlas. Rotated or flipped layers are kept as they look.
3. Rename the atlas layer. Its name becomes the atlas file name in Defold.
4. Drag instances of the sprites into your screens.

To add more later, select the atlas together with the new layers and click **Add Sprites to Atlas**.

While the plugin is open, a sprite instance you paste, drop or duplicate is named after its sprite (say, `button_bg`), not after the atlas. Names you gave yourself are kept.

### Keep atlases tidy

| Button | What it does |
| --- | --- |
| Tidy Up Atlas | Fixes sprite names, locks sprite contents, trims each sprite to its visible area, and moves any flip or rotation a sprite has on the atlas page into its contents (see below) |
| Sort Sprites by Size | Packs sprites as tightly as possible, biggest first, and shrinks the atlas to fit |
| Sort Sprites by Name | Lays sprites out in rows in name order, keeping the atlas width, in the same order in the layers panel |
| Fit Atlas | Resizes the atlas to fit its sprites without moving them |
| Copy Atlas | Duplicates the atlas next to the original |
| Mark as Atlas | Turns a component set back into an atlas |
| Unmark as Atlas | Stops treating the component set as an atlas; the layers stay |

With one atlas selected, the panel also shows how many sprites it has.

**Flipped sprites.** Instances never show a flip or rotation applied to the sprite itself on the atlas page, but the exported image would include it. So the game would show the sprite flipped while your designs don't. Exports warn you when this happens and name the sprites; **Tidy Up Atlas** moves the flip or rotation into the sprite's contents: the sprite and its exported image look the same as before, and its instances in your designs now show the flip too. Check those designs afterwards.

### Edit a sprite

Select a sprite inside an atlas.

| Setting | What it does |
| --- | --- |
| Name | Renames the sprite. Names already used in the atlas are ignored; commas and `=` are removed |
| Size | Resizes the sprite. With **Keep Proportions** on, both sides change together. The atlas grows to fit; use **Sort Sprites by Size** to repack |
| Alias | Exports the sprite under this name. GUI textures and game object animations use the alias too |
| Don't Export | Leaves the sprite out of exported atlases. Nodes using it still export |
| Theme | A free label, such as `dark`, for organizing themed sprites. Figma only for now |
| Tidy Up Sprite | **Tidy Up Atlas**, for the selected sprites only |

With several sprites selected, you can set **Don't Export** and **Theme** for all of them at once.

### Trim an image for Slice 9

A Slice 9 image only needs its corners, edges and a sliver of its middle. **Slice 9 Trim** cuts any layer down to that, so it takes less atlas space. The original isn't touched.

1. Select the layer and open **Slice 9 Trim** (closed by default).
2. The borders come from the layer's Slice 9, or are detected: the plugin finds the longest run of identical columns and rows. Adjust them, or click **Detect Borders** to detect them again.
3. Choose what to cut. **Cut Horizontally** removes middle columns, **Cut Vertically** removes middle rows (both on by default). **Middle Size** is how many pixels of the middle to keep (2 by default). The preview stripes what will be cut.
4. Click **Create Trimmed Copy**. An image named `<name>_9s` appears next to the original, rendered at 2× for sharpness.

Make it a sprite with **Create Atlas**. When you use that sprite on a node whose Slice 9 is still empty, **Use Trimmed Slice 9** fills in the same borders.

### Pull an atlas out of a design

Select a GUI node or game object and click **Extract Atlas**. Everything it draws ends up in one new atlas next to it, packed by size and named after the selection. Your design keeps using its current sprites and graphics.

- **Sprites it uses** are copied into the new atlas with their settings.
- **Graphics become sprites:** vectors and shapes, groups made only of shapes, rectangles with an image, gradient, stroke, effect or rounded corners, frame backgrounds other than a plain color, and masked content.
- **Nested components** are followed, so their graphics are included too (library components aren't).
- **Hidden layers** are left out. Identical graphics share one sprite.
- Text, plain color boxes and slices stay as they are.

The notice tells you what was made, copied and skipped. One **Ctrl+Z** undoes it all.

### Clone a design with its own atlas

**Clone With Atlas** makes standalone copies of the selected GUI nodes or game objects. Each clone sits to the right of its original, its component instances are detached (sprite instances stay), and it switches to a new atlas pulled out the same way as **Extract Atlas**. The originals don't change, and one **Ctrl+Z** undoes everything.

For a normal copy that keeps its components and atlases, just copy and paste in Figma.

### Organize atlases in sections

Put atlases in a Figma section and select the section to tidy them together:

- **Sort Atlases by Name** packs them in name order (`icons2` before `icons10`), letting small atlases fill gaps.
- **Pack Atlases Tightly** packs them biggest first, for the smallest section.
- **Tidy Up Atlases** runs **Tidy Up Atlas** on each.

Both arrangements leave 100 px around atlases and resize the section to fit, without covering its other layers.

In GUI Developer Mode, a section can also control how its atlases export: see [Section settings](#section-settings).

### Export atlases

In GUI Developer or Game Designer Mode, select atlases (or a section) and click **Export Atlas**. You get a zip with the `.atlas` files and images, in the folders from the project settings.

GUI Developer Mode also has:

- **Export Sprites at Scale**: just the images, one folder per atlas, at the scale you type (2 for double size, 0.5 for half).
- **Extension**: write another file extension instead of `.atlas`.
- **Leave Out of Bundles**: skip this atlas in bundle exports and **Export Used Atlases**. Handy for shared atlases already in the game. You can set it for several atlases or a whole section at once.

**Don't Export**, on every atlas in all three modes, goes further: the atlas is never exported, not even with **Export Atlas**, **Export Sprites at Scale**, its section or a Spine export. Nodes using its sprites still export and refer to it, so the game needs to have it already. You can set it for several atlases at once.

Tip: a Figma **slice** inside a GUI frame exports as a plain image, in an atlas named after the slice's parent. It's a quick way to export part of a design.

## GUI Developer Mode

A top-level frame or component is a GUI scene: one `.gui` file in Defold. Inside it, frames, components, instances and rectangles become box nodes and text layers become text nodes. Groups don't become nodes; their contents are placed as if the group weren't there, and get the group's opacity. A mask inside a group isn't exported, so its contents aren't cut off. A frame with a see-through fill and something inside gets an extra node for the fill, named `<id>_background`, because in Defold the fill would fade the contents too. Position, size, rotation, flips, color, opacity, sprites and text styling are read from Figma, so you rarely set them by hand.

### Project settings

Set these once per file, before the first export. Click an empty spot on the canvas to see them.

| Setting | What it controls | Default |
| --- | --- | --- |
| Screen Size | The game screen in pixels, at the target scale. Used by **Resize to Screen** and for on-screen nodes | 1136 × 640 |
| Design Scale | The scale your design is drawn at: 1 for @1x, 3 for @3x | 1 |
| Target Scale | The scale the game runs at | 1 |
| Export Ratio | Target Scale ÷ Design Scale; shown for reference | 1 |
| Assets / Atlases / Images / Fonts / Spines Path | Where exported files go in the Defold project | assets, atlases, images, fonts, spines |
| Font Size | The size your Defold fonts are made at. A 48 px text with a 24 px font exports at scale 2 | — |
| Outline Ratio | Text outline thickness compared with the font size | — |
| Font Families | The game's fonts. **Add Font** for each; they appear in text nodes' Font list | — |
| Skip Prefix | Layers whose names start with it are left out of exports; their children are kept | `skip_` |
| Omit Defaults | Leaves out settings equal to Defold's defaults, for shorter files | Off |

**Designing at one scale, shipping at another.** When the scales differ, exports multiply positions, sizes and Slice 9 borders by the export ratio, and atlas images are exported at that ratio too. Text grows through its scale, and depth (z) isn't changed. Spine and Photoshop exports stay at design size. Screen Size is in target units: for a 1136 × 640 design at 1x shipping at 2x, enter 2272 × 1280.

### Node properties

Most are filled in for you. Change them only when the game needs something Figma can't express.

| Property | What it does in the game |
| --- | --- |
| Id | The node's name in code. Defaults to the layer name |
| Scale | Makes the node bigger or smaller without resizing it in Figma. Type a value and click **Apply** |
| Size Mode | Automatic: the sprite's own size. Manual: the size from Figma. Always Manual with Slice 9 on |
| Enabled / Visible | Whether the node starts on, and whether it's drawn |
| Export as Sprite | For text: exports a picture of the text into the shared `text_layers` atlas instead of live text. Good for decorative text that never changes |
| Font | Which project font a text node uses. **Text Scale** shows how much the text is scaled |
| Slice 9 | Border widths (left, top, right, bottom) that don't stretch. The switch next to the label toggles between number fields and the visual editor |
| Inherit Alpha | Whether the node fades with its parent |
| Layer | The draw layer, from the section's list |
| Blend Mode | How the node mixes with what's behind it |
| Pivot | The anchor point for position and rotation |
| X / Y Anchor | Which screen edge the node sticks to when the screen size changes |
| Adjust Mode | How the node reacts to other screen proportions: fit, zoom or stretch |
| Clipping Mode / Clipping Inverted | Use the node as a mask for its children |

**Material** is shown but can't be changed yet.

### Export settings

These change how an element exports, not how it looks. Several can be set for many elements at once.

| Setting | Effect |
| --- | --- |
| Don't Export | Leaves out the element and everything in it |
| Skip | Leaves out the element but keeps its children, moved up to its parent. Same as the skip prefix |
| On Screen | Places the element where it sits on the game screen, not relative to its frame's center |
| Don't Collapse | Keeps the element as its own node. Normally a node that exactly covers its parent and adds nothing is merged into it |
| Cloneable | For instances: when the same component appears many times with the same settings, only the first is exported. For list items or icons the game duplicates in code |
| Export Variants | For instances: also exports other variants, e.g. `Status=Multiple,Status=Disabled` |
| Template | Exports the component as its own reusable `.gui` template (**Template Name**, **Template Path**) and places a reference to it |
| Script | Attaches a GUI script (**Script Name**, **Script Path**) |
| Path | The folder the file is saved in |
| Wrapper | Puts the node in an invisible container with the **Wrapper Padding** you set |
| Replace with Template | Exports a reference to an existing template (**Replacement Name**, **Replacement Path**) instead of the contents |
| Replace with Spine | Exports a Spine scene in its place (**Spine Name**, **Spine Path**, **Default Animation**, **Skin**) |

### Export and copy

Export comes first on the page, since it's what you'll use most.

| Button | You get |
| --- | --- |
| Export GUI | A `.gui` file, or a zip for several scenes |
| Check Before Export | A list of what won't look the same in Defold; see [Check before export](#check-before-export) |
| Export Used Atlases | Just the atlases this GUI uses |
| Copy GUI | The node and its children on the clipboard, ready to paste into Defold (see [Pasting into Defold](#pasting-into-defold)) |
| Copy Node Ids (Scheme) | A Lua table of the node ids, for scripts |
| Clone With Atlas | A standalone copy in Figma with its own atlas; see [Atlases](#atlases) |

If Figma blocks the clipboard, a text box opens with the content. Click **Copy**, then **Close**.

#### Check before export

**Check Before Export** lists what the export would lose or change: shapes that need a sprite, images, gradients and rounded corners outside sprites, masks, text styling Defold can't show, fonts missing from the project, blend modes, sprites left out of their atlas, and repeated ids. Click an item to select its layer. The list stays open while you fix things; run the check again to refresh it.

Exports run the same check. They always finish, and the notice says how many problems were found, with **Show Problems** to open the list. (When the notice offers **Switch to Replace with Template**, that button takes its place.)

#### Bundle export

**Export Bundle** gives you a zip with the GUI and every atlas and image it uses, in project folders, ready to drop into Defold. The defaults give a plain bundle. Options:

- **Include Atlases**: add the atlases the GUI uses.
- **Used Sprites Only**: include only the images of sprites this GUI uses. Each `.atlas` file still lists every sprite.
- **Dynamic Atlas**: make one atlas just for this export, named after the node, holding every sprite and graphic it shows. Like **Extract Atlas**, but on a temporary copy, so your file doesn't change.
- **Inline Templates**: build templates into each GUI instead of writing separate files.
- **Write Template Files**: turn off to skip template files and reference the ones the game already has.
- **All Text as Sprites**: export every text as a sprite.

Your choices are kept until you close the plugin.

#### After a template is exported

Once a template file is in the game, you usually don't need to export it again:

- **Last Exported** shows when an export last wrote the template.
- Exports that write templates offer **Switch to Replace with Template** in their notice. One click turns them into references.

To export the template again, turn **Replace with Template** off and **Template** on.

### Tools

Below the exports, tools are grouped by job. Each group shows only the buttons that apply to what you selected.

| Group | Button | What it does |
| --- | --- | --- |
| Components | Infer Properties from Figma | Reads the design again and refreshes the Defold properties. Run it after big changes |
| | Re-read Text Style | Reads a text's font, size, color, outline and shadow again |
| | Add Font to Project | Adds the font families the text uses to the project **Font Families**, skipping ones already listed |
| | Pull Sprite Name from Atlas | Renames a sprite instance after its sprite. Shown when the names differ |
| | Refresh Slice 9 | Rebuilds the Slice 9 preview after you change the sprite, and repairs it if it was scaled or flipped |
| | Switch to Replace with Template | Turns an exported template into a reference to its file |
| | Reset to Main Component | Drops this instance's own settings so it follows its main component again |
| | Reset Tree to Main Components | The same, for every instance inside the element too |
| Layout | Resize to Screen | Sizes a frame or component to the project screen |
| | Fit to Parent / Fit Parent to This | Makes an element and its parent the same size, either way. Shown when it applies |
| | Force Children on Screen | Turns on **On Screen** for every direct child |
| Atlas | Create Atlas | Makes an atlas from other layers selected with the node |
| | Extract Atlas | See [Atlases](#atlases). **Slice 9 Trim** follows this group |
| Remove | Clear GUI Settings | Removes all plugin settings from the element |

### Section settings

Select the section your screens sit in:

- **Layers**: the game's draw layers. **Add Layer** for each; they then appear in every node's Layer list.
- **Ignore Prefixes**: nodes inside an instance normally get the instance name in front of their id (`play_button_label`) so ids never clash. Turn this on to keep plain names.
- **Export Together**: when one atlas in the section exports, they all do.
- **Combine As**: merges the section's atlases into one atlas with this name.
- **Extension**, **Leave Out of Bundles**: as for single atlases.
- **Clear Section Settings**, in the section's Remove group, clears all of these.

**Materials** is shown but can't be changed yet.

## GUI Designer Mode

A lighter view of the same GUI: it hides the technical settings and keeps the visual ones. What you set here is the same data developers see in GUI Developer Mode.

### Scale

Select an element, type a new **Scale** and click **Apply** to make it bigger or smaller in the game without resizing it in Figma. For text, **Text Scale** shows how much the text is scaled against the project font size.

### Slice 9

Slice 9 lets one sprite stretch to any size (a button, a panel) while its corners and edges stay crisp. Select an element that uses a sprite to see it with four guide lines.

1. Type the left, top, right and bottom borders; the guides follow.
2. Or use a shortcut: **Horizontal Stretch**, **Vertical Stretch** or **4-Way Stretch**. **Reset** sets every border to zero.
3. Click **Apply**. The canvas shows how the element will stretch in the game, and its Size Mode switches to Manual.

If the element doesn't use an atlas sprite, the editor says there's no sprite to preview. After changing the sprite itself, click **Refresh Slice 9**.

Slice 9 adds a helper layer named `…-slice9Placeholder` around the element. Leave it there: the plugin needs it, and never exports it. Move, scale, rotate or flip the placeholder, not the hidden sprite inside.

### Exports and tools

| Group | Button | What it does |
| --- | --- | --- |
| Export | Export GUI as Spine (Bones) | A Spine project with its images, with the layout's nesting as bones, ready to animate |
| | Export GUI as Spine (Attachments) | The same images on a single root bone, to add to an existing rig |
| | Export GUI as PSD (Images) | A layered Photoshop file of the screen |
| | Export GUI as PSD (Text & Effects) | The same file, with texts as text layers and shadows (and text strokes) as layer styles. Photoshop asks to update the text layers on open: choose Update |
| | Clone With Atlas | A standalone copy with its own atlas; see [Atlases](#atlases) |
| Components | Re-read Text Style | Reads a text's styling again |
| | Add Font to Project | Adds the font families the text uses to the project **Font Families**, skipping ones already listed |
| | Pull Sprite Name from Atlas | Renames a sprite instance after its sprite |
| | Refresh Slice 9 | Rebuilds the Slice 9 preview |
| Atlas | Extract Atlas | See [Atlases](#atlases) |

Spine and Photoshop exports keep each element's rotation, flips and scale, and turn text into images so it looks exactly as in Figma.

## Game Designer Mode

Turns a Figma layout, such as a level, a map or a board, into Defold game objects. A top-level frame becomes one `.collection` file. Inside it, sprite instances become sprites, text becomes labels, and other frames become empty game objects that group their children. Labels get the opacity of the layers around them; sprites export fully opaque, because a Defold sprite file has no opacity setting.

### Object properties

| Property | What it does |
| --- | --- |
| Id | The object's name in the collection. Defaults to the layer name |
| Scale | Read from Figma; shown for reference |
| Blend Mode | How a sprite or label mixes with what's behind it |
| Size Mode | For sprites: Automatic (the sprite's own size) or Manual (the size from Figma). Always Manual with Slice 9 on |
| Slice 9 | For sprites: border widths that don't stretch, as number fields or in the visual editor |
| Export as Sprite | For text: exports a sprite with a picture of the text instead of a label |
| Text Scale | How much a label is scaled; shown for reference |

### Export settings

| Setting | Effect |
| --- | --- |
| Don't Export | Leaves out the object and everything in it |
| Skip | Leaves out the object but keeps its children |
| Implied Game Object | Wraps a sprite or label in its own game object, so it can be moved and scripted on its own |
| Depth Layer | A whole number; higher numbers are drawn on top |
| Auto Depth | Works out each object's depth from the **Depth Formula** |
| Path | The folder the collection is saved in |

**Depth Formula** can use `x`, `y`, `z` (position), `layer` (Depth Layer) and `index` (order among its siblings). For example, `layer*10+y*0.001` keeps layers apart and, within a layer, orders objects by height.

### Exports and tools

| Group | Button | What it does |
| --- | --- | --- |
| Export | Export Collection | A `.collection` file, or a zip for several |
| | Check Before Export | A list of what won't look the same in Defold; see [Check before export](#check-before-export) |
| | Export Used Atlases | Just the atlases the collection uses |
| | Copy Collection | The object on the clipboard, ready to paste into Defold (see [Pasting into Defold](#pasting-into-defold)) |
| | Clone With Atlas | A standalone copy with its own atlas; see [Atlases](#atlases) |
| Components | Infer Properties from Figma | Reads the design again |
| | Re-read Text Style | Reads a label's styling again |
| | Add Font to Project | Adds the font families the text uses to the project **Font Families**, skipping ones already listed |
| | Pull Sprite Name from Atlas | Renames sprite instances after their sprites |
| | Refresh Slice 9 | Rebuilds the Slice 9 preview |
| Atlas | Create Atlas / Extract Atlas | See [Atlases](#atlases) |
| Remove | Clear Game Object Settings | Removes all plugin settings from the objects |

**Export Bundle**, under Export, works as in GUI Developer Mode, without the template and text options.

## Maintenance Mode

Plugin settings are invisible in Figma. Maintenance Mode shows them and helps keep the file clean.

### Inspect a layer

Select a layer to see all its plugin data in readable form: GUI and game object settings, atlas and sprite settings, Slice 9 flags, template records, trim borders. Data an instance gets from its main component is marked **From main component**.

- **Remove** deletes one kind of data (from every selected layer).
- **Overrides** lists the GUI settings an instance changes, next to the main component's value, each with **Reset to Main Component**.
- If a layer has both GUI and game object settings, **Keep GUI** or **Keep Game Object** removes the other.

### Scan a page

Deselect everything and click **Scan Current Page**. Scans cover only the page you're on, since a whole file would take too long. Scanning only reads; nothing changes until you click a button. Click any item to select its layer.

| Section | What it lists | What you can do |
| --- | --- | --- |
| Leftovers | Data nothing uses any more: sprite settings on layers that aren't sprites, Slice 9 flags without a helper layer, settings on the wrong kind of layer, data from older versions, and override copies of deleted instances (checked file-wide) The **Clean Up** button removes them all in one undo step |
| GUI and Game Object Settings | Layers that have both | **Keep GUI** or **Keep Game Object**, per layer or for the whole page |
| Unused Atlases | Atlases on the page no sprite instance in the file uses (the game may still use them directly) | **Unmark as Atlas** |
| Instances with Overrides | Instances with their own GUI settings | Click one to review it |

## Pasting into Defold

**Copy GUI** and **Copy Collection** put nodes or game objects on the clipboard, and a small extension for the Defold editor pastes them into your files. Get it from [Defold Handoff Paste Prototext](https://github.com/uncleF/DefoldHandoffPastePrototext) on GitHub. A developer adds it to the Defold project once (the `defold_handoff_paste_prototext` folder) and runs **Project → Reload Editor Scripts**.

What **Copy GUI** copies goes into `.gui` files, and what **Copy Collection** copies goes into `.collection` files.

**As a new file**

1. In Figma, select a frame and click **Copy GUI** or **Copy Collection**.
2. In Defold's **Assets** panel, right-click the target folder (or a file in it).
3. Choose **Paste from Defold Handoff as a New File**. If the name is taken, a number is added (`menu_1.gui`); nothing is overwritten.

**Into an existing file**

1. In Figma, select the element and click **Copy GUI** or **Copy Collection**.
2. In Defold, open the file and right-click the parent node or game object in the **Outline**. To paste at the top level, right-click the first item.
3. Choose **Paste from Defold Handoff**.

In Defold older than 1.12.3, first choose **Edit → Defold Handoff** so the extension knows which file you're in.

A message reports what was pasted and adjusted. Ids that already exist get a number (`title` becomes `title_1`). Missing fonts, textures and layers are added; if one with the same name but different settings exists, the existing one is kept and you get a warning. If anything would break the file, nothing is written.

### Updating what you pasted

When the design changes, copy the element again, right-click the pasted node or game object in the Outline and choose **Update from Defold Handoff**. Nodes are matched by id within the one you clicked, also when the paste gave them a number.

| | What happens |
| --- | --- |
| Design: position, size, colors, text, textures | Taken from Figma. The node you clicked keeps its position |
| Set up in Defold: layer, material, anchors, adjust mode, blend mode, enabled, inherit alpha; on game objects also scripts and fonts | Kept |
| New in Figma | Added |
| Not in the Figma copy (deleted, renamed or made in Defold) | Kept and listed in the message, so you can delete what you don't need |

A renamed layer counts as new: the node with the old name stays and is listed.

Pasting into a file and updating write the file directly, so Defold's Undo doesn't cover them. Keep the project in version control.

## Tips and troubleshooting

### Good habits

- **Name layers the way code will call them.** Layer names become ids. Short, lowercase names with underscores work best: `play_button`.
- **Use sprite instances, not pasted images.** Only instances are linked to an atlas.
- **Start helper layer names with `skip_`** (or your project's prefix) to drop wrappers from the export but keep their contents.
- **Keep screens in sections**, so section settings like draw layers apply once to everything.
- **Run Infer Properties from Figma after big design changes.**

### Common problems

| Problem | Fix |
| --- | --- |
| The panel is empty | Select a frame, text, instance, atlas or section. In GUI Developer Mode, deselect everything for project settings |
| A setting won't change on one instance | The main component controls it. Change it there, or override it on the instance |
| An instance ignores its main component | It has its own settings. Click **Reset to Main Component** |
| Something is missing from the export | Check **Don't Export** on the element, sprite or atlas, and whether its name starts with the skip prefix |
| Two nodes became one | A child that exactly covered its parent was merged. Turn on **Don't Collapse** on the child |
| Text is the wrong size in the game | Make sure **Font Size** matches the Defold font, then **Re-read Text Style** |
| A sprite is named after its atlas | It was placed while the plugin was closed. Click **Pull Sprite Name from Atlas** |
| A sprite is flipped in the game but not in Figma | The sprite itself is flipped on the atlas page. Run **Tidy Up Atlas** |
| Slice 9 has no preview | The element doesn't use an atlas sprite. Swap in a sprite instance |
| The Layer list is empty | Add draw layers in the section's **Layers** setting |
| Ids get a long prefix | Nodes in instances are prefixed with the instance name. Turn on **Ignore Prefixes** on the section |
| Copy did nothing | Figma blocked the clipboard. Use **Copy** in the text box that opens |
| "Wait for … to finish" | Another action is still running. Try again when it's done |

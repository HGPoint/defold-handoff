# Defold Handoff — User Guide

## What Defold Handoff does

Defold Handoff turns Figma designs into files the Defold game engine can open: GUI scenes, game collections and sprite atlases. You keep designing in Figma as usual; the plugin reads your frames and layers and exports them with Defold's own properties already set.

The plugin has three modes. Each one shows only the settings and buttons that person needs.

| Mode | Who it's for | What you do there |
| --- | --- | --- |
| GUI Developer Mode | Whoever prepares GUI for the game (usually a developer or technical artist) | Set every Defold GUI property, configure the project, export GUI files, atlases and bundles, copy GUI into Defold |
| GUI Designer Mode | UI designers | Adjust scale, edit Slice 9 visually, build atlases, export GUI as Spine or PSD |
| Game Designer Mode | Level and game designers | Turn layouts into Defold game objects and collections, control depth, export collections and atlases |

All three modes share the same atlas tools. Settings you make in one mode are saved in the Figma file and stay there when someone else opens it in another mode.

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
| Screen Size | The game's screen in pixels. Used by **Resize to Screen** and to place on-screen elements | 1136 × 640 |
| Assets Path | The top folder exported files go into, matching your Defold project | assets |
| Atlases / Images / Fonts / Spines Path | Sub-folders for each kind of file inside the assets folder | atlases, images, fonts, spines |
| Font Size | The size your Defold fonts are made at. Text in Figma is scaled relative to it, so a 48 px Figma text with a 24 px project font exports at 2× scale | — |
| Outline Ratio | How thick a text outline is compared with the font size | — |
| Font Families | The fonts the game uses. Click **Add Font** for each one; they appear in the Font dropdown of text nodes | — |
| Skip Layers | A name prefix. Any layer whose name starts with it is left out of the export, but its children are kept | skip\_ |
| Omit Default Values | Leaves out settings that equal Defold's defaults, so exported files are shorter | Off |

**Purge Unused Plugin Data** cleans up leftover settings from component instances that have since been deleted. Run it occasionally on large, long-lived files; it does not touch anything you can see.

## Atlases

An atlas is a sheet of images (sprites) the game loads together. In Figma, an atlas is a component set on a checkered background; each sprite is one component inside it. You use sprites in your designs by placing instances of those components, and the plugin then knows which atlas and image each element uses.

### Create an atlas

1. Select the images, icons or vector layers you want as sprites.
2. Click **Create Atlas**. The plugin turns each layer into a sprite and groups them into a new atlas, which it then selects.
3. Rename the atlas layer; its name becomes the atlas file name in Defold.
4. Drag instances of the sprites into your screens.

To add more sprites later, select the atlas together with the new layers and click **Add Sprites to Atlas**.

### Keep atlases tidy

| Button | What it does |
| --- | --- |
| Fix Atlas | Repairs sprite names, locks sprite contents so they aren't moved by accident, and trims each sprite to its visible area |
| Sort Atlas By Size | Packs sprites as tightly as possible, biggest first, and shrinks the atlas to fit |
| Sort Atlas Alphabetically | Lays sprites out in rows in name order, keeping the atlas width |
| Fit Atlas | Resizes the atlas to fit its sprites, without moving them |
| Copy Atlas | Makes a duplicate atlas next to the original |
| Restore Atlas | Turns a selected component set back into an atlas, for example after its atlas settings were removed |
| Destroy Atlas | Removes the atlas settings. The layers stay; the component set is just no longer treated as an atlas |

With one atlas selected, the panel also shows how many sprites it holds.

### Export atlases

In GUI Developer and Game Designer modes, select one or more atlases (or a section holding them) and click **Export Atlas**. You get a zip with the Defold `.atlas` file and the sprite images, already in the folders set in the project settings.

**Export Sprites at Scale** (GUI Developer Mode) exports only the images, one folder per atlas, at the scale you enter: 2 for double size, 0.5 for half.

Atlas settings in GUI Developer Mode:

- **Extension**: the file type written instead of `.atlas`, if your project needs another.
- **Ignore in Bundles**: the atlas is not packed into bundle exports. Use it for shared atlases that already exist in the game.

### Group atlases with sections

Put atlases inside a Figma section, select the section, and set how they export together (GUI Developer Mode):

- **Bundled Atlases**: whenever one atlas from the section is exported, all of them are.
- **Combine As**: merges every atlas in the section into a single atlas with the name you type.
- **Extension** and **Ignore in Bundles**: as above, for every atlas in the section.

**Reset Section** clears these settings. Section settings for GUI (layers and name prefixes) are covered in the next part.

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
| Font | Which of the project's fonts a text node uses. **Text Scale** below it shows how much the text is scaled |
| Slice 9 | Border widths that stay unstretched when the node is resized (left, top, right, bottom) |
| Inherit Alpha | Whether the node fades together with its parent |
| Layer | The draw layer, from the list set on the section (see below) |
| Blend Mode | How the node mixes with what's behind it: alpha, add, multiply or screen |
| Pivot | The node's anchor point for positioning and rotation |
| X / Y Anchor | Which screen edge the node sticks to when the screen size changes |
| Adjust Mode | How the node reacts to other screen proportions: fit, zoom or stretch |
| Clipping Mode / Inverted | Use the node as a mask for its children |

**Material** is shown but can't be changed yet.

### Export settings

Under **Special Properties** you decide how an element is exported, not how it looks. Several of these can be set for many selected elements at once.

| Setting | Effect |
| --- | --- |
| Don't Export | The element and everything inside it are left out |
| Skip | The element itself is left out, but its children are kept and moved up to its parent. Same as starting the layer name with the skip prefix |
| On Screen | The element is placed where it sits on the game screen, rather than relative to its frame's centre |
| Don't Collapse | Keeps the element as its own node. Normally, a node that exactly overlaps its parent and adds nothing is merged into it to keep the scene lean |
| Extract | For component instances: when the same component appears many times with the same settings, only the first is exported. Use it for list items or icons the game duplicates in code |
| Bundle Variants | For component instances: also exports other variants of the component inside this node. Type pairs separated by commas, e.g. `Status=Multiple,Status=Disabled` |
| Template | Exports this component as its own reusable `.gui` template file, with the **Template Name** and **Template Path** you set, and places a reference to it |
| Script | Attaches a GUI script with the given **Script Name** and **Script Path** |
| Path | The folder the exported file is saved in |
| Wrapper | Puts the node inside an extra invisible container, with the **Wrapper Padding** you set around it |
| Replace with Template | Exports a reference to an existing template file instead of the element's contents |
| Replace with Spine | Exports a Spine animation in its place, with the Spine scene, default animation and skin you name |

### Tools

| Button | What it does |
| --- | --- |
| Infer Properties | Re-reads the selected elements from Figma and fills in their Defold properties. Run it after big design changes |
| Fix Text | Re-reads a text layer's font, size, color, outline and shadow |
| Resize to Screen | Resizes a frame or component to the project's screen size |
| Force Children on Screen | Turns on **On Screen** for every direct child |
| Match GUI Node to Parent / Match Parent to GUI Node | Makes the element and its parent the same size, in either direction. Shown only when it applies |
| Refresh Slice 9 | Rebuilds the Slice 9 preview after you've edited the sprite |
| Pull GUI Data from Main Component | Throws away this instance's own settings so it follows the main component again |
| Reset GUI Node | Removes all plugin settings from the element |

**Validate GUI** is shown but not available yet.

### Export and copy

| Button | You get |
| --- | --- |
| Export GUI | A `.gui` file, or a zip when several scenes are selected |
| Export Used Atlases | Only the atlases this GUI uses |
| Export Bundle | A zip with the GUI plus every atlas and image it uses, in project folders, ready to drop into the Defold project |
| Export Bundle With Used Sprites Only | The same, but each atlas holds only the sprites this GUI actually uses |
| Copy GUI | The selected node and its children on the clipboard, to paste into an open Defold GUI (see "Pasting into Defold") |
| Copy GUI Scheme | A short Lua table listing the node ids, for developers to paste into a script |

If Figma blocks the clipboard, a text box opens with the copied content. Click **Copy** there, then **Close**.

### Section settings for GUI

Select the Figma section your screens sit in to set:

- **Layers**: the draw layers the game uses. Click **Add Layer** for each; they then appear in every node's Layer dropdown.
- **Ignore Prefixes**: by default, nodes inside a component instance get the instance name in front of their id, e.g. `play_button_label`, so ids never clash. Turn this on to keep plain layer names.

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
| Fix Text | Re-reads a text layer's font, size, color, outline and shadow |
| Refresh Slice 9 | Rebuilds the Slice 9 preview |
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
| Text Scale | How much a label's text is scaled, shown for reference |

### Export settings

| Setting | Effect |
| --- | --- |
| Don't Export | The object and everything inside it are left out |
| Skip | The object itself is left out; its children are kept |
| Implied Game Object | Wraps a sprite or label in its own game object, so it can be moved and scripted on its own |
| Depth Layer | A whole number that puts objects in front of or behind each other. Higher numbers are drawn on top |
| Arrange Depth | Works out each object's depth from a formula you type in **Depth Axis** |
| Path | The folder the exported collection is saved in |

**Depth Axis** formulas can use `x`, `y` and `z` (the object's position), `layer` (its Depth Layer) and `index` (its order among its siblings in Figma). For example, `layer*10+y*0.001` keeps layers apart and, within a layer, orders objects by their height on screen.

### Tools and exports

| Button | What it does |
| --- | --- |
| Infer Properties | Re-reads the selected objects from Figma |
| Fix Text | Re-reads a label's text styling |
| Refresh Slice 9 | Rebuilds the Slice 9 preview |
| Reset Collection | Removes all plugin settings from the selected objects |
| Export Collection | A `.collection` file, or a zip for several |
| Export Used Atlases | Only the atlases the collection uses |
| Export Bundle | A zip with the collection and every atlas and image it uses |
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

## Tips and troubleshooting

### Habits that make handoff smooth

- **Name layers the way the game should call them.** Layer names become node and object ids that developers type in code. Short, lowercase names with underscores work best, e.g. `play_button`.
- **Use sprite instances, not pasted images.** Only instances of atlas sprites are linked to an atlas; a loose image has no sprite to point to.
- **Use the skip prefix for helper layers.** Start a layer name with `skip_` (or the project's prefix) to drop a wrapper frame from the export while keeping what's inside it.
- **Keep screens in sections.** Section settings (draw layers, atlas grouping) apply to everything inside, so you set them once.
- **Run Infer Properties after big changes.** It brings the Defold settings back in line with the design.

### Common problems

| Problem | Likely cause and fix |
| --- | --- |
| The panel is empty | Nothing it understands is selected. Select a frame, text, instance, atlas or section. In GUI Developer Mode, deselect everything to see project settings |
| A setting won't change on one instance | It's controlled by the main component. Change it there, or change it on this instance to override it |
| An instance ignores changes on its main component | It has its own settings. Click **Pull GUI Data from Main Component** |
| An element is missing from the export | Check **Don't Export**, and check whether its name starts with the skip prefix |
| Two nodes became one | The plugin merged a child that exactly covered its parent. Turn on **Don't Collapse** on the child |
| Text is the wrong size in the game | Check **Font Size** in project settings matches the font in Defold, then click **Fix Text** |
| Slice 9 shows "No texture" | The element doesn't use an atlas sprite. Swap in a sprite instance |
| The Layer dropdown is empty | No draw layers are defined. Add them in the section's **Layers** setting |
| Ids get a long prefix | Nodes inside component instances are prefixed with the instance name. Turn on **Ignore Prefixes** on the section if you don't want that |
| Copy did nothing | Figma blocked the clipboard. Use the **Copy** button in the text box that opens |

Buttons shown greyed out, such as **Validate GUI** and **Material**, aren't available yet.

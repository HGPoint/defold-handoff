# [Defold Handoff](https://www.figma.com/community/plugin/1359029081454325668/defold-handoff)

Defold Handoff is a Figma plugin that turns your designs into files the [Defold](https://defold.com) game engine can open: GUI scenes, game collections and sprite atlases. Keep designing in Figma as usual; the plugin reads your frames and layers and exports them with Defold's properties already set.

## Modes

The plugin has four modes, each showing only what that person needs:

| Mode | For | Main jobs |
| --- | --- | --- |
| **GUI Developer Mode** | Developers and technical artists | Set every Defold GUI property, configure the project, export GUI files, atlases and bundles, copy GUI into Defold |
| **GUI Designer Mode** | UI designers | Scale elements, edit Slice 9 visually, build atlases, export GUI to Spine or Photoshop |
| **Game Designer Mode** | Level and game designers | Turn layouts into game objects and collections, control depth, export collections and atlases |
| **Maintenance Mode** | Whoever looks after the file | Inspect the plugin's hidden data, review instance overrides, clean up leftovers |

## Features

**Atlases**

- Build sprite atlases right in Figma and use their sprites as component instances.
- Pull a whole GUI or game object's graphics into a new atlas, or clone it with its own atlas.
- Trim images down to their smallest Slice 9 version before adding them to an atlas.
- Sort, pack and tidy atlases, group them in sections, and export them with one click.

**GUI and game objects**

- Design GUI scenes, game objects and collections as ordinary Figma frames.
- Edit native Defold properties in the plugin panel; most are read from the design automatically.
- Edit Slice 9 borders visually. Turning Slice 9 on switches the node to manual size mode.
- Rotation, flips and scale come out the same in Defold, Spine and Photoshop exports.
- Design at one scale and export at another (for example, design at @1x and ship at @2x).
- Export single files or ready-to-drop bundles, reusable GUI templates, and Spine or PSD versions of a screen.
- Paste GUI straight into an open Defold GUI file with the companion [editor extension](https://github.com/uncleF/DefoldHandoffPastePrototext).

**File health**

- Maintenance Mode shows the plugin data on any layer and cleans up leftovers.
- Tidy Up Atlas fixes sprite names and moves stray flips or rotations into the sprites' contents, and exports warn you when a sprite needs it.

## Documentation

- [User Guide](docs/USER_GUIDE.md): how to use every mode.
- [Technical Documentation](docs/TECHNICAL.md): architecture, source layout, conventions and how to build the plugin.

## Development

```sh
npm install
npm run watch   # rebuild dist/ on every change
npm run check   # typecheck, lint and tests
```

In the Figma desktop app, choose **Plugins → Development → Import plugin from manifest…** and pick `manifest.json`. See [Technical Documentation](docs/TECHNICAL.md) for details.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

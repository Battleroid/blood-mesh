# blood-mesh

A low-poly modeling and painting tool for the browser. Model on a grid, texture by hand or from photos, paint every material map on the shape, look at it in different light, export GLB. Written in [Blood](https://github.com/anomalyco/blood), drawn with WebGPU.

[![A television made from a box: modeled, textured with a photo, given a LUT, painted, and seen like on an old console](docs/video/demo.webp)](docs/video/demo.mp4?raw=true)

[Download the whole video](docs/video/demo.mp4?raw=true), a minute with sound, made with [Bloodshot](https://github.com/anomalyco/bloodshot).

![A flip phone made in the tool, clean and like on an old console](docs/pictures/phone.jpg)

288 triangles and one 128 x 128 texture, made with the tools on the screen.

![A television made in the tool, off, from behind, switched on, and like on an old console](docs/pictures/tv.jpg)

264 triangles and one 256 x 256 texture.

## Run it

```
git clone https://github.com/Battleroid/blood-mesh
cd blood-mesh
node serve.mjs
```

Open http://localhost:8080 in a browser with WebGPU, such as current Chrome or Edge. Nothing has to be installed or built: `web/mesh.wasm` is in the repository.

## Use it

1. **Model**: add shapes, pick faces, edges or points, then move, extrude, inset, bevel, round, bulge, cut, slide, smooth. With soft selection, what is near goes along. Attach parts to each other and give them a pivot, so a lid can open in a game.
2. **Texture**: draw or type on the flat texture, or draw on the model. Drop a photo onto the window to put it on the picked faces.
3. **Paint**: brush materials onto the model. Layers, masks, wear and pixelizing are on the right.
4. **Preview**: every map alone or all together, in 15 lights or your own, clean or like an old console.
5. **Pictures**: pixelize many pictures at once, or the frames of a GIF, and export them together. No model needed.

The pixelizer has 177 palettes and your own, 10 kinds of dithering, and LUTs.

| Model | Texture |
|---|---|
| ![Modeling](docs/pictures/model.jpg) | ![Texturing](docs/pictures/texture.jpg) |
| **Preview, all maps** | **A photo as texture** |
| ![All maps](docs/pictures/maps.jpg) | ![A photo on a face](docs/pictures/photo.jpg) |
| **Pictures** | **Palette editor** |
| ![Pixelizing pictures](docs/pictures/pictures.jpg) | ![Changing a palette](docs/pictures/palette.jpg) |

![A loop slides along a lampshade, a ring of edges, a hill pulled up with soft selection, a smoothed box](docs/pictures/flow.jpg)

View > Keys and mouse lists all controls. Work is kept in the browser and comes back after closing the page. File > Save writes a `.bmesh` project.

| In | Out |
|---|---|
| GLB and glTF, also packed with Draco or meshopt and with KTX2 pictures; OBJ, FBX | GLB, a smaller GLB, OBJ with textures, textures alone |
| PNG, JPG, WebP, BMP, GIF, QOI, HDR | PNG, a zip of PNGs, GIF |
| Palettes: hex, gpl, pal, txt, ase, act, png, a zip of them | hex, gpl, pal, png |
| LUTs: cube, 3dl, png | |

## Bob and Sculta

Export the script as GLB, then drop it onto the window. Parts, names, pivots, shading, materials and pictures come along.

```
bob eval --scene --out thing.glb thing.pipe
sculta eval --scene --out thing.glb thing.sculta
```

In Bob, end a part that has a picture with `| unwrap()` before `mat(...)`, otherwise the picture isn't in the GLB.

Preview > Export makes GLBs smaller, often by half. Blender and web pages open them, Unity with its Draco package. Godot doesn't. Every exported GLB is checked for errors.

Where the palettes come from: [docs/palettes.md](docs/palettes.md).

## Let Claude work in it

Run this once in the folder of blood-mesh:

```
claude mcp add --scope user blood-mesh -- node "$PWD/mcp.mjs"
```

Then start Claude Code anywhere and say what to make, such as "make a CRT TV in blood-mesh". The page opens by itself, and Claude works in it while you watch. It makes the shape, then goes through the textures and maps part by part and asks you about each.

![A wood grain television that Claude made in the page: the shape, textured, and from behind](docs/pictures/claude.jpg)

You can work in the page at the same time. Claude waits while you hold the mouse, every step of Claude's can be undone with Ctrl Z, and Claude asks before it undoes one of yours. With [Bob](https://github.com/Bndrwe/bob) or [Sculta](https://github.com/wrong-nebula/sculta) installed, Claude writes the shape as a script. Without them it builds with the tools here. Only programs on your computer can reach it, other websites can't.

## Change it

Needs Blood 0.0.29.

```
node make.mjs
blood test
```

`AGENTS.md` says how the code is laid out.

## License

[MIT](LICENSE). The Barlow fonts keep the [SIL Open Font License](web/Barlow-OFL.txt), and the test photos are CC0, see [their sources](tests/photos/README.md).

Packed shapes, KTX2 pictures and the check for errors are done by [blood-3d-formats](https://github.com/needle-tools/blood-3d-formats). [docs/licenses.md](docs/licenses.md) has its licenses.

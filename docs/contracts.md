# How the parts fit

Everything the tool knows and decides is in Blood (`mesh/`, one namespace `blood_mesh`), including its whole interface. JavaScript (`web/`) passes in what the mouse, keyboard and files do, and puts on the screen what Blood asks for. The same JavaScript drawing code runs in Node for tests (`tests/`), where the npm package `webgpu` stands in for the browser.

## Units

- Meters, y up, faces counterclockwise from outside. Mirror planes go through an object's `pivot`.
- Texture coordinates 0 to 1, v down. A "dot" is one texel. Textures are square: 32 to 2048 dots.
- Screen positions in Blood are CSS pixels, top-left origin. `dpr` turns them into real ones, at the end.
- Colors in planes and pictures are sRGB bytes, straight alpha. Shading happens in linear light.

## A frame

JavaScript calls `bm_event` for input, then `bm_frame`. Blood runs the interface and the tools, and leaves behind:

| What | Drawn by |
|---|---|
| Triangles of the model, when they changed | `web/gpu.js`, `shade.wgsl` |
| Changed rectangles of the five finished maps | `web/gpu.js` |
| Lines and points in 3D (edges, grid, handles) | `web/gpu.js`, `lines.wgsl` |
| Up to four views: camera, look, rectangle | `web/gpu.js`, each into its own texture |
| The interface, as rectangles, letters, lines and images | `web/ui.js`, `ui.wgsl`, last, onto the canvas |

Images that the interface can show, by number: 0 none, 1 letters, 2 color map, 3 normal map, 4 ambient/rough/metal map, 5 specular map, 6 glow map, 10 to 13 the views, 20 and up pictures and swatches that Blood uploads: 20 materials, 21 layers, 22 lights, 24 textures, 25 the picture being cut, 26 LUTs, 27 to 29 a loose picture before, after, and the small ones in the list.

## What the browser keeps

JavaScript keeps, in IndexedDB, the project after each change, the loaded and favorite palettes, and every loose picture by its number. Loose pictures are stored once and not with each copy of the project. Saving to a file puts them in.

## Files

| File | Owns |
|---|---|
| `vec` `model` | points, matrices, the shape |
| `shapes` `edit` | ready-made shapes, modeling steps |
| `unwrap` `chart` | places on the texture, which dot belongs to which triangle |
| `layers` `surface` `brush` `bake` | the layer stack, painting, masks, finished maps |
| `pixel` `palettes*` `palette_files` `lut` `pattern` `from_photo` | the pixelizer, palettes and their files, LUTs, procedural detail, maps out of photos |
| `light` `shot` | lighting setups, what a view's shaders are told |
| `form` `hang` | rounding, bulging, cables; parts that hang on others, pivots |
| `gltf` `gltf_read` `gltf_packed` `shade_read` `import_sheet` `obj_file` `fbx_read` | model files |
| `font` `icons` `ui` | letters, icons, the interface kit |
| `words` | letters made of dots, for textures |
| `app*` | the program itself. `app_colors`: palettes and LUTs, `app_loose`: pictures without a model |

## The second program

`formats/` turns KTX2 pictures into dots and finds errors in GLB files. It is a program of its own, `web/formats.wasm`, and the page loads it the first time it is needed. Before JavaScript hands over a GLB, it hands over each KTX2 picture in it as dots (`FOR_KTX`), named by size and by where in the file it starts. After saving a GLB it hands back the codes of its errors (`FOR_CHECK`), and `fault_words` says them in plain words.

## Rules

- A trap ends the WebAssembly instance, and with it what the person was making. Nothing may trap on any input.
- The same input gives the same result: no clocks or chance inside Blood except what JavaScript passes in.
- Heavy work is done for a changed rectangle or in slices, so that a stroke never waits.

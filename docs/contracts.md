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
| `form` `flow` `hang` | rounding, bulging, cables; sliding edges, soft selection, smoothing; parts that hang on others, pivots |
| `gltf` `gltf_read` `gltf_packed` `shade_read` `import_sheet` `obj_file` `fbx_read` | model files |
| `font` `icons` `ui` | letters, icons, the interface kit |
| `words` | letters made of dots, for textures |
| `ask` `app_ask` `app_ask_paint` | what Claude can do |
| `app*` | the program itself. `app_colors`: palettes and LUTs, `app_loose`: pictures without a model |

## The second program

`formats/` turns KTX2 pictures into dots and finds errors in GLB files. It is a program of its own, `web/formats.wasm`, and the page loads it the first time it is needed. Before JavaScript hands over a GLB, it hands over each KTX2 picture in it as dots (`FOR_KTX`), named by size and by where in the file it starts. After saving a GLB it hands back the codes of its errors (`FOR_CHECK`), and `fault_words` says them in plain words.

## Claude

`mcp.mjs` speaks MCP with Claude over stdin and stdout, and `claude.mjs` has what Claude is told: the tools, their fields, and the prompt that goes part by part. `serve.mjs` passes each request on to the page that was in front last. The page fetches them (`web/claude.js`), and `Desk.ask` hands them to `bm_ask` as JSON, with the bytes of a file if there is one.

`App.ask` does the work between two frames, straight on the model and the layers, never through the mouse. Its answer starts with `+` done, `-` can't be done, or `~` the person is in the middle of something, and then the page tries again for a while. A first line with `@` is for the page: `@shot` a picture to draw, `@map` a part of a flat map, `@changes` what was saved.

- Every change goes through `App.did`, which marks the step as asked for. Undo stops at a step of the person.
- What the person has open and picked is put back afterwards, also in the steps that undo brings back.
- Names that aren't known are refused with a list of those that are, so that Claude finds its way by itself.
- The server listens on this computer only. A page has to come from it, by `Host` and `Origin`, and a program has to send a header that other websites can't.

## Rules

- A trap ends the WebAssembly instance, and with it what the person was making. Nothing may trap on any input.
- The same input gives the same result: no clocks or chance inside Blood except what JavaScript passes in.
- Heavy work is done for a changed rectangle or in slices, so that a stroke never waits.

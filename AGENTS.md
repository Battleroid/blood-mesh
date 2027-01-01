# blood-mesh

A low-poly modeling, texturing and painting tool in the browser. All logic and the whole interface are in Blood (`mesh/`), JavaScript (`web/`) only passes input in and draws. `docs/contracts.md` says how the parts fit; read it first.

[Blood Bank](https://bloodbank.console.so) lists the package. It finds the repository by the `blood-lang` topic on GitHub and takes the description and version from `mesh/package.blood`. The package and its namespace are both `blood_mesh`, as Blood asks of a package others install.

## Commands

| Command | Does |
|---|---|
| `blood check` | types, about a second |
| `blood test [files]` | the tests beside the code, `*_tests.blood` |
| `node make.mjs` | builds `web/mesh.wasm`. It is committed, so build before you commit |
| `node make.mjs formats` | builds `web/formats.wasm`, only needed after a change in `formats/` |
| `node serve.mjs` | the tool at http://localhost:8080 |
| `node mcp.mjs` | the same, and lets Claude work in the page. Claude starts it |

The scripts in `tests/app` use the program like a person: they press what is on the screen and type into fields. They need the npm package `webgpu`; `TOOLS=folder` says where its `node_modules` is. Each takes under a minute.

| Script | Does |
|---|---|
| `phone.mjs`, `tv.mjs [folder]` | model, paint and export a flip phone and a television, with what `hands.mjs` can do |
| `flow.mjs [folder]` | slides a loop, picks a ring, moves softly, smooths |
| `photos.mjs` | photos on a TV and a wall |
| `plate.mjs` | a thin plate on a slab stays whole in the console styles |
| `colors.mjs`, `pictures.mjs [folder]` | the palette editor and LUTs, and loose pictures and GIFs |
| `packed.mjs [folder]` | packed GLBs, KTX2 pictures, the smaller export and the check for errors |
| `files.mjs` | saves, opens, exports, takes in, and hands in broken files |
| `fuzz.mjs [seed] [seconds]` | random input, undone and redone |
| `page.mjs` | the page itself, with a stand-in for the browser, `stand.mjs` |
| `claude.mjs [seed]` | Claude at work in the page, through a real MCP client. Needs `@modelcontextprotocol/client` too, and tries Bob if it is there |
| `live.mjs [address]` | keeps the page open without a browser, to try Claude's tools |
| `speed.mjs` | how long a frame takes |

`tests/glb/validate.mjs` runs the Khronos validator, `tests/glb/three.mjs` loads a GLB with three.js. `tests/glb/draco.mjs` opens smaller GLBs with Google's decoder and compares them. `tests/packed` has our phone plain, as we pack it, and packed by gltfpack 1.3. `tests/fbx/make.py` makes the FBX files with Blender, `tests/fbx/check.mjs` compares them with the GLBs of the same scenes. `tests/gif/ball.gif` is our own.

## Rules

- **Nothing may trap.** A trap loses the person's work. Check every index and number that comes from outside.
- **Every change can be undone.** Go through `App.did` or `did_shape`, one step for each thing a person does.
- **Easy for a beginner.** Plain words, no help text, a sensible result before any number is typed. A step that takes numbers opens its panel right after it (`step_now` in `app_form.blood`).
- **Old projects still open.** `surface_file.blood` adds new fields at the end and reads files without them.
- **`formats/` stays out of the workspace.** Its packages build, but `blood check` refuses code in them that we don't use, and Blood Bank checks `mesh`.
- Small lists of points and text that a file could hold are limited where they are read.
- Pictures, icons and sample models are our own or CC0, with their source beside them.
- Comments say what a thing does, in simple words. American spelling.

## Adding things

- **A modeling step:** the work in `form.blood`, `flow.blood` or `edit.blood` as a method of `Obj` that leaves a closed shape closed, a test with odd selections, an `ACT_` number and a button in `app_model.blood`, and `Fresh.run` in `app_form.blood` if it has numbers.
- **A material:** `stuffs.blood`. **A light:** `light.blood`. **An icon:** `icons.blood`, drawn with lines in a 20 by 20 square.
- **A palette:** `palettes.blood` and the files beside it, at the end of its group, with its source in `docs/palettes.md`. **A ready-made LUT:** `look_at` in `lut.blood`.
- **A file format:** read it into `Loaded` and give that to `App.take_in`.

## Bob and Sculta

They save scripts (`.pipe`, `.sculta`, `.forma`). The tool doesn't run them; it says how to export a GLB. `gltf_read.blood` brings in parts, names, groups with their pivots, hard and soft edges (`shade_read.blood`), and materials. `fbx_read.blood` does the same for FBX. `import_sheet.blood` puts their pictures side by side on one texture, dot for dot. Pictures that Bob lays on without `unwrap()` are not in its GLB.

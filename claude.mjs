// What Claude is told: the tools of mcp.mjs, what they take, and how to go through a model with the person.

/** Said once, when Claude connects. */
export const ABOUT = `blood-mesh is a program for low poly models and their textures. It runs in a page in the person's browser, and these tools work in that page while they watch. They can work there at the same time.

- Look first: "look" for what is there, "picture" to see it. Take a picture after every few steps, and look at it before you go on.
- 1 unit is 1 meter. x goes to the right, y up, z to the front. "at" is the middle of a part's underside.
- Every change is a step that "undo" takes back, and the person can undo it with Ctrl Z. Steps of the person are theirs: ask before you undo one.
- Keep to low poly and few dots: a texture of 128 or 256 is plenty for most things.
- To make a whole thing with the person, call "look" with "guide": true first. It says how to go about it, part by part. In short: the shape first, show it, then ask about each part's look before you texture it.
- For anything with curves, hollows or many parts, write a script for Bob (.pipe) and bring it in with "import_model". If Bob isn't installed, the "model" tool can do most of it.`;

/** The prompt "make". */
export const GUIDE = `How to go about it:

1. Look. Call "look". If there is work in it that isn't saved, ask before you start something new. An empty start project (one box) is fine as it is.
2. Ask only what changes the shape, in one short question with two or three choices: which kind or era, roughly how big. Skip it if what I said is clear enough.
3. Make the shape. Think about what the real thing looks like: its parts, how deep it is, where it curves, what sticks out. Write it as a script for Bob in a .pipe file ("bob spec" in a shell prints the language, "bob spec TOPIC" a part of it) and bring it in with "import_model". In Bob z is up and the front is at -y, in meters. Name every part, give each its own plain mat("name", color="#...") and no texture, and keep to about 200 to 1000 triangles. Parts that get their own look, such as a screen, a button or a label, are parts of their own. Sculta (.sculta) is much the same: "sculta spec" prints its language, and its colors are (r, g, b) from 0 to 1. If neither is installed, tell me once, and build it with the "model" tool.
4. Check it. Take pictures from the corner and from the front, with "map": "clay". Compare them with the real thing and fix what is off before you show it. To change a shape that came from a script, undo the import, change the script and import again, as long as nothing is textured yet. Small changes go through the "model" tool.
5. Show it: say in a line what the parts are and ask whether the shape is right.
6. Go through the looks part by part, the largest first. For each part ask one short question with two or three concrete choices, and say which one you would take. Ask for a photo where one would help, such as a screen, a label or wood: I can give a path to a file. Then do that part with "texture", take a picture of it, and go on to the next. If I say "you choose", do the rest without asking and show it at the end.
   - A material covers a part: "use" one of the ready ones (ask for "names") and change its color, roughness or metal.
   - Paint marks go on top: screws, lines, vents, letters, lamps. Look at the part first for the numbers of its faces and how many dots they have, and take a picture straight at the face to see what is where.
   - Each part needs its maps too: how rough, how much metal, what glows, what is raised or sunk in. Say in a few words what you chose, and check them with "map": "roughness", "metal", "glow" or "height".
7. Finish: wear where it would be (edges, crevices, dust on top), and "pixelize" on top if the colors should be few. Show the finished thing in "preview" light with "show", and a picture.
8. Ask whether to save the project and export a GLB, and where to.

Keep what you write to me short. Never undo or paint over what I did myself without asking. If I change something in the page in between, look again and go on from there.`;

export const PROMPTS = [{ name: 'make', title: 'Make a model together', description: 'Makes a low poly model in blood-mesh, then goes through its textures and maps part by part with you.', arguments: [{ name: 'what', description: 'What to make, such as: a CRT TV from the 90s', required: true }] }];

const PICK = `What a step works on:
"part": a name or a list of names. "picked": what the person has picked in the page. Left out: everything.
"faces": "front", "back", "left", "right", "top", "bottom", "around" (all upright ones), "all", "picked", "last" (what the last step left picked, such as the new faces after an inset) or a list of numbers from "look".
"edges": "sharp", "x", "y", "z" (the ones along that axis), "all", "picked" or "last". "points": "all", "picked", "last" or numbers.
"near": [x, y, z] or a list of such points keeps the nearest of them. "within": [[x, y, z], [x, y, z]] keeps what has its middle in that box.
"whole": "loop" or "ring" goes on from those edges: end to end around the part, or side by side.`;
const part = { description: 'A name, a list of names, or "picked" for what the person has picked', anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] };
const faces = { description: 'front, back, left, right, top, bottom, around, all, picked, last, or a list of numbers', anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'integer' } }] };
const near = { description: 'The faces nearest to these points: [x, y, z] or a list', type: 'array' }, within = { description: 'Faces with their middle in this box: [[x, y, z], [x, y, z]]', type: 'array' };
const view = {
  from: { description: 'front, back, left, right, top, bottom, corner, back corner, or [degrees around, degrees up] with 0 around the front and 90 the right', anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'number' } }] },
  map: { type: 'string', enum: ['finished', 'color', 'normal', 'roughness', 'metal', 'specular', 'height', 'shade', 'glow', 'clay', 'checks', 'wire'], description: 'What is shown. "clay" for the bare shape, "checks" for a grid of dots' },
  light: { type: 'string', description: 'One of the lights from "names", such as Studio' }, turn: { type: 'number', description: 'Turns the light, in degrees' }, style: { type: 'string', enum: ['clean', 'PlayStation', '32X'] },
};
const shot = { part, faces, near, within, ...view, flat: { type: 'boolean', description: 'The flat texture instead of the model' }, close: { type: 'number', description: '1.15 if left out. 2 is twice as close' }, size: { type: 'integer', description: 'Height in pixels, 640 if left out, 1536 at the most' }, alone: { type: 'boolean', description: 'Without the other parts' }, mark: { type: 'boolean', description: 'Tints the faces that are named' } };
const picture = { description: 'true for a picture afterwards, or what the "picture" tool takes', anyOf: [{ type: 'boolean' }, { type: 'object', properties: shot }] };
const steps = { type: 'array', minItems: 1, items: { type: 'object', properties: { do: { type: 'string' } }, required: ['do'] } };
const tool = (name, title, description, properties, required = [], hints = {}) => ({ name, title, description, inputSchema: { type: 'object', properties, required, additionalProperties: false }, annotations: { title, openWorldHint: false, destructiveHint: false, readOnlyHint: false, ...hints } });

export const TOOLS = [
  tool('look', 'Look', 'Says what is there: the parts with their size and place, the layers of the texture, what the person has open and picked, and the last steps. With "part" also its faces: number, direction, middle, size in meters and in dots of the texture. With "names" the materials, wear, patterns, palettes, LUTs and lights there are. With "guide" how to make a whole thing together with the person: read it before you start on one.',
    { part, faces, near, within, names: { type: 'boolean' }, guide: { type: 'boolean' } }, [], { readOnlyHint: true }),
  tool('picture', 'Picture', 'A picture of the model, of one part, straight at some faces, or of the flat texture. The person\'s own view doesn\'t move. Use "from" to look from a side, and "map" for a single map or the bare shape.', shot, [], { readOnlyHint: true }),
  tool('model', 'Model', `Changes the shape, step by step. Each step is {"do": ..., what it works on, and its numbers}. If one fails, the ones before it stay.

${PICK}

Steps (numbers in meters and degrees):
add: shape (Box, Wedge, Pyramid, Cylinder, Cone, Tube, Ball, Ring, Plane, Stairs, Arch), name, size [w, h, d], at [x, y, z], toward (the side its top points to, "up" is top), sides, rings, wall. With part and faces it stands on them.
cable: points [[x, y, z], ...], thick, sides, steps, coils, wide, name.
extrude (faces): by, size (of the end, 1 is the same). inset (faces): by (the rim), depth, round (corners), bow (0 to 0.1, curved sides), steps. bulge (faces): by, steps. bevel (edges or faces): by, steps. round (parts, all sharp edges): by, steps.
slide (edges, usually a whole loop): by (-0.98 to 0.98, how much of the way to the next edges), toward (a side such as "top"). Points stay on the faces beside them. subdivide (parts or faces): steps (1 to 4, each makes 4 times as many faces), by (0 to 1, how round).
cut: axis and where (one place or a list), or through [x, y, z] and facing [x, y, z]. Cuts picked faces or whole parts.
move: by or to. scale: by (number or [x, y, z]) or size [w, h, d], around. turn: axis, degrees, around. "to" is the middle of the underside for parts, otherwise the middle. soft (faces, edges, points): meters around them that go along, less and less.
duplicate (parts): by, name. repeat (parts): many [x, y, z], gap [x, y, z]. mirror (part): across x, y, z or off, at (0 is the middle).
smooth (part): degrees up to which faces share their shading, 0 is flat, 40 is usual for round things. detail (part or faces): level quarter, half, normal, double, 4 times, how many dots it gets on the texture.
rename: name. hide, show, join, ground, middle, outward (parts). detach (faces): name. attach (part): to, at (the point it turns around). pivot: at.
delete, split, triangles, flip, bridge, fill, dissolve, merge, weld, seam (edges, the texture is cut there), pick (only picks, for "last").`, { steps, picture }, ['steps']),
  tool('texture', 'Texture', `Changes how it looks. The texture is a stack of layers over every map: color, roughness, metal, shine, glow, height, see-through. Each step is {"do": ...}. If one fails, the ones before it stay.

${PICK.split('\n').filter((l) => !l.startsWith('"edges"') && !l.startsWith('"whole"')).join('\n')}
A new layer shows only on the part or faces that are named, or everywhere.

Values: color and glow "#rrggbb", roughness, metal, shine, see_through 0 to 1, height -1 to 1 (0 is level). false switches one off.
Any layer: name, opacity, blend, on, above or below (another layer's name). Where it shows by itself: where (Worn edges, Crevices, From below, From above, Facing up, Pattern, ...), amount, soft, broken (0 to 1), grain (meters), where_pattern, turned_over.

Steps:
material: use (a ready material from "look" with "names"), the values, second {values} for the pattern's other half, pattern, repeat (meters), balance, hard_edge, relief, seed.
wear: use (a ready wear from "names"), and what a material takes.
picture: file (a path), corners (four points from 0 to 1, clockwise from the upper left, cuts that piece out of the photo), place (faces: fills each face, straight: one picture through all of them, box, texture), size, shift [x, y], turn, flip, tile, the values, photo_height, photo_roughness, photo_glow, even_light, and everything pixelize takes but for "dots", which is how many dots the picture's longer side has.
pixelize (over everything): dots (1, 2, 4, 8, 16), palette (a name or a list of colors), colors (how many, taken from the texture), dither, dither_amount, strength, exposure, brightness, contrast, saturation, hue, tint, tint_amount, sharpen, blur, seamless, lut, lut_amount.
paint: part and faces, layer (a paint layer's name, "Details" if left out), marks. Marks are counted in dots from the upper left of those faces, seen straight on. From above the back is up. "look" says how many dots they are. Each mark has values, or erase: true, and one of: rect [x, y, w, h], ellipse [x, y, w, h] (both with outline: dots), line [x, y, x, y] with width, dots [[x, y], ...], text with at [x, y], letter (dots for each dot of a letter, which are 3 by 5) and center, fill: true.
set: layer, and what changes. mask: layer, part or faces, add: true to keep where it shows already. remove: layer. order: layer, above or below.
size: side (32 to 2048) of the texture. layout: packs the faces on it again. finish: relief, corner_shade, ground_shade (true or false), glow, bloom, opacity (solid, cut out, see-through), both_sides, smooth_dots.`, { steps, picture }, ['steps']),
  tool('import_model', 'Import model', 'Brings in a model from a file: .glb, .gltf, .obj, .fbx, or a script for Bob (.pipe) or Sculta (.sculta), which is built first if the program is installed. It takes the place of the start box, and otherwise joins what is there. Plain materials become layers with their names.', { path: { type: 'string', description: 'The whole path' }, picture }, ['path']),
  tool('show', 'Show', 'Changes what the person sees in the page: the tab, the side, a map, the light, the style, and what is picked. Use it to point at what you ask about.', { tab: { type: 'string', enum: ['model', 'texture', 'paint', 'preview'] }, part, faces, near, within, ...view, map: { ...view.map, enum: view.map.enum.slice(0, 9) }, exposure: { type: 'number' } }),
  tool('undo', 'Undo', 'Takes back the last steps, or does them again with "redo". It stops at a step of the person, unless they said it can go.', { steps: { type: 'integer', minimum: 1 }, redo: { type: 'boolean' }, theirs: { type: 'boolean', description: 'Only after the person said so' } }),
  tool('file', 'File', 'save: the whole project as .bmesh. export: a .glb for games and other programs, or the kind "obj" or "textures" as .zip. open: a .bmesh. new: an empty project. name: what the project is called. Nothing that is there is overwritten unless it is said, and work that isn\'t saved is kept unless the person said it can go.',
    { action: { type: 'string', enum: ['save', 'export', 'open', 'new', 'name'] }, path: { type: 'string', description: 'The whole path' }, kind: { type: 'string', enum: ['glb', 'obj', 'textures'] }, name: { type: 'string' }, overwrite: { type: 'boolean' }, lose: { type: 'boolean', description: 'Only after the person said that work that isn\'t saved can go' } }, ['action'], { destructiveHint: true }),
];

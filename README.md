# blood-mesh

A low-poly modeling and painting tool for the browser. Model on a grid, texture by hand or from photos, paint every material map on the shape, look at it in different light, export GLB. Written in [Blood](https://github.com/anomalyco/blood), drawn with WebGPU.

## Run it

```
git clone https://github.com/Battleroid/blood-mesh
cd blood-mesh
node serve.mjs
```

Open http://localhost:8080 in a browser with WebGPU, such as current Chrome or Edge. Nothing has to be installed or built: `web/mesh.wasm` is in the repository.

## Use it

1. **Model**: add shapes, pick faces, edges or points, then move, extrude, inset, bevel, cut.
2. **Texture**: draw on the flat texture or on the model. Drop a photo onto the window to put it on the picked faces.
3. **Paint**: brush materials onto the model. Layers, masks, wear and pixelizing are on the right.
4. **Preview**: every map alone or all together, in 15 lights or your own, clean or like an old console.

View > Keys and mouse lists all controls. Work is kept in the browser and comes back after closing the page. File > Save writes a `.bmesh` project.

| In | Out |
|---|---|
| GLB, glTF, OBJ, PNG, JPG, WebP, BMP, GIF, QOI, HDR, palettes (hex, gpl, pal) | GLB, OBJ with textures, textures alone, PNG picture |

## Change it

Needs Blood 0.0.28.

```
node make.mjs
blood test
```

`AGENTS.md` says how the code is laid out.

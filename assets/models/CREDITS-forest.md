# Forest models

The realistic preset uses the project's procedural spruce, silver birch and oak models. Run `node scripts/build-boreal.mjs` from the repository root to regenerate `boreal-winter.glb`, including the two solid levels, bark and foliage atlas, baked skylight and distant views. The build and loader use [meshoptimizer 0.24.0](https://github.com/zeux/meshoptimizer/tree/v0.24) by Arseny Kapoulkine (MIT license included in the vendored modules).

## Lightweight and standard presets

- **Low Poly Winter Tree Pack** — [99.Miles](https://sketchfab.com/3d-models/low-poly-winter-tree-pack-824b124215fe4e459b895c9a5ff6f5a5), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Extracted individual tree meshes, removed the demonstration ground, normalized and grouped models, resized/atlased color textures, converted to alpha cutouts.
- **Realistic HD Norway spruce (17/43)** — [PlantCatalog](https://sketchfab.com/3d-models/realistic-hd-norway-spruce-1743-652321a0e80c4bb3a36dbe6c9542e3cb), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Optimized geometry and textures, added frost tint, created three-plane distance LOD from rendered source model.

The woodland mask was derived from the project co-author's map marking. Both original model authors retain credit.

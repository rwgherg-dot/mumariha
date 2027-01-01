# Forest models

The realistic forest uses original procedural spruce, silver birch and oak meshes. Run [the exporter](../../scripts/build-boreal.mjs) with `node scripts/build-boreal.mjs` from the repository root to regenerate all three species packs. Supply a file name as the last argument to export just one of `boreal-winter.glb`, `boreal-birch.glb` or `boreal-oak.glb`.

Each species contains four growth forms with two solid meshes, branch bend data, bark and foliage, baked skylight and a grid of 25 upper-hemisphere views per form. The exporter uses the high-poly master only to bake occlusion and coverage-weighted colour. The game loads compact meshes and one view atlas per species. All species share the same bark atlas on the GPU. The medium mesh doubles as the shadow caster for nearby trees.

The exporter and loader use [meshoptimizer 0.24.0](https://github.com/zeux/meshoptimizer/tree/v0.24) by Arseny Kapoulkine (MIT license included in the vendored modules).

### Technical references

- Epic Games on [preserving canopy density and branch motion in Fortnite](https://www.unrealengine.com/en-US/tech-blog/bringing-nanite-to-fortnite-battle-royale-in-chapter-4) and [hemispherical impostors](https://dev.epicgames.com/documentation/en-us/unreal-engine/impostor-baker-plugin-in-unreal-engine).
- Guerrilla on [density-based placement in Horizon Zero Dawn](https://www.guerrilla-games.com/read/gpu-based-procedural-placement-in-horizon-zero-dawn).
- SpeedTree on [wind hierarchy](https://docs.speedtree.com/doku.php?id=advancewind).

## Lightweight and standard presets

- **Low Poly Winter Tree Pack** — [99.Miles](https://sketchfab.com/3d-models/low-poly-winter-tree-pack-824b124215fe4e459b895c9a5ff6f5a5), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Extracted individual tree meshes, removed the demonstration ground, normalized and grouped models, resized/atlased color textures, converted to alpha cutouts.
- **Realistic HD Norway spruce (17/43)** — [PlantCatalog](https://sketchfab.com/3d-models/realistic-hd-norway-spruce-1743-652321a0e80c4bb3a36dbe6c9542e3cb), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Optimized geometry and textures, added frost tint, created three-plane distance LOD from rendered source model.

The woodland mask was derived from the project co-author's map marking. Both original model authors retain credit.

# Forest models

Every graphics preset uses the same original silver birch and spruce stands. Birch follows the shore and surrounds the lodge. Spruce grows on inland slopes. The older oak pack is outside the active species list.

Run [the exporter](../../scripts/build-boreal.mjs) with `node scripts/build-boreal.mjs` at the repository root. To regenerate one species, append `boreal-winter.glb` or `boreal-birch.glb`. Each export produces a base file and a companion `-detail.glb`.

Each base file contains four growth forms with medium geometry, branch motion, reduced bark textures and 25 upper-hemisphere views per form. The high-poly master is used offline for occlusion and coverage-weighted colour. Only the realistic renderer requests the separate close meshes and full-resolution bark. The two species share bark textures at each level. Nearby medium meshes double as shadow casters.

The renderer keeps the tallest tree in each occupied 16 m patch on the skyline. A second 8 m layer and understory fade with distance. The tree order is stable within each 128 m sector, so changing density or distance adjusts a draw count. Rotation never changes the selection of solid meshes. Distant trees use a wider silhouette to retain canopy coverage as the smaller trees fade, with a single baked view for the smallest projected crowns.

The exporter and loader use [meshoptimizer 0.24.0](https://github.com/zeux/meshoptimizer/tree/v0.24) by Arseny Kapoulkine (MIT license included in the vendored modules).

### Technical references

- Epic Games on [preserving canopy density and branch motion in Fortnite](https://www.unrealengine.com/en-US/tech-blog/bringing-nanite-to-fortnite-battle-royale-in-chapter-4) and [hemispherical impostors](https://dev.epicgames.com/documentation/en-us/unreal-engine/impostor-baker-plugin-in-unreal-engine).
- Guerrilla on [density-based placement in Horizon Zero Dawn](https://www.guerrilla-games.com/read/gpu-based-procedural-placement-in-horizon-zero-dawn).
- SpeedTree on [wind hierarchy](https://docs.speedtree.com/doku.php?id=advancewind).

## Fallback models for unavailable base packs

- **Low Poly Winter Tree Pack** — [99.Miles](https://sketchfab.com/3d-models/low-poly-winter-tree-pack-824b124215fe4e459b895c9a5ff6f5a5), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Extracted individual tree meshes, removed the demonstration ground, normalized and grouped models, resized/atlased color textures, converted to alpha cutouts.
- **Realistic HD Norway spruce (17/43)** — [PlantCatalog](https://sketchfab.com/3d-models/realistic-hd-norway-spruce-1743-652321a0e80c4bb3a36dbe6c9542e3cb), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Optimized geometry and textures, added frost tint, created three-plane distance LOD from rendered source model.

The woodland mask was derived from the project co-author's map marking. Both original model authors retain credit.

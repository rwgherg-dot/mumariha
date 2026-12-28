# Winter graphics assets

Original full-resolution files provided for this project: no image resizing, transcoding, or asset compression was performed.

- `materials/snow_02_*` — [Poly Haven Snow 02](https://polyhaven.com/a/snow_02), CC0.
- `materials/snow_03_*` — [Poly Haven Snow 03](https://polyhaven.com/a/snow_03), CC0.
- `materials/Ice002_1K-JPG_*` — [ambientCG Ice 002](https://ambientcg.com/view?id=Ice002), CC0.
- `environment/frozen_lake_2k.exr.part00` through `part09` — [Poly Haven Frozen Lake](https://polyhaven.com/a/frozen_lake), CC0. Concatenation in numerical order produces the original 22,281,768-byte EXR file (2048 × 1024). Split for upload transport only.

Only maps in use are included (color, normal and roughness). The original procedural materials remain as download-failure fallbacks. Terrain and lake coordinates are preserved; the snowdrift height is a small geometric addition.


## Snow and road update
- `Snow007A_1K-JPG_*`, `Snow010A_1K-JPG_*`, `Snow004_1K-JPG_*` — [ambientCG Snow007A](https://ambientcg.com/view?id=Snow007A), [Snow010A](https://ambientcg.com/view?id=Snow010A), [Snow004](https://ambientcg.com/view?id=Snow004), CC0. User-provided original 1024×1024 JPEG color, GL normal and roughness maps (byte-identical). 
- Snow is blended in world space with nonmatching texture scales, UV rotation, and continuous noise. The road shoulder uses the third material.

## Новогодняя ярмарка
- `market/christmas-stall.glb`: tevy — [Christmas Market Stall](https://tevy.dev/models/market-stall), v1 LOD0, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
- `market/christmas-tree.glb`: tevy — [Decorated Christmas Tree](https://tevy.dev/models/christmas-tree), v1 LOD1, CC0 1.0.
The original meshopt-compressed geometry and Basis Universal textures were decoded into ordinary glTF buffer views and PNG textures for compatibility with the game's bundled Three.js loader. No external model request is needed at runtime.

## Continuous terrain update (27 December 2026)

- `materials/snow_floor_{diff,nor_gl,rough}_1k.jpg` — [Poly Haven Snow Floor](https://polyhaven.com/a/snow_floor), [CC0](https://polyhaven.com/license). Optimized 1024×1024 game copies of the user's supplied `snow_floor_2k.blend.zip`: diffuse resampled from the original JPG; GL normal decoded linearly from EXR, averaged and normalized, then stored as 8-bit RGB JPEG (4:4:4); roughness decoded linearly and stored as grayscale JPEG. These derivatives are explicitly not byte-identical to the source files.
- `materials/snow_03_nor_gl_1k.jpg` — optimized 8-bit, mip-friendly GL normal derived from the existing 1K Snow 03 EXR. The original, its original diffuse/roughness, and all previously supplied maps remain unchanged. The shoulder's physical lumps come from geometry, not an exaggerated displacement map.
- Snow 02 remains available as an original asset. Its visible photographed impressions are not used in the untouched landscape, to avoid permanent, repeated footprints.
- Diffuse maps use sRGB; normals and roughness are sampled as linear data. Three.js generates mipmaps for the JPEG maps; normal maps are not fetched at low detail. The source 2K archives are retained by the user; no external model or image was required for this work.

- `materials/road-history-scans.webp` — RGB linear detail atlas (256×1024, WebP lossless), generated from user-supplied CC0 height scans [Snow 05](https://polyhaven.com/a/snow_05), [Snow 01](https://polyhaven.com/a/snow_01) ([Poly Haven CC0](https://polyhaven.com/license)), and [Tire Tracks 001](https://ambientcg.com/view?id=TireTracks001) ([ambientCG CC0](https://docs.ambientcg.com/license/)). R: isolated tyre tread, G: heavy vehicle impression, B: high-pass packed/stepped snow granularity. No dirt/sand albedo is reused, and no full road material repeats. Original source archives remain untouched. Reproducible conversion: `scripts/build-road-history-atlas.py`.


## Physical traffic relief (28 December 2026)

- `road-history-field-r4.json` and its nine `road-history-field-r4-*.bin` parts are an original project asset, not a downloaded texture. Lossless row-predicted gzip of the tiled 20 cm height/compaction/churn and individual wheel imprint fields. 4,643,602 compressed bytes; 13,418,496 bytes of texture data. The game reads the same data for the real terrain geometry and for PBR material shading. Inputs are the authored road splines and vehicle profiles. Rebuild with `node --experimental-loader ./tests/three-loader.mjs scripts/build-road-field.mjs`. Version and network signature controls keep an outdated bake from replacing an edited map; if unavailable the generator can run locally.
- Recent heavy-vehicle lugs receive extra physical relief in `createRoadHistory` after reading either the raw bake or the fallback field. The operation is applied once, including matching guard texels, before the actual heightfield is built. No additional downloads or third-party licenses are required. The supplied scan atlas remains a fine height/normal detail rather than a grey albedo decal.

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

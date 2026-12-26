# Fishing base textures

The textures are derived from the following Poly Haven CC0 assets, supplied by the project collaborator:
- Wooden Planks — https://polyhaven.com/a/wooden_planks (painted blue-grey colour variant)
- Fine Grained Wood — https://polyhaven.com/a/fine_grained_wood (warm stained colour variant)
- Stone Tile Wall — https://polyhaven.com/a/stone_tile_wall
- Corrugated Iron 02 — https://polyhaven.com/a/corrugated_iron_02

License: CC0 https://polyhaven.com/en/license

The original 1K maps were converted to compact WebP assets. EXR normals and roughness were converted from linear non-colour data. The roof roughness and metalness are packed into green and blue respectively. The wood colour variants are derived from the supplied scans. No illustrative source renders are included.

## Festoon bulbs and nighttime reflections

- Tevy, Festoon String Lights (LOD1), CC0 1.0 — https://tevy.dev/models/string-lights. The original bulb and socket geometry was decoded offline and extracted for the existing batched garland wiring. The game uses a warm yellow material, not the compressed source emissive texture.
- Greg Zaal / Poly Haven, Kloppenheim 07 (CC0) — https://polyhaven.com/a/kloppenheim_07. The downloaded 1K EXR was downsampled to 512×256 and retained as linear half-float HDR for night reflections. It does not replace the game sky.

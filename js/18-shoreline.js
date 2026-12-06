// The origin is the fishing spot supplied by the player. Map north is negative Z.
export const mapOrigin = { latitude: 56.31049870911285, longitude: 46.501767908368244 };
export const spawnPoint = [0, 0];

// Shore traced clockwise from the satellite screenshot (257 × 306 px).
// The screenshot has no visible marker or scale bar. Anchor its midpoint to
// mapOrigin and approximate the scale using nearby mapped locations.
const metresPerPixel = 3;
const anchorX = 128;
const anchorY = 153;
const tracedShore = [
  [0, 131], [20, 125], [39, 122], [60, 121], [75, 118], [83, 111], [94, 115],
  [105, 123], [110, 133], [108, 142], [113, 151], [110, 165], [111, 176],
  [115, 184], [126, 193], [114, 199], [116, 207], [124, 218], [123, 229],
  [129, 239], [130, 252], [135, 261], [133, 273], [136, 277], [146, 281],
  [158, 281], [165, 277], [169, 268], [173, 260], [177, 246], [182, 236],
  [184, 226], [190, 215], [195, 207], [202, 198], [205, 188], [214, 178],
  [219, 167], [215, 158], [206, 154], [198, 156], [190, 161], [187, 151],
  [186, 137], [182, 123], [177, 110], [172, 93], [169, 77], [164, 62],
  [160, 51], [156, 36], [157, 20], [162, 7], [168, 0],
];

// The visible bay opens onto the reservoir. Close the playable polygon beyond
// the crop instead of extending either visible bank across the mouth.
const outerWater = [
  [181, -34], [206, -74], [233, -103], [208, -147],
  [-103, -147], [-143, -70], [-122, 46], [-76, 88], [-41, 111],
];

function toWorld([x, y]) {
  return [(x - anchorX) * metresPerPixel, (y - anchorY) * metresPerPixel];
}

export const waterOutline = [...tracedShore, ...outerWater].map(toWorld);

// Visible bend in the road across the open field west of the bay.
export const westRoad = [
  [37, 327], [44, 307], [50, 292], [55, 276], [57, 256], [55, 233],
  [53, 217], [50, 198], [44, 180], [39, 167], [41, 156], [49, 150],
  [61, 146], [73, 145], [85, 149],
].map(toWorld);
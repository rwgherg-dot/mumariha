// Use the same device check before loading assets and building the settings UI.
export const mobile = !!globalThis.matchMedia?.('(pointer: coarse), (hover: none)').matches ||
  (globalThis.navigator?.maxTouchPoints > 0 && Math.min(screen.width, screen.height) <= 820);

// Only for the local sled and parked snowmobile. Keep their physics, network
// state and interaction points active when the model is too far to see.
export function updateParkedModel(model, camera) {
  const range = model.visible ? 85 : 75;
  model.visible = model.position.distanceToSquared(camera.position) < range * range;
}

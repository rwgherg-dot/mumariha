const MAX_ANGULAR_SPEED = 17;
const ICE_CUT_RADIANS = 23;

// Each wheel movement supplies a finite amount of rotation. When it runs out,
// the auger stops cutting. Cutting speed varies with depth and blade resistance.
export function createDrillMinigame() {
  let pending = 0;
  let angle = 0;
  let speed = 0;
  let progress = 0;
  let force = 0.38;
  let sinceTap = Infinity;
  let finishTime = 0;

  return {
    reset() {
      pending = angle = speed = progress = finishTime = 0;
      force = 0.38;
      sinceTap = Infinity;
    },
    tap(amount) {
      if (!Number.isFinite(amount) || amount <= 0 || progress >= 1) return false;
      pending = Math.min(8, pending + Math.min(1.65, amount) * 1.65);
      sinceTap = 0;
      return true;
    },
    update(dt) {
      if (dt <= 0) return;
      sinceTap += dt;
      if (progress >= 1) {
        finishTime += dt;
        speed = 0;
        return;
      }
      const targetSpeed = Math.min(MAX_ANGULAR_SPEED, pending * 14);
      speed += (targetSpeed - speed) * (1 - Math.exp(-18 * dt));
      const rotation = Math.min(pending, speed * dt);
      pending -= rotation;
      angle += rotation;
      force = (0.46 + Math.sin(progress * 13) * 0.15) * (1 - 0.62 * Math.max(0, (progress - .83) / .17));
      progress = Math.min(1, progress + rotation * (1.22 - force * .46) / ICE_CUT_RADIANS);
      if (pending < .002) { pending = 0; speed = 0; }
    },
    get state() {
      return { progress, force, angle, speed, sinceTap, quality: .86, done: progress >= 1 && finishTime >= .2 };
    },
  };
}

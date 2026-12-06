const MAX_ANGULAR_SPEED = 14;
const DRILL_DURATION = 6;

export function createDrillMinigame({ audio } = {}) {
  let activeThisFrame = false;
  let angle = 0;
  let speed = 0;
  let progress = 0;
  let force = 0.38;
  let sinceTap = Infinity;
  let finishTime = 0;
  let drillingSoundActive = false;

  function setDrillSound(active) {
    if (!audio) return;
    if (active && !drillingSoundActive) {
      audio.startDrill?.({ intensity: 0.9, rate: 1 });
      drillingSoundActive = true;
    } else if (!active && drillingSoundActive) {
      audio.stopDrill?.();
      drillingSoundActive = false;
    }
  }

  return {
    reset() {
      activeThisFrame = false;
      angle = speed = progress = finishTime = 0;
      force = 0.38;
      sinceTap = Infinity;
      setDrillSound(false);
    },
    tap(amount) {
      if (!Number.isFinite(amount) || amount <= 0 || progress >= 1) return false;
      activeThisFrame = true;
      sinceTap = 0;
      return true;
    },
    update(dt) {
      if (dt <= 0) return;
      sinceTap += dt;

      if (progress >= 1) {
        finishTime += dt;
        speed = 0;
        activeThisFrame = false;
        setDrillSound(false);
        return;
      }

      if (!activeThisFrame) {
        speed = 0;
        setDrillSound(false);
        return;
      }

      activeThisFrame = false;
      speed = MAX_ANGULAR_SPEED;
      angle += speed * dt;
      progress = Math.min(1, progress + dt / DRILL_DURATION);
      force = 0.46 + Math.sin(progress * Math.PI * 2) * 0.1;

      if (progress >= 1) {
        speed = 0;
        setDrillSound(false);
      } else {
        setDrillSound(true);
      }
    },
    get state() {
      return {
        progress,
        force,
        angle,
        speed,
        sinceTap,
        quality: 0.86,
        done: progress >= 1 && finishTime >= 0.2,
      };
    },
  };
}

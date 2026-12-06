const MAX_ANGULAR_SPEED = 14;
// Фиксированное время бурения в секундах
const DRILL_DURATION = 6;

export function createDrillMinigame({ audio } = {}) {
  let pending = 0;
  let angle = 0;
  let speed = 0;
  let progress = 0;
  let force = 0.38;
  let sinceTap = Infinity;
  let finishTime = 0;
  let holding = false;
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
      pending = angle = speed = progress = finishTime = 0;
      force = 0.38;
      sinceTap = Infinity;
      holding = false;
      setDrillSound(false);
    },
    setHolding(isHolding) {
      holding = Boolean(isHolding);
      if (holding && progress < 1) {
        pending = Math.max(pending, 0.25);
        sinceTap = 0;
      } else if (!holding) {
        pending = 0;
        speed = 0;
        setDrillSound(false);
      }
    },
    tap(amount) {
      if (!Number.isFinite(amount) || amount <= 0 || progress >= 1) return false;
      pending = Math.min(2, pending + 0.35);
      sinceTap = 0;
      return true;
    },
    update(dt) {
      if (dt <= 0) return;
      sinceTap += dt;

      if (progress >= 1) {
        finishTime += dt;
        speed = 0;
        pending = 0;
        holding = false;
        setDrillSound(false);
        return;
      }

      if (holding) {
        pending = Math.max(pending, dt * 2);
        sinceTap = 0;
      }

      const isActive = pending > 0.002;
      if (!isActive) {
        pending = 0;
        speed = 0;
        setDrillSound(false);
        return;
      }

      speed = MAX_ANGULAR_SPEED;
      const step = Math.min(dt, pending);
      pending -= step;
      angle += speed * step;
      progress = Math.min(1, progress + step / DRILL_DURATION);
      force = 0.46 + Math.sin(progress * Math.PI * 2) * 0.1;

      setDrillSound(progress < 1);
      if (progress >= 1) {
        speed = 0;
        pending = 0;
        holding = false;
        setDrillSound(false);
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

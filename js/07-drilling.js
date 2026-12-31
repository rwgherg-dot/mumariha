const MAX_ANGULAR_SPEED = 14;
const CUT_ANGLE = MAX_ANGULAR_SPEED * 6;
const ACCELERATION = MAX_ANGULAR_SPEED / .32;

export function createDrillMinigame({ audio } = {}) {
  let required=CUT_ANGLE;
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
    if (active) {
      const rpm = speed / MAX_ANGULAR_SPEED;
      const cutting = {
        intensity: (.28 + .6 * rpm) * (1 + force - .46),
        rate: .67 + .33 * rpm - .35 * (force - .46),
      };
      if (drillingSoundActive) audio.updateDrill?.(cutting);
      else audio.startDrill?.(cutting);
      drillingSoundActive = true;
    } else if (drillingSoundActive) {
      audio.stopDrill?.();
      drillingSoundActive = false;
    }
  }

  return {
    reset(diameter=180) {
      required=CUT_ANGLE*(diameter/180)**.85;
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
      if (!Number.isFinite(dt) || dt <= 0) return;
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
      // Integrate the ramp and steady rotation separately if both occur in one frame.
      const ramp = Math.min(dt, (MAX_ANGULAR_SPEED - speed) / ACCELERATION);
      const rotation = ramp * (speed + .5 * ACCELERATION * ramp)
        + (dt - ramp) * MAX_ANGULAR_SPEED;
      speed = Math.min(MAX_ANGULAR_SPEED, speed + ACCELERATION * ramp);
      angle = Math.min(required, angle + rotation);
      progress = angle / required;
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
        cuttingRate: speed / MAX_ANGULAR_SPEED,
        sinceTap,
        quality: 0.86,
        done: progress >= 1 && finishTime >= 0.2,
      };
    },
  };
}

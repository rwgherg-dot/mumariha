import { MAX_SKI_ANGLE, skiYaw, UTILITY } from './60-snowmobile-contact.js?v=fleet1';
// Game-tuned track vehicle dynamics. SI units; no instantaneous surface-speed clamp.
export const MAX_SPEED = 75 / 3.6;
export const MAX_REVERSE = 4.1;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const approach = (x, y, d) => x + clamp(y - x, -d, d);
export const createDriveState = () => ({ speed: 0, power: 0, brake: false, hold: 0, brakePressure: 0 });

// Shared by the engine recording and the generator. Revving under load
// raises the engine speed even before the track starts to turn.
export function engineRevs(speed, throttle) {
  const movement = Math.min(1, Math.abs(speed) / 15);
  const load = Math.abs(throttle);
  return Math.min(1, movement * (.42 + .23 * load) + .39 * load);
}

export function stepDrive(state, dt, input, surface = {}) {
  const { ice = false, factor = 1, admin = false, towing = false } = surface;
  const snow = clamp((1 - factor) / .3, 0, 1);
  const desired = clamp(input.throttle || 0, -1, 1);
  const old = state.speed;
  const v = Math.abs(old);
  const opposing = Math.abs(desired) >= .01 && desired * old < 0;
  const explicit = Boolean(input.brake);
  const rolling = (ice ? .18 : .35 + .47 * snow) + (towing ? .18 : 0);
  const drag = rolling + .035 * v + .0013 * v * v;
  const target = (desired < 0 ? MAX_REVERSE : admin ? 200 / 3.6 : surface.model ? surface.model.kmh/3.6 : MAX_SPEED) * factor * (towing ? .91 : 1);
  const hold = Math.max(0, state.hold - dt);
  state.hold = hold;
  state.brake = explicit || opposing || hold > 0;
  state.brakePressure = (state.brakePressure || 0) + ((state.brake ? 1 : 0) - (state.brakePressure || 0)) * (1 - Math.exp(-dt * 14));
  state.power += ((state.brake ? 0 : desired) - state.power) * (1 - Math.exp(-dt * 10));
  if (state.brake) {
    // Moderate track braking builds over a fraction of a second. Less grip
    // on ice, more resistance on packed and loose snow.
    const brakingForce = ((ice ? 3.65 : 4.65 + .22 * snow) - (towing ? .12 : 0)) * state.brakePressure;
    state.speed = approach(old, 0, (drag + brakingForce) * dt);
    if (Math.abs(state.speed) < .055) {
      state.speed = 0;
      state.power = 0;
      if (opposing) state.hold = .24;
    }
  } else if (Math.abs(desired) < .01) {
    state.speed = approach(old, 0, drag * dt);
  } else {
    const sign = Math.sign(desired);
    const ratio = clamp(v / Math.max(.01, target), 0, 1);
    const motor = (desired < 0 ? 3.8 : admin ? 14 : surface.model?.power ?? 7.2) * factor * (towing ? .8 : 1);
    const acceleration = motor * (1 - .52 * ratio) * Math.max(0,sign * state.power);
    if (v > target) {
      state.speed = approach(old, target * sign, (drag + .75 * snow) * dt);
    } else {
      // Partial throttle can supply less force than the track loses to drag.
      state.speed = sign * clamp(v + (acceleration - drag) * dt, 0, target);
    }
  }
  if (Math.abs(state.speed) < .01 && !desired) state.speed = 0;
  return state;
}
export function steeringGrip(ice, factor) {
  return ice ? .73 : .98 - .13 * clamp((1 - factor) / .3, 0, 1);
}

// Effective wheelbase from the lower track contact to the ski pivots.
// The physical heading follows the *same* angle displayed on the ski model.
const wheelbase=single=>single?1.42*UTILITY.z:1.42*1.09;
export function steeringLimit(speed,single=false){
  const v=Math.abs(speed);
  // Full lock for parking manoeuvres, decreasing lock as speed rises.
  // Lateral acceleration envelope in m/s². Keep useful ski authority at
  // 36 km/h on ice, and taper the yaw rate on faster machines.
  const allowed=Math.atan(wheelbase(single)*(8+.20*v)/Math.max(.05,v*v));
  return Math.min(1,allowed/(single?-skiYaw(1,0):MAX_SKI_ANGLE));
}
export function approachSteering(current,input,speed,dt,single=false){
  const limit=steeringLimit(speed,single),target=clamp(input,-1,1)*limit;
  const rate=Math.abs(target)<Math.abs(current)?2.4:1.75;
  return clamp(approach(current,target,Math.max(0,dt)*rate),-limit,limit);
}
export function steeringRate(steer,speed,lift=0,grip=1,single=false){
  // Remote snapshots and callers passing full lock may bypass approachSteering.
  // Clamp rather than multiply, so an already limited ski is not scaled twice.
  const limit=steeringLimit(speed,single);
  steer=clamp(steer,-limit,limit);
  const angle=single?-skiYaw(steer,0):-(skiYaw(steer,-1)+skiYaw(steer,1))*.5;
  return speed*Math.tan(angle)*Math.max(0,Math.cos(lift))*grip/wheelbase(single);
}
const angleDelta=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
export function driverViewYaw(viewYaw,previousHeading,heading,speed,dt,manuallyLooking){
  if(Number.isFinite(previousHeading))viewYaw+=angleDelta(previousHeading,heading);
  // The head follows the chassis turn immediately, retaining any deliberate
  // look angle. Only the relative offset relaxes once the player stops looking.
  if(!manuallyLooking&&Math.abs(speed)>1.2)
    viewYaw+=angleDelta(viewYaw,heading+Math.PI)*(1-Math.exp(-dt*2.7));
  return viewYaw;
}

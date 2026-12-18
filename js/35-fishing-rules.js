import { TIPUP_CHECK_SECONDS, NORMAL_GRADES } from './40-economy-rules.js?v=econ2';
import { FISH_STOCK, fishWeights } from './20-tackle.js?v=market3';

// Grade probabilities use tenths of a percent. Species multipliers apply only
// to compatible baits, after the night restriction has been applied.
export const standardRules = {
  speed:100, real:0, reaction:100, tip:TIPUP_CHECK_SECONDS, grades:[...NORMAL_GRADES],
  weights:Object.fromEntries(Object.keys(FISH_STOCK).map(id => [id,100])),
};

export function catchShares(lure, dark, rules) {
  const shares=fishWeights(lure,dark);
  let sum=0;
  for (const id of Object.keys(shares)) {
    shares[id] *= rules.weights[id] / 100;
    sum += shares[id];
  }
  if (sum) for (const id of Object.keys(shares)) shares[id] /= sum;
  return shares;
}

export function catchGrade(grades) {
  let roll=Math.floor(Math.random()*1000);
  for (let grade=0;grade<grades.length;grade++) {
    roll-=grades[grade];
    if (roll<0) return grade;
  }
  return 0;
}

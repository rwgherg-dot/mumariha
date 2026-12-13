import { FISH_STOCK, fishWeights } from './20-tackle.js?v=targets2';

// Grade probabilities use tenths of a percent. Species multipliers apply only
// to compatible baits, after the night restriction has been applied.
export const standardRules = {
  speed:100, real:0, reaction:100, tip:300, grades:[680,270,45,5],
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

// Observe RAF before the user's frame limiter. The display can be faster
// than the lake scene, particularly while a menu covers the canvas.
const scales = [1, .92, .82, .72, .62, .52];
export function createFrameBudget() {
  let rafAt, fast90=0, fast120=0, refresh=60;
  let level=0, previous, elapsed=0, draws=0, late=0, verySlow=0;
  let nextDrop=0, raisedAt=-Infinity, recovery=7000, smooth=0;
  function observe(now) {
    const dt=now-rafAt;
    rafAt=now;
    if(!(dt>4 && dt<100))return;
    fast90=Math.max(0,fast90+(dt<12.5?1:-2));
    fast120=Math.max(0,fast120+(dt<9.6?1:-2));
    if(fast90>=6)refresh=Math.max(refresh,90);
    if(fast120>=6)refresh=120;
    fast90=Math.min(6,fast90);
    fast120=Math.min(6,fast120);
  }
  function target(settings) {
    return Math.min(settings.targetFPS || refresh,settings.limit || 120);
  }
  function clearWindow() {
    draws=elapsed=late=0;
  }
  function restart() {
    previous=undefined;
    smooth=verySlow=0;
    clearWindow();
  }
  function reset() {
    restart();
    level=nextDrop=0;
    raisedAt=-Infinity;
    recovery=7000;
  }
  function step(now,settings) {
    const dt=now-previous;
    previous=now;
    if(!(dt>0 && dt<3000)){
      restart();
      previous=now;
      return false;
    }
    const interval=1000/target(settings);
    // Cap one-off shader compilation / browser stalls for the average.
    // Repeated very slow frames still trigger immediate relief.
    elapsed+=Math.min(dt,interval*3);
    draws++;
    // A 45 FPS limiter on a 60 Hz screen legitimately alternates between
    // one and two refresh periods. Don't mistake that pattern for missed work.
    const cappedPeriod=settings.limit && settings.limit<refresh
      ? Math.ceil(refresh/settings.limit)*1000/refresh : 0;
    if(dt>Math.max(interval*1.35,cappedPeriod+1))late++;
    verySlow=dt>Math.max(90,interval*2.7)?verySlow+1:0;
    const emergency=verySlow>=2;
    if(!emergency && elapsed<720)return false;
    const performanceRatio=interval*draws/elapsed;
    const missed=late/draws;
    const span=elapsed;
    clearWindow();
    if(emergency || performanceRatio<.89 || missed>.28){
      smooth=0;
      if(level===scales.length-1 || now<nextDrop)return false;
      if(now-raisedAt<3500){
        recovery=Math.min(45000,recovery*2);
        raisedAt=-Infinity;
      }
      level=Math.min(scales.length-1,level+(emergency||performanceRatio<.65?2:1));
      nextDrop=now+(emergency?600:1100);
      verySlow=0;
      return true;
    }
    // A synchronized display cannot exceed its own refresh rate.
    // Try one step up after a long stable run, back off on oscillation.
    if(performanceRatio>.965 && missed<.08)smooth+=span;
    else smooth=0;
    if(level>0 && smooth>=recovery){
      if(now-raisedAt>2*recovery)recovery=Math.max(7000,recovery/2);
      raisedAt=now;
      smooth=0;
      level--;
      return true;
    }
    return false;
  }
  return {observe,target,step,restart,reset,get level(){return level;},get scale(){return scales[level];}};
}

// Reclaim only old, unattended, snow-covered fishing holes when the room
// reaches its capacity. Never remove a line, flag or hole near a player.
export function reclaimCandidate(holes, clients, touched, now) {
  let best=-1,bestScore=-Infinity;
  for(let i=0;i<holes.length;i++){
    const hole=holes[i],age=now-(touched.get(hole)??now);
    if(age<5*60*1000)continue;
    if(hole.snow<.90&&age<30*60*1000)continue;
    const near=(p,r)=>p&&Math.hypot(p.x-hole.x,p.z-hole.z)<r;
    if(clients.some(c=>near(c.pose,12)||near(c.pose.action?.target,.5)||c.pose.action?.tipUps?.some(t=>near(t,.5))))continue;
    const score=age+Math.max(0,hole.snow||0)*300000;
    if(score>bestScore){best=i;bestScore=score;}
  }
  return best;
}

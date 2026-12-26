// Damped oscillators in seconds. A soft blank settles more slowly after a pull.
export function createRodResponse(){
  let velocity=0,tipVelocity=0,previousLift=0,phase=0;
  const out={bend:.11,nod:0,wrist:0,sway:0};
  return function step(dt,load,lift,nod,reeling,flex,side){
    const time=Math.max(0,Math.min(dt,.1));
    if(!time)return out;
    const stiffness=1/Math.max(.45,flex||1);
    const omega=19*Math.sqrt(stiffness);
    const impulse=Math.max(-1,Math.min(1,(lift-previousLift)/time*.13));
    previousLift=lift;
    const n=Math.ceil(time*120),h=time/n;
    for(let i=0;i<n;i++){
      phase=(phase+h*(26+load*13))%(Math.PI*200);
      const pulse=reeling?load*(.68*Math.sin(phase)+.32*Math.sin(phase*1.71)):0;
      const goal=(reeling ? .36 : .11)+load*1.08+impulse*.055+pulse*.115;
      velocity+=h*(omega*omega*(goal-out.bend)-1.48*omega*velocity);
      out.bend+=velocity*h;
      const target=nod+impulse*.10+velocity*.009+pulse*.064;
      tipVelocity+=h*(2304*(target-out.nod)-62*tipVelocity);
      out.nod+=tipVelocity*h;
      out.wrist+=(pulse*.008-load*.014+velocity*.0015-out.wrist)*(1-Math.exp(-27*h));
      out.sway+=((reeling?side*load*.021+pulse*.004:0)-out.sway)*(1-Math.exp(-15*h));
    }
    return out;
  };
}

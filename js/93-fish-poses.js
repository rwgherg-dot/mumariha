// Pose targets for a single swimming phrase. Distances are in body lengths,
// angles in radians. A phrase changes posture, thrust and the path of the
// snout independently. Contact with the hook is resolved by the swimmer.
const {sin,cos,PI}=Math;
const wave=u=>sin(2*PI*u);
const swell=u=>sin(PI*u)**2;
function beat(u,peak,width){
  const x=(u-peak)/width;
  return Math.abs(x)<1?cos(x*PI*.5)**2:0;
}

// Relative cadence, proportion of the stroke spent gliding, and the way
// the last few centimetres are covered. These are animation parameters,
// never a second probability of a take.
const cyprinid={pace:.86,coast:.57,suction:true};
const bream={pace:.71,coast:.63,suction:true,sift:true};
const shoal={pace:1.04,coast:.44,suction:true};
const perch={pace:.97,coast:.74,dart:true};
const zander={pace:.74,coast:.67,dart:true};
const pike={pace:.65,coast:.89,ambush:true};
const burbot={pace:.86,coast:.21,sift:true,sinuous:true};
const styles={pike,perch,zander,berch:zander,burbot,bream,'silver-bream':bream,
  crucian:bream,whitefish:bream,ruff:bream,dace:shoal,bleak:shoal,rudd:shoal};
export const swimmingStyle=id=>styles[id]??cyprinid;

export function inspectPose(p,style,u,closeToBed){
  if(style.sift&&closeToBed){
    // Drop the head first, then level out above the food. Burbot track
    // along the substrate instead of standing on their noses like bream.
    const dip=beat(u,.51,.34);
    p.pitch=p.pitch*.48-(style.sinuous?.17:.46)*dip;
    p.rise=p.rise*.40+.16*(1-dip);
    p.bank*=.54;
    p.effort*=.64;
  }else if(style.dart){
    // A perch often stops following the jig and watches it from below.
    const hold=beat(u,.65,.29);
    p.rise=p.rise*.53-.15*hold;
    p.pitch+=.17*hold;
    p.effort*=1-.88*hold;
  }else if(style.suction){
    p.look*=.8;
    p.bank*=.7;
    p.effort*=.81;
  }
}

// gap from food, orbit, height, look away, pitch, bank, tail effort
export const approachPoses={
  hungry:[
    function doubleRush(p,u){
      const a=beat(u,.26,.23),b=beat(u,.72,.26);
      p.set(.48-.32*a-.44*b,.29-.17*b,.17-.12*a,.08*wave(u),-.16*a,.09*wave(u),.28+.67*(a+b));
    },
    function scoop(p,u){
      const up=beat(u,.64,.34);
      p.set(.41-.35*up,.23+.24*wave(u),-.26+.38*up,.13*wave(u),.31-.38*up,.11*up,.31+.53*beat(u,.47,.3));
    },
    function steepPeck(p,u){
      const peck=beat(u,.55,.31);
      p.set(.32-.27*peck,.45-.34*peck,.57-.53*peck,.16*(1-peck),-.45+.24*peck,-.13*peck,.22+.6*peck);
    },
  ],
  cautious:[
    function brake(p,u){
      const peek=beat(u,.35,.32);
      p.set(.87-.61*peek,.42+.28*swell(u),.08,.46*beat(u,.72,.27),-.1*peek,.14*swell(u),.11+.58*beat(u,.57,.17));
    },
    function widePass(p,u){
      const arc=swell(u);
      p.set(.66+.26*arc,.05+1.18*arc,.15+.17*arc,.72*wave(u),-.16*arc,.21*wave(u),.17+.38*Math.abs(wave(u)));
    },
    function hover(p,u){
      const turn=beat(u,.78,.2);
      p.set(.65-.22*swell(u)+.24*turn,.61-.34*turn,-.05+.12*turn,.13*wave(u)-.58*turn,.12-.19*turn,-.24*turn,.07+.63*turn);
    },
  ],
  curious:[
    function sideEye(p,u){
      const look=swell(u);
      p.set(.43-.16*look,.54+.39*wave(u),.08,.86*look,-.07,.35*look,.18+.18*wave(u)**2);
    },
    function inspectBelow(p,u){
      p.set(.43-.26*swell(u),.42+.3*swell(u),-.37*wave(u),-.19*wave(u),.37*wave(u),-.21*wave(u),.26+.2*swell(u));
    },
    function circleBehind(p,u){
      const cross=swell(u);
      p.set(.42+.23*cross,.19+2.32*cross,.15+.11*wave(u),.7*wave(u),-.16,-.3*wave(u),.25+.46*wave(u)**2);
    },
  ],
  aggressive:[
    function ambush(p,u){
      const hit=beat(u,.74,.19);
      p.set(.91-.9*hit,.39-.3*hit,-.12+.14*hit,-.31*beat(u,.55,.15),.13-.19*hit,-.16*hit,.09+.91*beat(u,.65,.16));
    },
    function slash(p,u){
      const pass=swell(u);
      p.set(.6-.55*pass,.62+.79*wave(u),.21-.22*pass,-.62*wave(u),-.33*wave(u),.34*wave(u),.36+.6*pass);
    },
    function pursuit(p,u){
      const hit=beat(u,.29,.17)+beat(u,.63,.17)+beat(u,.86,.11);
      p.set(.39-.36*hit,.28+.26*wave(2*u),-.13*wave(u),.23*wave(2*u),.26*wave(u),-.21*wave(2*u),.4+.58*hit);
    },
  ],
  // A motion-loving fish matches the jig; the other holds off until it settles.
  chase:[
    function riseWithBait(p,u){
      const rise=swell(u);
      p.set(.49-.36*rise,.23,-.33+.36*rise,.08*wave(u),.28*wave(u),.05,.25+.54*beat(u,.34,.3));
    },
    function turnWithSpoon(p,u){
      p.set(.33-.19*swell(u),.52+.71*wave(u),.12*wave(2*u),.48*wave(u),-.13*wave(2*u),-.34*wave(u),.42+.34*swell(u));
    },
    function cutAcross(p,u){
      const cut=beat(u,.52,.33);
      p.set(.64-.58*cut,1.08-.94*cut,.19-.18*cut,-.47*wave(u),-.24*wave(u),.33*cut,.25+.68*cut);
    },
  ],
  selective:[
    function waitForPause(p,u){
      const lean=beat(u,.65,.3);
      p.set(.66-.42*lean,.52,.21-.18*lean,.42-.36*lean,-.2+.17*lean,.15*lean,.1+.25*lean);
    },
    function smell(p,u){
      const sniff=beat(u,.35,.18)+beat(u,.65,.18);
      p.set(.34-.18*sniff,.33+.17*wave(u),.09-.09*sniff,.14*wave(u),-.24*sniff,.04*wave(u),.13+.14*sniff);
    },
    function turnBack(p,u){
      const turn=swell(u);
      p.set(.36+.35*turn,.28+.6*turn,-.06+.21*turn,1.03*turn,.12-.33*turn,-.27*turn,.15+.37*turn);
    },
  ],
  passive:[
    function glide(p,u){
      p.set(.67-.17*swell(u),.4+.22*wave(u),.06+.08*wave(u),.12*wave(u),.06*wave(u),.07,.06+.33*beat(u,.17,.13));
    },
    function driftDown(p,u){
      p.set(.58+.12*wave(u),.24,.31-.42*swell(u),.12,-.22*wave(u),.04*wave(u),.07+.39*beat(u,.72,.18));
    },
    function finScull(p,u){
      p.set(.49,.39+.16*wave(2*u),.07,.19*wave(u),-.13*swell(u),.2*wave(u),.09);
    },
  ],
  bottom:[
    function sift(p,u){
      const dig=beat(u,.36,.25)+beat(u,.73,.19);
      p.set(.48-.13*dig,.32,.11-.5*dig,.09*wave(u),-.1-.57*dig,.08*wave(u),.16+.26*dig);
    },
    function sweep(p,u){
      p.set(.52-.1*swell(u),.61+.62*wave(u),-.29,.46*wave(u),-.33,.26*wave(u),.28+.16*wave(u)**2);
    },
    function noseUp(p,u){
      const lift=beat(u,.59,.32);
      p.set(.55-.35*lift,.43-.27*lift,-.31+.51*lift,.13,.02+.45*wave(u),-.15*lift,.13+.47*beat(u,.42,.27));
    },
  ],
};

// These poses are applied around an anchored mouth. The three take styles
// share the nod's attack envelope and pulse frequency in 06-fishing.
export function takePose(p,style,v,t){
  const a=sin(t*4),b=sin(t*8),snap=beat(t,.12,.12),settle=Math.exp(-3*t);
  if(style===0){
    // Lift: straighten, turn on the rise or hold the lure nose up.
    if(v===0)p.set(0,.15,0,.24*a,.36*settle-.03,.12*a,.2+.43*settle);
    if(v===1)p.set(0,.19,0,.75*(1-settle),.16+.18*a,.27*(1-settle),.26+.33*snap);
    if(v===2)p.set(0,.27,0,-.17*b,.27+.1*a,-.14*a,.15+.24*beat(t,.31,.17));
  }else if(style===1){
    // Pull down: plunge, slash sideways, or brace and kick.
    if(v===0)p.set(0,.22,0,.21*b,-.16-.37*settle,.14*a,.4+.53*settle);
    if(v===1)p.set(0,.15,0,-.92*(1-settle),-.24+.08*b,-.39*(1-settle),.49+.44*snap);
    if(v===2)p.set(0,.25,0,.28*a,-.21+.17*b,.23*b,.24+.65*Math.max(0,b)**3);
  }else{
    const nip=sin(13*t)**2;
    if(v===0)p.set(0,.29,0,.09*b,-.05-.23*nip,.07,.19+.23*nip);
    if(v===1)p.set(0,.15,0,.34*sin(t*13),-.13,.19*b,.37+.15*b);
    if(v===2)p.set(0,.18,0,.15*a,.13-.19*nip,-.22*sin(t*13),.21+.27*nip);
  }
}

// The initial heading is the actual bearing of the last lunge. A pike
// clamps the prey crosswise before turning, while a suction feeder opens
// and closes in one brief pulse, recovering pitch as it backs away.
export function holdPose(p,gait,seconds,window,v,style){
  takePose(p,style,v,seconds);
  const u=Math.min(1,seconds/Math.max(.15,window));
  if(gait.ambush){
    const carry=1-Math.exp(-4*Math.max(0,seconds-.12));
    const clampDown=1-Math.exp(-24*seconds);
    p.arc=0;
    p.look=(v===1?-1:1)*(.38+.24*(v===2))*carry+.04*beat(u,.66,.20);
    p.pitch=.06*carry-.07*clampDown;
    p.bank=.09*carry;
    p.effort=.08+.72*(1-clampDown)+.25*beat(u,.68,.19);
    return 1-.84*clampDown+.085*beat(u,.68,.15);
  }
  if(gait.suction){
    p.look*=.58;
    p.bank*=.48;
    p.pitch*=gait.sift?.8:.57;
    p.effort*=.58;
    return .065+.90*Math.exp(-seconds*27)+(style===2?.32*beat(seconds,.24,.084):0);
  }
  if(gait.sinuous){
    p.bank*=.39;
    p.pitch*=.46;
  }
  return .18+.76*Math.exp(-seconds*19)+(style===2?.23*sin(13*seconds)**2:0);
}

// The fishing simulation supplies tension, turn, bursts and energy. Keep
// shakes local to the hook instead of displacing the actual run.
export function fightPose(p,s,v,surging){
  const t=s.phaseTime, a=sin(5*t),b=sin(11*t),yaw=Math.sign(s.turn);
  const tilt=(s.reeling ? .16:-.12)+.28*s.tension;
  if(s.energy<.34){
    const kick=beat((t*.67)%1,.74,.17);
    if(v===0)p.set(0,0,0,.1*a,.35+tilt,.45+.22*a,.07+.29*kick);   // list and recover
    if(v===1)p.set(0,0,0,-.27*yaw*kick,tilt+.24*kick,.25*a,.09+.51*kick);
    if(v===2)p.set(0,0,0,.36*sin(t*2),tilt+.35+.1*a,-.52+.16*a,.05+.08*a*a);
  }else if(surging){
    if(v===0)p.set(0,0,0,yaw*.52,.14-.47*s.pull,.43*yaw,.93);     // dive
    if(v===1)p.set(0,0,0,.48*b,tilt+.19*a,.32*a,.74+.21*b);       // head shakes
    if(v===2)p.set(0,0,0,-.65*yaw+.24*a,.31+.2*b,-.61*yaw,1);    // broadside
  }else{
    if(v===0)p.set(0,0,0,.21*a,tilt,-.08*a,.2+.24*s.tension);
    if(v===1)p.set(0,0,0,.11*b,tilt+.19*a,.28*a,.14+.39*Math.max(0,b));
    if(v===2)p.set(0,0,0,-.34*yaw,tilt-.18,-.34*yaw+.11*b,.32+.1*b);
  }
}

// Short field notes describe the visible movement, without displaying the
// hidden bite roll, stats, species or weight.
const notes={
  hungry:['Голодная · два броска','Голодная · подхват снизу','Голодная · бросок сверху'],
  cautious:['Осторожная · тормозит','Осторожная · идёт по дуге','Осторожная · замирает'],
  curious:['Любопытная · смотрит боком','Любопытная · меняет глубину','Любопытная · обходит сзади'],
  aggressive:['Агрессивная · из засады','Агрессивная · боковой бросок','Агрессивная · серия рывков'],
  selective:['Ждёт паузу','Присматривается вблизи','Отворачивается и возвращается'],
  chase:['Идёт за подъёмом','Повторяет вираж','Идёт наперерез'],
  passive:['Пассивная · скользит','Пассивная · опускается','Пассивная · зависает'],
  bottom:['Ищет корм в иле','Прочёсывает дно','Поднимается от дна'],
  fight:['Держит натяжение','Бьёт хвостом','Упирается боком'],
  surge:['Рывок в глубину','Трясёт головой','Резкий разворот'],
  tired:['Устала · кренится на бок','Устала · редкие толчки','Устала · идёт головой вверх'],
  escape:['Уходит по дуге','Ныряет и уходит','Уходит зигзагом'],
};
export function movementNote(a){
  if(!a)return '';
  // Keep the last observation through contact. Neither a tap nor a firm
  // take changes the text or gives away a timing window.
  if(a.state==='take')return a.lastObservation??'';
  const stalking=a.fish.id==='pike' && a.state in approachPoses;
  a.lastObservation=stalking?(a.effort>.20?'Щука · скользит':'Щука · в засаде'):notes[a.state]?.[a.variant]??'';
  return a.lastObservation;
}

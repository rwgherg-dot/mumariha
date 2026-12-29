// Each stroke drives the same spring, underwater drop and bite timing as manual play.
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
const pulse=(t,up,down)=>smooth(t/up)*(1-smooth((t-up)/down));
const patterns={
  tremor:{name:'Дрожь',duration:1.55,rest:1.75,
    lift:t=>(.13+.14*t+.08*Math.sin(2*Math.PI*4*t))*pulse(t,1.12,.43)},
  stairs:{name:'Ступенька',duration:2.15,rest:2.1,
    lift:t=>.23*(smooth(t/.21)+smooth((t-.53)/.21)+smooth((t-1.06)/.21))*(1-smooth((t-1.54)/.61))},
  glide:{name:'Плавная',duration:2.75,rest:2.5,lift:t=>.62*pulse(t,1.85,.9)},
  fall:{name:'Сброс',duration:.88,rest:3.1,lift:t=>.8*pulse(t,.65,.23)},
  sweep:{name:'Взмах',duration:.73,rest:3.6,lift:t=>.96*pulse(t,.22,.51)},
  double:{name:'Двойная',duration:1.18,rest:3.4,lift:t=>.56*pulse(t,.15,.32)+.84*pulse(t-.52,.19,.47)},
  manual:{name:'Ручная'}
};
const choices={
  balance:['sweep','double','stairs','manual'],
  spoon:['fall','sweep','double','manual'],
  jig:['tremor','stairs','glide','manual'],
  bait:['glide','tremor','stairs','manual']
};

export function createJigPatterns(){
  let family='jig',id='tremor',time=0,active=false,held=false,queued=false;
  function reset(){
    time=0;active=held=queued=false;
  }
  function select(kind){
    family=kind in choices?kind:'jig';
    let saved;
    try{saved=localStorage.getItem('mumariha.jig.'+family);}catch{}
    id=choices[family].includes(saved)?saved:choices[family][0];
    reset();
  }
  function cycle(){
    const list=choices[family];
    id=list[(list.indexOf(id)+1)%list.length];
    try{localStorage.setItem('mumariha.jig.'+family,id);}catch{}
    reset();
    return patterns[id].name;
  }
  function press(value){
    held=value;
    if(value&&(!active||time>=patterns[id].duration))queued=true;
  }
  function step(dt,ready){
    if(!ready)return 0;
    if(!active&&(held||queued)){active=true;queued=false;time=0;}
    if(!active)return 0;
    const mode=patterns[id];
    time+=dt;
    if(time>=mode.duration+mode.rest){active=false;time=0;return 0;}
    return time<mode.duration?mode.lift(time):0;
  }
  return {select,cycle,reset,press,step,
    get manual(){return id==='manual';},
    get name(){return patterns[id].name;},
    get running(){return active;},
    get pause(){return active&&time>=patterns[id].duration;},
    get remaining(){return active?Math.max(0,patterns[id].duration+patterns[id].rest-time):0;}
  };
}

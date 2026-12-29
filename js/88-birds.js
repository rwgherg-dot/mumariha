import * as T from 'three';
import { mobile } from './66-mobile.js';

// A single dynamic mesh for the entire flock. Local +Z points along the flight path.
export function createBirds(scene){
  const count=mobile?6:10,points=22;
  const geometry=new T.BufferGeometry(),indices=[];
  const vertices=new T.BufferAttribute(new Float32Array(count*points*3),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',vertices);
  for(let i=0;i<count;i++){
    const start=i*points;
    for(const n of [0,1,2,0,2,3,0,3,4,0,4,1,5,2,1,5,3,2,5,4,3,5,1,4,5,6,7,5,7,8,0,9,1,0,3,9])indices.push(start+n);
    for(const wing of [10,16]){
      for(const n of [0,1,2,1,3,2,2,3,4,3,5,4])indices.push(start+wing+n);
    }
  }
  geometry.setIndex(indices);
  const material=new T.MeshBasicMaterial({color:0x34414b,side:T.DoubleSide,transparent:true,depthWrite:false});
  material.forceSinglePass=true;
  const flock=new T.Mesh(geometry,material);
  flock.name='Вороны над заливом';flock.frustumCulled=false;flock.visible=false;
  scene.add(flock);
  let next=-1,x=0,z=0,flight=0,last=-1,heading=0;
  function update(weather,position){
    const t=weather.lakeSeconds;
    if(last>t||next<0){next=t;flight=t-4;x=position.x;z=position.z;heading=.67;}
    last=t;
    if(t<next || !Number.isFinite(t))return;
    next=t+1/(mobile?24:40);
    if(t-flight>34){
      flight=t;x=position.x;z=position.z;heading+=2.4;
    }
    const age=t-flight;
    const visibility=Math.min(1,age/3,(26-age)/4)*T.MathUtils.smoothstep(weather.light,.15,.65)*(1-weather.storm);
    flock.visible=visibility>.02;
    if(!flock.visible)return;
    material.opacity=visibility;
    flock.position.set(x,0,z);flock.rotation.y=heading;
    for(let i=0;i<count;i++){
      const side=i%2?1:-1,k=(i+1)>>1;
      const a=age-k*.35,turn=.46*Math.sin(a*.32);
      const ox=side*k*2.35+9*Math.sin(a*.32)+1.3*Math.sin(a*.64+i);
      const oy=13+2.6*Math.sin(a*.42+i*.38)+i*.46;
      const oz=(a-12)*7.2-k*.63;
      const c=Math.cos(turn),s=Math.sin(turn);
      const point=(n,u,v,w)=>vertices.setXYZ(i*points+n,ox+c*u+s*w,oy+v+.12*u*Math.cos(a*.32),oz+c*w-s*u);
      point(0,0,.03,.24);point(1,-.078,0,.04);point(2,0,.085,.02);
      point(3,.078,0,.04);point(4,0,-.07,0);point(5,0,.01,-.19);
      point(6,-.095,.03,-.33);point(7,0,.02,-.36);point(8,.095,.03,-.33);point(9,0,.093,.15);
      const beat=t*(22+i*.21)+i*2;
      const effort=T.MathUtils.smoothstep(Math.sin(t*1.78+i*.7),-.72,.15);
      const shoulder=.12+effort*.52*Math.sin(beat);
      const tip=shoulder-.19+effort*.47*Math.sin(beat-.87);
      const reach=.29*Math.cos(shoulder),rise=.29*Math.sin(shoulder);
      for(const side of [-1,1]){
        const base=side<0?10:16;
        point(base,side*.046,.02,.11);point(base+1,side*.048,0,-.12);
        point(base+2,side*reach,rise,.135);point(base+3,side*reach,rise,-.08);
        point(base+4,side*(reach+.28*Math.cos(tip)),rise+.28*Math.sin(tip),-.09);
        point(base+5,side*(reach+.20*Math.cos(tip)),rise+.20*Math.sin(tip),-.17);
      }
    }
    vertices.needsUpdate=true;
  }
  return {update};
}

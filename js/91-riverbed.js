import * as T from 'three';
import { mobile } from './66-mobile.js';

const clamp=T.MathUtils.clamp;
const sandVertex=`
  varying vec3 p;
  varying vec3 n;
  void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    n=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const sandFragment=`
  varying vec3 p;
  varying vec3 n;
  uniform float seconds, day, lamp, ceiling, murk;
  uniform vec3 waterColor;
  uniform vec2 seed;
  float hash(vec2 q){
    vec3 v=fract(q.xyx*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float noise(vec2 q){
    vec2 i=floor(q), f=fract(q);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
  }
  void main(){
    vec2 q=p.xz+seed;
    float distanceToEye=length(cameraPosition-p);
    float broad=noise(q*1.6)+.45*noise(q*5.);
    float grit=noise(q*62.);
    float r=length(p.xz);
    float lightPool=exp(-r*r*1.2);
    float torch=lamp*exp(-r*r*.64)/(1.+.33*distanceToEye*distanceToEye);
    float waves=sin(q.x*13.+sin(q.y*9.+seconds*.37)*2.+seconds*.25)
      +sin(q.y*15.+sin(q.x*6.-seconds*.28)*2.);
    float caustic=pow(max(0.,1.-abs(waves)*.75),5.);
    vec3 color;
    if(ceiling>.5){
      float veins=1.-smoothstep(.0,.032,abs(broad-.71));
      color=mix(vec3(.087,.25,.29),vec3(.46,.69,.66),min(1.,broad))*(.1+day*.94);
      color*=.81+grit*.17+veins*.18;
      color+=vec3(.79,.94,.96)*(.15+day*2.)*(1.-smoothstep(.07,.1,r));
    }else{
      color=mix(vec3(.095,.11,.061),vec3(.39,.32,.195),smoothstep(.12,1.35,broad));
      color*=.55+.58*grit+.18*noise(q*22.);
      color*=.65+.55*max(0.,dot(normalize(n),normalize(vec3(-.55,.9,.3))));
      color*=vec3(.54,.91,.94)*day*(.55+.45*lightPool+.14*caustic)+vec3(.055,.105,.115);
      color+=vec3(.45,.44,.28)*torch*(.49+.43*grit);
    }
    float visibility=exp(-pow(distanceToEye*murk,2.));
    gl_FragColor=vec4(mix(waterColor,color,visibility),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createRiverbed(scene,world,waterColor){
  const uniforms={seconds:{value:0},day:{value:1},lamp:{value:0},murk:{value:.3},
    waterColor:{value:waterColor},seed:{value:new T.Vector2()}};
  function surface(ceiling){
    const cuts=ceiling?1:mobile?42:68;
    const geometry=new T.PlaneGeometry(26,26,cuts,cuts);
    geometry.rotateX(-Math.PI/2);
    const mat=new T.ShaderMaterial({vertexShader:sandVertex,fragmentShader:sandFragment,
      uniforms:{...uniforms,ceiling:{value:Number(ceiling)}},side:T.DoubleSide});
    const mesh=new T.Mesh(geometry,mat);
    scene.add(mesh);return mesh;
  }
  const floor=surface(false),ice=surface(true);
  ice.position.y=.015;
  const amount=mobile?125:290,tufts=mobile?32:61;
  const stones=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.99}),amount);
  const wood=new T.InstancedMesh(new T.CylinderGeometry(.56,1,1,7),new T.MeshStandardMaterial({color:0x544839,roughness:.95}),23);
  scene.add(stones,wood);
  const grassGeo=new T.BufferGeometry();
  const leafCount=tufts*6,leafPositions=new Float32Array(leafCount*10*3);
  const leafColors=new Float32Array(leafPositions.length),leafIndices=[];
  for(let i=0;i<leafCount;i++)for(let k=0;k<4;k++){
    const j=i*10+2*k;leafIndices.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  grassGeo.setAttribute('position',new T.BufferAttribute(leafPositions,3));
  grassGeo.setAttribute('color',new T.BufferAttribute(leafColors,3));
  grassGeo.setIndex(leafIndices);
  const weeds=new T.Mesh(grassGeo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  scene.add(weeds);
  const dummy=new T.Object3D(),tint=new T.Color(),up=new T.Vector3(0,1,0);
  // Scattered light below the opening in the ice. A single tapered volume
  // is depth-tested against the school and the lake bed.
  const beamGeometry=new T.CylinderGeometry(.078,.74,1,mobile?12:24,1,true);
  beamGeometry.translate(0,-.5,0);
  const beamMaterial=new T.ShaderMaterial({
    uniforms:{day:uniforms.day,seconds:uniforms.seconds},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.BackSide,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float day,seconds;
      varying vec2 v;
      void main(){
        float rays=.8+.13*sin(v.x*56.55+seconds*.4)+.07*sin(v.x*131.95-seconds*.3);
        float strength=day*rays*mix(.024,.20,v.y*v.y);
        gl_FragColor=vec4(.59,.91,.94,strength);
      }`
  });
  const beam=new T.Mesh(beamGeometry,beamMaterial);scene.add(beam);
  let seed=1;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function build(origin){
    seed=(Math.round(origin.x*100)*7411^Math.round(origin.z*100)*3119)>>>0;
    uniforms.seed.value.set(origin.x%75,origin.z%75);
    const depth=world.depthAt(origin.x,origin.z);
    beam.scale.set(1,depth+.2,1);
    const height=(x,z)=>-world.depthAt(origin.x+x,origin.z+z)+
      (.042*Math.sin(2.4*x+origin.x)*Math.cos(2.7*z)+.064*Math.sin(z*1.25+x))*
      clamp((x*x+z*z)*2,0,1);
    const v=floor.geometry.attributes.position;
    for(let i=0;i<v.count;i++)v.setY(i,height(v.getX(i),v.getZ(i)));
    v.needsUpdate=true;
    floor.geometry.computeVertexNormals();floor.geometry.computeBoundingSphere();
    for(let i=0;i<amount;i++){
      const a=rand()*6.283,r=.21+rand()**1.25*5.7,x=r*Math.sin(a),z=r*Math.cos(a);
      const size=(.011+.13*rand()**4)*Math.min(1,r);
      dummy.position.set(x,height(x,z),z);
      dummy.scale.set(size,.48*size,size*(.55+rand()));
      dummy.rotation.set(rand()*.52,a,rand()*.45);dummy.updateMatrix();
      stones.setMatrixAt(i,dummy.matrix);
      stones.setColorAt(i,tint.setHSL(.07+rand()*.14,.12+rand()*.21,.19+rand()*.25));
    }
    stones.instanceMatrix.needsUpdate=stones.instanceColor.needsUpdate=true;
    stones.computeBoundingSphere();
    for(let i=0;i<tufts;i++){
      const a=rand()*6.283,r=.95+rand()*4.6,x=r*Math.sin(a),z=r*Math.cos(a);
      const y=height(x,z)-.06,h=(.15+.66*rand())*clamp(1.3-depth*.073,.32,1);
      for(let j=0;j<6;j++){
        const angle=rand()*6.283,dx=Math.sin(angle),dz=Math.cos(angle),size=h*(.52+.55*rand());
        const bend=rand()*.6;
        for(let k=0;k<5;k++)for(let side=0;side<2;side++){
          const t=k*.25,width=(side-.5)*(.032-.03*t),lean=size*t*t*bend+.03;
          const n=((i*6+j)*10+2*k+side)*3;
          leafPositions[n]=x+dx*lean+dz*width+.07*t*t;
          leafPositions[n+1]=y+size*t;
          leafPositions[n+2]=z+dz*lean-dx*width;
          tint.setHSL(.17+.023*j,.35,.095+.21*t);
          tint.toArray(leafColors,n);
        }
      }
    }
    grassGeo.attributes.position.needsUpdate=grassGeo.attributes.color.needsUpdate=true;
    grassGeo.computeVertexNormals();grassGeo.computeBoundingSphere();
    let branch=0;
    function limb(start,dir,radius){
      dummy.position.copy(start).addScaledVector(dir,.5);
      dummy.scale.set(radius,dir.length(),radius);
      dummy.quaternion.setFromUnitVectors(up,dir.clone().normalize());dummy.updateMatrix();
      wood.setMatrixAt(branch++,dummy.matrix);
    }
    for(let i=0;i<2;i++){
      const side=i?1:-1,z=-1.05-rand()*1.7;
      const start=new T.Vector3(side*3.2,height(side*3.2,z)+.04,z);
      const axis=new T.Vector3(-side*2.52,.23+rand()*.22,-.57);
      limb(start,axis,.105);
      for(let k=0;k<5;k++){
        const from=start.clone().addScaledVector(axis,(k+rand())/5);
        const dir=new T.Vector3(-side*(.23+.46*rand()),.13+rand()*.55,rand()-.5);
        limb(from,dir,.03);
        limb(from.addScaledVector(dir,.68),new T.Vector3(.13,.21,-.18),.01);
      }
    }
    wood.count=branch;wood.instanceMatrix.needsUpdate=true;wood.computeBoundingSphere();
  }
  const dots=new T.BufferGeometry(),dust=new Float32Array((mobile?190:410)*3);
  for(let i=0;i<dust.length;i++)dust[i]=(rand()-.5)*6;
  dots.setAttribute('position',new T.BufferAttribute(dust,3));
  const flecks=new T.Points(dots,new T.PointsMaterial({color:0xcbecda,size:.005,transparent:true,
    opacity:.32,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(flecks);
  return {build,update(t,day,lamp,murk,camera){
    uniforms.seconds.value=t;uniforms.day.value=day;uniforms.lamp.value=lamp;uniforms.murk.value=murk;
    flecks.position.copy(camera.position);
    flecks.position.x+=.39*Math.sin(t*.23);flecks.position.y+=.21*Math.sin(t*.14);
    flecks.rotation.y=t*.026;
    flecks.material.opacity=.14+.25*day+.24*lamp;
  }};
}

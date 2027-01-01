import {bottomHabitat} from './105-lake.js';
import { createSubmergedCover } from './102-submerged-cover.js?v=lake2';
import * as T from 'three';
import { mobile } from './66-mobile.js';

const clamp=T.MathUtils.clamp;
const shadowSlots=mobile?3:6;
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
  uniform vec3 beamDirection;
  uniform vec2 shaftSlope;
  uniform float directSun,amber;
  uniform vec4 fishShadow,logs[3],openings[5];
  uniform vec2 fishAxis;
  uniform vec4 smallShade[${shadowSlots}];
  uniform vec2 smallAxis[${shadowSlots}];
  uniform int shadeCount;
  float footprint(vec4 shape,vec2 axis){
    vec2 d=(p.xz-shape.xy)*shape.z;
    float along=dot(d,axis),across=dot(d,vec2(-axis.y,axis.x));
    return shape.w*exp(-along*along*5.-across*across*38.);
  }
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
    float depth=max(0.,-p.y);
    vec2 spread=shaftSlope*depth;
    float cone=dot(normalize(p-cameraPosition),beamDirection);
    float torch=lamp*smoothstep(.86,.99,cone)/(1.+.33*distanceToEye*distanceToEye);
    float waves=sin(q.x*13.+sin(q.y*9.+seconds*.37)*2.+seconds*.25)
      +sin(q.y*15.+sin(q.x*6.-seconds*.28)*2.);
    float caustic=pow(max(0.,1.-abs(waves)*.75),5.);
    float shafts=0.;
    for(int k=0;k<5;k++){
      vec4 hole=openings[k];
      if(hole.w<=0.)continue;
      vec2 delta=p.xz-hole.xy-spread;
      float radius=hole.z+depth*mix(.19,.084,directSun);
      float profile=1.-smoothstep(.12,1.,length(delta)/radius);
      float area=clamp(hole.z/.09,.64,1.45);
      shafts+=profile*hole.w*mix(area,1.,ceiling);
    }
    vec3 color;
    if(ceiling>.5){
      float veins=1.-smoothstep(.0,.032,abs(broad-.71));
      color=mix(vec3(.087,.25,.29),vec3(.46,.69,.66),min(1.,broad))*(.1+day*.94);
      color*=.81+grit*.17+veins*.18;
      color+=vec3(.79,.94,.96)*(.15+day*2.)*shafts;
      color+=vec3(.24,.33,.31)*torch;
    }else{
      color=mix(vec3(.095,.11,.061),vec3(.39,.32,.195),smoothstep(.12,1.35,broad));
      color*=.55+.58*grit+.18*noise(q*22.);
      vec3 incoming=normalize(vec3(-shaftSlope.x,1.,-shaftSlope.y));
      float relief=max(0.,dot(normalize(n),incoming));
      color*=mix(.78+.36*relief,.57+.72*relief,directSun);
      vec3 cool=vec3(.54,.91,.94);
      vec3 transmitted=mix(cool,vec3(1.,.72,.38),amber);
      float caustics=directSun*(.035+.13*min(1.,shafts))*caustic;
      float pools=shafts*(.26+.85*directSun)/(1.+.076*depth*depth);
      color*=day*(cool*.55+transmitted*(pools+caustics))+vec3(.047,.094,.108);
      color+=vec3(.45,.44,.28)*torch*(.49+.43*grit);
      for(int i=0;i<3;i++){
        vec2 root=p.xz-logs[i].xy,stem=logs[i].zw-logs[i].xy;
        float u=clamp(dot(root,stem)/max(.00001,dot(stem,stem)),0.,1.);
        vec2 gap=root-stem*u;
        color*=1.-(.57-.24*u)*exp(-dot(gap,gap)*(11.+13.*u));
      }
      float shade=footprint(fishShadow,fishAxis);
      if(distanceToEye<5.){
        for(int i=0;i<${shadowSlots};i++){
          if(i>=shadeCount)break;
          shade=max(shade,footprint(smallShade[i],smallAxis[i]));
        }
      }
      color*=1.-shade;
    }
    float visibility=exp(-pow(distanceToEye*murk,2.));
    gl_FragColor=vec4(mix(waterColor,color,visibility),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createRiverbed(scene,world,waterColor){
  const uniforms={seconds:{value:0},day:{value:1},lamp:{value:0},murk:{value:.3},
    waterColor:{value:waterColor},seed:{value:new T.Vector2()},
    shaftSlope:{value:new T.Vector2()},directSun:{value:0},amber:{value:0},
    beamDirection:{value:new T.Vector3()},fishShadow:{value:new T.Vector4(0,0,0,0)},
    fishAxis:{value:new T.Vector2(1,0)},shadeCount:{value:0},
    smallShade:{value:Array.from({length:shadowSlots},()=>new T.Vector4())},
    smallAxis:{value:Array.from({length:shadowSlots},()=>new T.Vector2())}};
  function surface(ceiling){
    const cuts=ceiling?1:mobile?42:68;
    const geometry=new T.PlaneGeometry(26,26,cuts,cuts);
    geometry.rotateX(-Math.PI/2);
    const mat=new T.ShaderMaterial({vertexShader:sandVertex,fragmentShader:sandFragment,
      uniforms:{...uniforms,ceiling:{value:Number(ceiling)}},side:T.DoubleSide});
    const mesh=new T.Mesh(geometry,mat);
    scene.add(mesh);return mesh;
  }
  const cover=createSubmergedCover(scene,height);
  uniforms.logs={value:cover.shade};
  uniforms.openings={value:Array.from({length:5},()=>new T.Vector4(0,0,.1,0))};
  const floor=surface(false),ice=surface(true);
  // Sample the very triangles visible on screen, including small sand ridges.
  // Avoid repeated world coastline/noise queries for every swimmer.
  const cuts=floor.geometry.parameters.widthSegments;
  const vertices=floor.geometry.attributes.position;
  function height(x,z){
    const u=clamp((x+13)*cuts/26,0,cuts-.00001);
    const v=clamp((z+13)*cuts/26,0,cuts-.00001);
    const i=Math.floor(u),j=Math.floor(v),index=j*(cuts+1)+i;
    const dx=u-i,dz=v-j;
    const b=vertices.getY(index+1),c=vertices.getY(index+cuts+1);
    return dx+dz<=1
      ? vertices.getY(index)*(1-dx-dz)+b*dx+c*dz
      : vertices.getY(index+cuts+2)*(dx+dz-1)+b*(1-dz)+c*(1-dx);
  }
  ice.position.y=.015;
  const amount=mobile?125:290,tufts=mobile?32:61;
  const stones=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:.99}),amount);
  scene.add(stones);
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
  const sway=new Float32Array(leafCount*10);
  for(let i=0;i<sway.length;i++)sway[i]=(Math.floor((i%10)/2)*.25)**2;
  grassGeo.setAttribute('tipFlex',new T.BufferAttribute(sway,1));
  weeds.material.onBeforeCompile=shader=>{
    shader.uniforms.seconds=uniforms.seconds;
    shader.vertexShader='uniform float seconds; attribute float tipFlex;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float t=seconds*1.14+position.z*2.7-position.x*1.28+position.y*1.7;
      transformed.xz+=tipFlex*vec2(.042*sin(t)+.011*cos(t*2.1),.024*sin(.71*t));
    `);
  };
  scene.add(weeds);
  const dummy=new T.Object3D(),tint=new T.Color();
  // Scattered light below the opening in the ice. A single tapered volume
  // is depth-tested against the school and the lake bed.
  const beamGeometry=new T.CylinderGeometry(.09,.09,1,mobile?12:24,1,true);
  beamGeometry.translate(0,-.5,0);
  const beamMaterial=new T.ShaderMaterial({
    uniforms:{day:uniforms.day,seconds:uniforms.seconds,shaftSlope:uniforms.shaftSlope,directSun:uniforms.directSun,amber:uniforms.amber},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.BackSide,
    vertexShader:`
      varying vec2 v;
      varying float strength;
      uniform vec2 shaftSlope;
      uniform float directSun;
      void main(){
        v=uv;
        vec4 pt=modelMatrix*vec4(position,1.);
        float d=max(0.,-pt.y);
        float width=length(modelMatrix[0].xyz);
        // Shear the vertical column along the refracted ray. Its widening
        // footprint and the light patch on the bed share the same slope.
        pt.xz+=d*(shaftSlope+normalize(position.xz)*mix(.19,.084,directSun));
        strength=min(1.,width*width)/(1.+.28*d+.072*d*d);
        gl_Position=projectionMatrix*viewMatrix*pt;
      }`,
    fragmentShader:`
      uniform float day,seconds,directSun,amber;
      varying vec2 v;
      varying float strength;
      void main(){
        float rays=.8+.13*sin(v.x*56.55+seconds*.4)+.07*sin(v.x*131.95-seconds*.3);
        float alpha=day*rays*strength*(.051+.16*directSun);
        vec3 glow=mix(vec3(.59,.91,.94),vec3(1.,.74,.44),amber);
        gl_FragColor=vec4(glow,alpha);
      }`
  });
  const beam=new T.Mesh(beamGeometry,beamMaterial);beam.frustumCulled=false;scene.add(beam);
  const rays=[beam];
  for(let i=1;i<5;i++){const m=beam.clone();rays.push(m);scene.add(m);}
  let refreshed=-1,station=null;
  function openings(hole,all,t){
    if(hole===station&&t>=refreshed&&t-refreshed<.33)return;
    station=hole;refreshed=t;
    const dist=h=>h.position.distanceToSquared(hole.position);
    const nearby=[hole,...all.filter(h=>h!==hole&&dist(h)<100).sort((a,b)=>dist(a)-dist(b)).slice(0,4)];
    rays.forEach((ray,i)=>{
      const h=nearby[i],u=uniforms.openings.value[i];
      if(!h){ray.visible=false;u.w=0;return;}
      const x=h.position.x-hole.position.x,z=h.position.z-hole.position.z;
      const light=(1-T.MathUtils.smoothstep(h.snow||0,.15,.86))*((h.tipUp||h.remoteTipUp) ? .08 : 1);
      const radius=(h.diameter||180)/2000;
      u.set(x,z,radius,light);
      ray.visible=light>.02;
      ray.position.set(x,0,z);
      const width=(radius/.09)**.6*Math.sqrt(light);
      ray.scale.set(width,1.4-height(x,z),width);
    });
  }
  let seed=1;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function build(origin){
    silt.reset();
    seed=(Math.round(origin.x*100)*7411^Math.round(origin.z*100)*3119)>>>0;
    uniforms.seed.value.set(origin.x%75,origin.z%75);
    const depth=world.depthAt(origin.x,origin.z);
    const habitat=bottomHabitat(origin.x,origin.z);
    beam.scale.set(1,depth+.2,1);
    const relief=(x,z)=>-world.depthAt(origin.x+x,origin.z+z)+
      (.042*Math.sin(2.4*x+origin.x)*Math.cos(2.7*z)+.064*Math.sin(z*1.25+x))*
      clamp((x*x+z*z)*2,0,1);
    const v=floor.geometry.attributes.position;
    for(let i=0;i<v.count;i++)v.setY(i,relief(v.getX(i),v.getZ(i)));
    v.needsUpdate=true;
    floor.geometry.computeVertexNormals();floor.geometry.computeBoundingSphere();
    for(let i=0;i<amount;i++){
      const a=rand()*6.283,r=.21+rand()**1.25*5.7,x=r*Math.sin(a),z=r*Math.cos(a);
      const size=(.011+(.095+.24*habitat.rocks)*rand()**4)*Math.min(1,r);
      dummy.position.set(x,height(x,z),z);
      dummy.scale.set(size,.48*size,size*(.55+rand()));
      dummy.rotation.set(rand()*.52,a,rand()*.45);dummy.updateMatrix();
      stones.setMatrixAt(i,dummy.matrix);
      stones.setColorAt(i,tint.setHSL(.07+rand()*.14,.12+rand()*.21,.19+rand()*.25));
    }
    stones.instanceMatrix.needsUpdate=stones.instanceColor.needsUpdate=true;
    stones.computeBoundingSphere();
    for(let i=0;i<tufts;i++){
      const around=i%5, a=around*1.257+Math.sin(origin.z*.82+around)*.37+rand()*.48;
      const r=1.02+rand()**2*4.4,x=r*Math.sin(a),z=r*Math.cos(a);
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
    cover.build(rand,depth,habitat.wood,origin);
  }
  const dots=new T.BufferGeometry(),dust=new Float32Array((mobile?190:410)*3);
  for(let i=0;i<dust.length;i++)dust[i]=(rand()-.5)*6;
  dots.setAttribute('position',new T.BufferAttribute(dust,3));
  const flecks=new T.Points(dots,new T.PointsMaterial({color:0xcbecda,size:.005,transparent:true,
    opacity:.32,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(flecks);
  const silt=createSilt(scene);
  // Share one pass with the existing lake bed. Only near-bottom swimmers
  // produce a legible shadow through the scattering water.
  const gaps=new Float32Array(shadowSlots);
  function clearShades(){uniforms.shadeCount.value=0;}
  function castShade(model){
    const {x,y,z}=model.position;
    if(x*x+z*z>16)return;
    const length=(model.userData.bodyLength??.27)*model.scale.x;
    const gap=Math.max(0,y-height(x,z)-length*.115);
    if(gap>.46)return;
    let i=uniforms.shadeCount.value;
    if(i===shadowSlots){
      i=0;
      for(let j=1;j<shadowSlots;j++)if(gaps[j]>gaps[i])i=j;
      if(gap>=gaps[i])return;
    }else uniforms.shadeCount.value++;
    gaps[i]=gap;
    uniforms.smallShade.value[i].set(x,z,1/(length+gap*.74),.43*Math.exp(-gap*6.2));
    uniforms.smallAxis.value[i].set(Math.cos(model.rotation.y),-Math.sin(model.rotation.y));
  }
  // Share the camera hole's existing light footprint with the fish rigs.
  // Its centre is always the local origin, including after a camera move.
  const scales={
    boreAxis:uniforms.shaftSlope,
    boreStrength:{value:new T.Vector4()},
  };
  return {build,height,openings,clearShades,castShade,scales,update(t,day,lamp,murk,camera,actor,bait,dt,pixels,shaft,beamPower,warm){
    const slope=uniforms.shaftSlope.value.copy(shaft).multiplyScalar(beamPower);
    for(let i=0;i<uniforms.shadeCount.value;i++){
      const s=uniforms.smallShade.value[i];
      s.x+=slope.x*gaps[i];s.y+=slope.y*gaps[i];
    }
    const hole=uniforms.openings.value[0];
    scales.boreStrength.value.set(hole.z,day*hole.w,beamPower,warm);
    uniforms.directSun.value=beamPower;
    uniforms.amber.value=warm;
    camera.getWorldDirection(uniforms.beamDirection.value);
    const shade=uniforms.fishShadow.value;
    if(actor){
      const {x,y,z}=actor.group.position;
      const gap=Math.max(0,y-height(x,z)-actor.girth);
      const stretch=1/(actor.length+gap*(.96-.42*beamPower));
      shade.set(x+gap*slope.x,z+gap*slope.y,stretch,(.43+.22*beamPower)*Math.exp(-gap*3.86));
      uniforms.fishAxis.value.set(Math.cos(actor.yaw),-Math.sin(actor.yaw));
    }else shade.w=0;
    silt.update(actor,bait,height,day,lamp,dt,pixels);
    uniforms.seconds.value=t;uniforms.day.value=day;uniforms.lamp.value=lamp;uniforms.murk.value=murk;
    flecks.position.copy(camera.position);
    flecks.position.x+=.39*Math.sin(t*.23);flecks.position.y+=.21*Math.sin(t*.14);
    flecks.rotation.y=t*.026;
    flecks.material.opacity=.14+.25*day+.24*lamp;
  }};
}

// Short clouds of disturbed sediment. A fixed ring of soft points services
// both the tackle and the fish. No per-frame geometry or texture creation.
function createSilt(scene){
  const count=mobile?32:72;
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const age=new T.BufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage);
  const velocity=new Float32Array(count*3);
  geometry.setAttribute('position',positions);
  geometry.setAttribute('age',age);
  const uniforms={brightness:{value:1},pixels:{value:1}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute float age;
      uniform float pixels;
      varying float strength;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        float size=(.016+.083*age)*pixels*projectionMatrix[1][1]*.5/max(.18,-v.z);
        gl_PointSize=clamp(size,1.,86.);
        strength=smoothstep(.0,.085,age)*(1.-smoothstep(.16,1.,age))*.22;
      }`,
    fragmentShader:`
      uniform float brightness;
      varying float strength;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float alpha=strength*pow(max(0.,1.-dot(d,d)),2.);
        gl_FragColor=vec4(vec3(.58,.54,.39)*brightness,alpha);
      }`
  });
  const points=new T.Points(geometry,material);
  points.frustumCulled=false;scene.add(points);
  let head=0,cooldown=0,onBed=false;
  function reset(){
    age.array.fill(1);points.visible=false;onBed=false;cooldown=0;
  }
  function puff(x,y,z,power){
    const n=Math.ceil((mobile?5:9)*power);
    for(let i=0;i<n;i++){
      const index=head++%count;
      const angle=head*2.39996,speed=(.04+.026*(index%5))*power;
      positions.setXYZ(index,x+.019*Math.cos(angle),y+.009,z+.019*Math.sin(angle));
      velocity[index*3]=Math.cos(angle)*speed;
      velocity[index*3+1]=(.042+.024*(index%4))*power;
      velocity[index*3+2]=Math.sin(angle)*speed;
      age.setX(index,0);
    }
    points.visible=true;
  }
  function update(a,bait,height,day,lamp,dt,pixels){
    cooldown-=dt;
    const touch=bait&&bait.y-height(bait.x,bait.z)<.016;
    if(touch&&!onBed)puff(bait.x,bait.y,bait.z,.61);
    onBed=Boolean(touch);
    if(a&&cooldown<=0){
      const feeding=(a.state==='bottom'||(a.gait.sift&&a.gape>.29&&a.state!=='escape'))&&
        a.mouth.y-height(a.mouth.x,a.mouth.z)<.037;
      const pos=a.group.position;
      const tailX=pos.x-.39*a.length*Math.cos(a.yaw);
      const tailZ=pos.z+.39*a.length*Math.sin(a.yaw);
      const floor=height(tailX,tailZ);
      if(feeding){
        puff(a.mouth.x,a.mouth.y,a.mouth.z,.66);cooldown=.34;
      }else if(a.effort>.46&&pos.y-.39*a.length*Math.sin(a.pitch)-floor<a.girth+.08){
        puff(tailX,floor,tailZ,.65+.63*a.effort);cooldown=.17;
      }
    }
    if(!points.visible)return;
    const v=positions.array;
    let live=0;
    for(let i=0;i<count;i++){
      if(age.array[i]>=1)continue;
      live++;
      const u=age.array[i]=Math.min(1,age.array[i]+dt*(.55+.04*(i%4)));
      const k=3*i;
      v[k]+=dt*(.036+velocity[k]*(1-u));
      v[k+1]+=dt*(velocity[k+1]*(1-u)-.039*u);
      v[k+2]+=dt*velocity[k+2]*(1-u);
    }
    points.visible=live>0;
    uniforms.brightness.value=.16+.72*day+.24*lamp;
    uniforms.pixels.value=pixels;
    age.needsUpdate=positions.needsUpdate=true;
  }
  return {reset,update};
}

import * as THREE from 'three';

// One stream of groups, each containing a wide plume, two narrow wisps
// and five grains. Lower budgets keep all three scales of movement.
const groups=[104,152,216,288];
const maxGroups=groups[3];

// Only sample the shoreline when it is close. A padded border keeps the
// clamped texture transparent beyond the actual extent of the reservoir.
function lakeMask(outline){
  const xs=outline.map(p=>p[0]),zs=outline.map(p=>p[1]);
  const x0=Math.min(...xs)-5,z0=Math.min(...zs)-5;
  const w=Math.max(...xs)+5-x0,h=Math.max(...zs)+5-z0;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.beginPath();
  for(const [x,z] of outline)ctx.lineTo((x-x0)*512/w,(z-z0)*512/h);
  ctx.closePath();
  ctx.fill();
  const map=new THREE.CanvasTexture(canvas);
  map.flipY=false;
  map.generateMipmaps=false;
  map.minFilter=THREE.LinearFilter;
  return {map,transform:new THREE.Vector4(x0,z0,1/w,1/h)};
}

const vertexShader=lighting=>`
  #include <fog_pars_vertex>
  ${lighting}
  attribute vec4 seed;
  attribute vec2 batch;
  uniform vec3 cameraOrigin;
  uniform vec2 windTravel,wind;
  uniform float weatherTime,pixelScale;
  uniform float intensity,loft,groupLimit;
  varying vec2 disc;
  varying vec3 icePoint;
  varying vec3 snowLight;
  varying vec3 sheet;
  varying float opacity;
  varying float crystal;

  void main(){
    bool wide=batch.x<.5;
    bool grain=batch.x>2.5;
    float span=wide?60.:(grain?15.:30.);
    float phase=seed.z*6.2831853;
    float clock=weatherTime*(1.1+seed.w*1.8)+phase;
    vec2 axis=wind/max(length(wind),.01);
    vec2 across=vec2(-axis.y,axis.x);
    // Integer cycles within the snowfall's 7920 m wrap. Grains outrun
    // sheets, with no snapping when the accumulated wind rolls over.
    float cycles=wide?38.+floor(seed.w*27.):
      (grain?246.+floor(seed.w*137.):95.+floor(seed.w*65.));
    vec2 offset=windTravel*(cycles*span/7920.);
    vec2 centre=seed.xy*span+offset+across*sin(clock*.57)*(wide?.38:.085);
    vec2 rel=mod(centre-cameraOrigin.xz+span*.5,span)-span*.5;
    float dist=length(rel);
    float fade=(1.-smoothstep(.34*span,.5*span,dist))*
      smoothstep(wide?1.1:.25,wide?3.3:.95,dist);
    fade*=smoothstep(0.,max(2.,groupLimit*.12),groupLimit-batch.y);
    if(fade<.001){gl_Position=vec4(2.,2.,2.,1.);return;}

    vec2 origin=cameraOrigin.xz+rel;
    float pulse=.5+.5*sin(clock*.67+sin(phase+weatherTime*.53));
    float jump=pulse*pulse;
    float halfLength=wide?2.1+2.9*seed.z:.48+1.12*seed.z;
    float halfWidth=wide?.41+.63*seed.w:.052+.13*seed.w;
    float height=(wide?.095+.25*jump:.025+.062*jump)*(.55+.85*loft);
    float centreY=height*(.45+.32*pulse)+.01;
    if(grain){
      float pixels=max(1.,pixelScale*projectionMatrix[1][1]);
      halfWidth=max(.002+.002*seed.w,.92*dist/pixels);
      halfLength=.014+(.02+.042*seed.z)*loft;
      height=halfWidth;
      centreY=.012+jump*(.048+.21*loft)*seed.z;
    }
    // Slice each elongated cloud in scaled ellipsoid space. Its apparent
    // cross-section then works both looking down and facing into the wind.
    vec3 radii=vec3(halfLength,halfWidth,height);
    vec3 eye=vec3(-dot(rel,axis),-dot(rel,across),cameraOrigin.y-centreY)/radii;
    vec3 facing=normalize(eye);
    vec3 right=normalize(cross(facing,abs(facing.z)<.96?vec3(0.,0.,1.):vec3(0.,1.,0.)));
    vec3 local=right*position.x+cross(facing,right)*position.y;
    vec3 delta=local*radii;
    vec2 ground=origin+axis*delta.x+across*delta.y;
    float y=centreY+delta.z+height*local.x*(grain?.18:.23);
    vec3 world=vec3(ground.x,y,ground.y);
    icePoint=world;
    disc=position.xy;
    crystal=grain?1.:0.;
    // Break the cloud into strands. Fine ripples travel downwind inside
    // each larger cloud rather than remaining painted on the ice.
    sheet=vec3(seed.xy+vec2(local.x*3.1-weatherTime*1.9,
      local.y*7.4+local.z*5.7+.65*sin(4.*local.x+clock))/128.,local.z);
    snowLight=lightSnow(world,dist);
    opacity=fade*intensity*(.54+.46*pulse)*(grain?.94:(wide?.67:.78));
    vec4 mvPosition=modelViewMatrix*vec4(world,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;

const fragmentShader=`
  #include <fog_pars_fragment>
  uniform sampler2D driftNoise,iceMask;
  uniform vec4 lakeUV;
  uniform vec3 bore;
  uniform float nearBank;
  varying vec2 disc;
  varying vec3 icePoint;
  varying vec3 snowLight;
  varying vec3 sheet;
  varying float opacity;
  varying float crystal;

  void main(){
    float r2=dot(disc,disc);
    if(r2>=1.||icePoint.y<=0.)discard;
    float alpha=opacity*(1.-r2)*smoothstep(0.,.019,icePoint.y);
    if(nearBank>.5)alpha*=texture2D(iceMask,(icePoint.xz-lakeUV.xy)*lakeUV.zw).a;
    if(bore.z>0.){
      vec2 fromHole=icePoint.xz-bore.xy;
      alpha*=smoothstep(bore.z,bore.z+.26,dot(fromHole,fromHole));
    }
    vec3 color=snowLight;
    if(crystal<.5){
      float waves=texture2D(driftNoise,sheet.xy).r;
      float fine=texture2D(driftNoise,sheet.xy*3.7).r;
      float density=smoothstep(.19,.81,waves*.69+fine*.31);
      alpha*=density*(1.-.44*r2);
      color*=mix(vec3(.48,.57,.67),vec3(1.38),clamp(.24+.44*density+.38*sheet.z,0.,1.));
    }
    if(alpha<.008)discard;
    gl_FragColor=vec4(color,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export function createSpindrift(scene,common,lighting,random,{outline,bore,shoreDistance}){
  const {map,transform}=lakeMask(outline);
  const bytes=Uint8Array.from({length:128*128},()=>random()*256);
  const noise=new THREE.DataTexture(bytes,128,128,THREE.RedFormat);
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
  noise.magFilter=THREE.LinearFilter;
  noise.minFilter=THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps=true;
  noise.needsUpdate=true;
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
  geometry.setIndex([0,1,2,2,1,3]);
  const seeds=Float32Array.from({length:maxGroups*8*4},random);
  const batch=new Float32Array(maxGroups*8*2);
  for(let i=0;i<maxGroups*8;i++){
    batch[i*2]=i%8;
    batch[i*2+1]=Math.floor(i/8);
  }
  geometry.setAttribute('seed',new THREE.InstancedBufferAttribute(seeds,4));
  geometry.setAttribute('batch',new THREE.InstancedBufferAttribute(batch,2));
  const uniforms={
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),...common,
    driftNoise:{value:noise},iceMask:{value:map},lakeUV:{value:transform},
    nearBank:{value:1},bore:{value:bore},groupLimit:{value:0},
    intensity:{value:0},loft:{value:0},
  };
  const material=new THREE.ShaderMaterial({
    uniforms,vertexShader:vertexShader(lighting),fragmentShader,
    transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,fog:true,
  });
  material.forceSinglePass=true;
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Позёмка на льду';
  mesh.renderOrder=17;
  mesh.frustumCulled=false;
  mesh.visible=false;
  scene.add(mesh);

  function update(flow,gust,snow,amount,budget){
    const eye=common.cameraOrigin.value;
    const wind=THREE.MathUtils.smoothstep(flow,6,16);
    const supply=THREE.MathUtils.smoothstep(snow,.01,.74);
    const loft=THREE.MathUtils.smoothstep(gust,5,21);
    const opacity=wind*Math.sqrt(supply*amount/100)*(.68+.32*loft);
    mesh.visible=false;
    if(opacity<.012||eye.y<=0||eye.y>32)return;
    const shore=shoreDistance(eye.x,eye.z);
    if(shore>36)return;
    uniforms.nearBank.value=shore>-36?1:0;
    uniforms.intensity.value=opacity*(1-THREE.MathUtils.smoothstep(eye.y,12,32));
    uniforms.loft.value=loft;
    const limit=groups[common.quality.value]*(.52+.48*budget)*(.5+.5*amount/100)*(.65+.35*wind);
    uniforms.groupLimit.value=limit;
    geometry.instanceCount=Math.ceil(limit)*8;
    mesh.visible=true;
  }
  return {update,reset(){mesh.visible=false;}};
}

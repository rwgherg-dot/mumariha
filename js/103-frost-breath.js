import * as T from 'three';

// Short-lived condensate in world space. A head turn leaves an old exhale
// behind. The same small pool is reused at rest, after running and drilling.
export function createFrostBreath(scene){
  const count=14;
  const particles=Array.from({length:count},()=>({
    pos:new T.Vector3(),velocity:new T.Vector3(),age:0,life:0
  }));
  const geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
  geometry.setIndex([0,1,2,2,1,3]);
  const centres=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
  const shapes=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('centre',centres);
  geometry.setAttribute('shape',shapes);
  let seed=8147;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const noise=new T.DataTexture(Uint8Array.from({length:64*64},()=>random()*256),64,64,T.RedFormat);
  noise.magFilter=noise.minFilter=T.LinearFilter;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  noise.needsUpdate=true;
  const material=new T.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,
    uniforms:{mist:{value:noise},sky:{value:1}},
    vertexShader:`
      attribute vec4 centre,shape;
      varying vec2 disc;
      varying vec4 vapor;
      void main(){
        vec4 mv=modelViewMatrix*vec4(centre.xyz,1.);
        disc=position.xy;
        vapor=shape;
        vapor.w*=smoothstep(.10,.25,-mv.z);
        mv.xy+=disc*centre.w*vec2(1.14,.91);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform sampler2D mist;
      uniform float sky;
      varying vec4 vapor;
      varying vec2 disc;
      void main(){
        vec2 p=disc;
        p.x+=.12*sin(3.*p.y+vapor.x*5.+vapor.y);
        vec2 uv=p*.055+vapor.yz+vec2(.01,-.034)*vapor.x;
        float folds=texture2D(mist,uv).r*.73+texture2D(mist,uv*2.7).r*.27;
        float edge=1.-smoothstep(.01,.94,dot(p,p)+.29*(folds-.5));
        float a=vapor.w*edge*(.19+.91*folds);
        if(a<.003)discard;
        gl_FragColor=vec4(vec3(.81,.89,.98)*(.045+.99*sky),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Пар на выдохе';
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=23;
  scene.add(mesh);
  const forward=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3();
  let strain=0,phase=.68,period=3.9,next=0,cursor=0,clock=0;
  function clear(){
    mesh.visible=false;
    for(const p of particles)p.life=0;
  }
  return function update(dt,camera,weather,walk,state,disabled){
    if(disabled||camera.position.y<.3){clear();return;}
    const effort=walk?.running&&walk.moving?1:state.phase==='drilling'?.85:
      state.phase==='reeling'?.35+state.tension*.43:walk?.moving?.31:0;
    strain=T.MathUtils.damp(strain,effort,effort>strain?1.6:.23,dt);
    const cold=T.MathUtils.smoothstep(-weather.temperature,0,24);
    const wind=weather.gustWind;
    period=T.MathUtils.damp(period,4.35-2.7*strain,.97,dt);
    phase+=dt/period;clock+=dt;
    if(phase>=1){phase-=1;next=0;}
    const exhale=phase/.375;
    if(exhale<1&&exhale>=next){
      next+=.115;
      const p=particles[cursor++%count];
      const flow=Math.sin(Math.PI*exhale);
      camera.getWorldDirection(forward);
      right.setFromMatrixColumn(camera.matrixWorld,0);
      up.setFromMatrixColumn(camera.matrixWorld,1);
      p.pos.copy(camera.position).addScaledVector(up,-.118).addScaledVector(forward,.092)
        .addScaledVector(right,.012+.009*Math.sin(clock*2.1));
      p.velocity.copy(forward).multiplyScalar(.52+.39*flow+.21*strain)
        .addScaledVector(right,.085*(random()-.5));
      p.velocity.y+=.033;
      p.age=0;
      p.life=(.82+.53*cold+.22*random())/(1+.08*wind);
      p.opacity=(.046+.061*cold+.025*strain)*flow**.65/(1+.032*wind);
      p.seed=random();p.twist=random();
    }
    const wx=Math.cos(weather.direction)*wind,wz=Math.sin(weather.direction)*wind;
    let live=0;
    for(const p of particles){
      p.age+=dt;
      if(p.age>=p.life)continue;
      const a=p.age/p.life;
      const drag=1-Math.exp(-dt*3.1);
      p.velocity.x+=(wx*.21-p.velocity.x)*drag;
      p.velocity.z+=(wz*.21-p.velocity.z)*drag;
      p.velocity.y+=(.235-p.velocity.y)*drag;
      p.pos.addScaledVector(p.velocity,dt);
      const alpha=p.opacity*T.MathUtils.smoothstep(a,0,.18)*(1-T.MathUtils.smoothstep(a,.23,1))
        /Math.max(1,camera.zoom);
      const radius=.024+.129*a+.048*p.twist*a;
      centres.setXYZW(live,p.pos.x,p.pos.y,p.pos.z,radius);
      shapes.setXYZW(live,a,p.seed,p.twist,alpha);
      live++;
    }
    mesh.visible=live>0;
    geometry.instanceCount=live;
    if(live)centres.needsUpdate=shapes.needsUpdate=true;
    material.uniforms.sky.value=weather.light;
  };
}

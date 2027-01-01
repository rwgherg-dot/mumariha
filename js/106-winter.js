import * as T from 'three';
// Accumulate snowfall in game time even on culled machines. A moved item
// sheds loose snow quickly but retains frost in the shaded recesses.
let deposition=0;
export function frost(root,meshes){
  const level={value:0},previous=new T.Vector3(),pos=new T.Vector3();
  let stamp=deposition;
  const materials=new Map();
  function coat(m){
    if(!m.isMeshStandardMaterial||m.transparent)return m;
    if(materials.has(m))return materials.get(m);
    const copy=m.clone();
    copy.onBeforeCompile=s=>{
      s.uniforms.snowLoad=level;
      s.vertexShader='varying vec3 frostCoord; varying float upward;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        frostCoord=position;
        upward=normalize(mat3(modelMatrix)*normal).y;
      `);
      s.fragmentShader='varying vec3 frostCoord; varying float upward; uniform float snowLoad;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 q=frostCoord*41.;
        float crystals=sin(q.x+sin(q.z*1.7))*cos(q.z+.5*q.y);
        float powder=smoothstep(.15,.83,upward+crystals*.15)*snowLoad;
        float rim=smoothstep(.44,.94,abs(crystals))*min(.25,snowLoad*2.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.87,.96),min(.96,powder+rim));
      `);
    };
    materials.set(m,copy);return copy;
  }
  for(const mesh of meshes){
    if(!mesh.isMesh)continue;
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(coat):coat(mesh.material);
    const prior=mesh.onBeforeRender;
    mesh.onBeforeRender=function(...args){
      prior.apply(this,args);
      if(stamp===deposition)return;
      root.getWorldPosition(pos);
      level.value=Math.min(.94,level.value+deposition-stamp)*Math.exp(-pos.distanceTo(previous)*.21);
      previous.copy(pos);stamp=deposition;
    };
  }
}
export function haze(light){
  const len=light.distance*.52,rad=len*Math.tan(light.angle*.74);
  const geo=new T.ConeGeometry(rad,len,16,1,true);
  geo.translate(0,-len/2,0);geo.rotateX(-Math.PI/2);
  const mat=new T.ShaderMaterial({
    uniforms:{mist:{value:0},tint:{value:light.color}},transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`varying float strength;void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      strength=uv.y*uv.y*smoothstep(.12,.95,-mv.z);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`varying float strength;uniform float mist;uniform vec3 tint;
      void main(){gl_FragColor=vec4(tint,strength*mist);}`
  });
  const cone=new T.Mesh(geo,mat);light.add(cone);
  const dir=new T.Vector3();
  return snow=>{
    cone.visible=snow>.045;
    if(!cone.visible)return;
    dir.subVectors(light.target.position,light.position).normalize();
    cone.quaternion.setFromUnitVectors(axis,dir);
    mat.uniforms.mist.value=.105*snow;
  };
}
const axis=new T.Vector3(0,0,1);
export function createFlurries(scene,forest,height){
  // One particle batch for drifting clumps and glints on nearby snow.
  const g=new T.BufferGeometry(),n=156;
  const pos=new T.BufferAttribute(new Float32Array(n*3),3),attr=new T.BufferAttribute(new Float32Array(n*2),2);
  g.setAttribute('position',pos);g.setAttribute('sizeAlpha',attr);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`attribute vec2 sizeAlpha; varying float a;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.);a=sizeAlpha.y;
      gl_PointSize=clamp(sizeAlpha.x/max(.4,-mv.z),1.,28.);
      gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying float a;void main(){
      vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);
      float star=exp(-r*6.)+.46*exp(-abs(p.x*p.y)*50.-r*2.);
      gl_FragColor=vec4(.94,.97,1.,abs(a)*(a<0.?star:1.-smoothstep(.03,1.,r)));
    }`});
  const cloud=new T.Points(g,m);cloud.frustumCulled=false;scene.add(cloud);
  const batch=Array.from({length:n},()=>({life:0}));
  let next=0,glint=0;
  function shed(camera){
    let chosen,count=0;
    const {x,z}=camera.position;
    for(const c of forest.cells){
      if(!c.mesh?.count||c.minX>x+25||c.maxX<x-25||c.minZ>z+25||c.maxZ<z-25)continue;
      // Include both the solid and atlas versions once, and never shed
      // snow from a tree hidden by the player's density setting.
      for(let i=0;i<c.mesh.count;i++){
        const tree=c.trees[i];
        if((x-tree.x)**2+(z-tree.z)**2<625&&Math.random()<1/++count)chosen=tree;
      }
    }
    if(!chosen)return;
    const h=chosen.y+chosen.height*(.4+Math.random()*.37);
    for(let i=32;i<n;i++){
      const p=batch[i];if(p.life>0)continue;
      p.x=chosen.x+Math.random()*1.8-.9;p.z=chosen.z+Math.random()*1.8-.9;
      p.y=h+Math.random();p.floor=chosen.y;p.age=0;p.speed=Math.random();
      p.life=2.3+p.speed;
    }
  }
  return (dt,camera,w,light)=>{
    if(!dt)return;
    deposition+=dt*(.00068+w.snowfall*.009);
    next-=dt;glint-=dt;
    if(next<=0&&w.gustWind>8){
      next=2.8+Math.random()*80/w.gustWind;shed(camera);
    }
    if(glint<=0&&light>.68&&w.cloud<.25&&w.snowfall<.09){
      glint=.026;
      const p=batch.find((p,i)=>i<32&&p.life<=0);
      if(p){
        p.x=camera.position.x+Math.random()*16-8;p.z=camera.position.z+Math.random()*16-8;
        p.y=height(p.x,p.z)+.014;p.age=0;p.life=p.y>.024 ? .42 : 0;
      }
    }
    let count=0;
    for(let i=0;i<n;i++){
      const p=batch[i];if(p.life<=0)continue;
      p.age+=dt;
      if(p.age>=p.life){p.life=0;continue;}
      const a=p.age/p.life;
      if(i>=32){
        const d=dt*w.gustWind*(.025+.15*p.speed)*a;
        p.x+=d*Math.cos(w.direction);p.z+=d*Math.sin(w.direction);
        p.y-=dt*(.5+p.age*(1.9-p.speed));
        if(p.y<p.floor){p.life=0;continue;}
      }
      pos.setXYZ(count,p.x,p.y,p.z);
      attr.setXY(count++,i<32?26:24+145*p.speed*a,(i<32?-.97:.36*light+.05)*Math.sin(Math.PI*a)**2);
    }
    cloud.visible=count>0;g.setDrawRange(0,count);
    if(count)pos.needsUpdate=attr.needsUpdate=true;
  };
}

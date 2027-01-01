import * as T from 'three';
const {smoothstep,clamp,damp}=T.MathUtils;

// Reuse a fixed batch of irregular wet body prints and curved tail sweeps.
export function struggle(scene){
  const limit=96,geo=new T.PlaneGeometry(1,1);
  const alpha=new T.InstancedBufferAttribute(new Float32Array(limit),1);
  geo.setAttribute('wet',alpha);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    vertexShader:`attribute float wet;varying float fade;varying vec2 p;
    void main(){p=uv*2.-1.;fade=wet;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;varying float fade;
    void main(){
      vec2 q=vec2(p.x,p.y-.32*sin(p.x*3.1));
      float n=fract(sin(dot(floor(p*47.),vec2(13.71,93.1)))*2532.);
      float r=length(q*vec2(1.04,1.6))+.18*n;
      float lip=smoothstep(.64,.89,r);
      gl_FragColor=vec4(mix(vec3(.12,.22,.29),vec3(.87,.94,.98),lip),fade*(1.-smoothstep(.76,1.,r))*(.4+.56*n));
    }`});
  const prints=new T.InstancedMesh(geo,mat,limit),pose=new T.Object3D();
  prints.count=0;prints.visible=false;prints.frustumCulled=false;scene.add(prints);
  let cursor=0;
  function stamp(x,y,z,yaw,length,width,amount){
    pose.position.set(x,y+.009,z);pose.rotation.set(-Math.PI/2,yaw,0,'YXZ');
    pose.scale.set(length,width,1);pose.updateMatrix();
    prints.setMatrixAt(cursor,pose.matrix);alpha.setX(cursor,amount);
    cursor=(cursor+1)%limit;prints.count=Math.min(limit,prints.count+1);
    prints.instanceMatrix.needsUpdate=alpha.needsUpdate=true;
  }
  return {
    contact(f,x,y,z,yaw,power){
      const size=clamp(f.lengthCm*.01,.12,1.6);
      stamp(x,y,z,yaw,size,.39*size,.68*power);
      stamp(x-.41*size*Math.cos(yaw),y,z+.41*size*Math.sin(yaw),yaw+1.15,.42*size,.15*size,.81*power);
    },
    tick(dt,snow){
      if(!prints.count)return;
      let visible=false;
      for(let i=0;i<prints.count;i++){
        const a=Math.max(0,alpha.getX(i)-dt*(.002+.035*snow));
        if(a>0)visible=true;
        alpha.setX(i,a);
      }
      prints.visible=visible;
      if(visible)alpha.needsUpdate=true;
      else cursor=prints.count=0;
    },
    clear(){cursor=prints.count=0;prints.visible=false;}
  };
}

// A shallow layer of mist, with the upper edge slowly breaking up in wind.
export function lowFog(scene){
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{clock:{value:0},fogAmount:{value:0},brightness:{value:1},mistSun:{value:new T.Vector4(0,1,0,0)}},
    vertexShader:`varying vec3 p;void main(){p=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec3 p;uniform float clock,fogAmount,brightness;uniform vec4 mistSun;
    void main(){
      float d=distance(p.xz,cameraPosition.xz);
      vec2 q=p.xz-vec2(clock*.36,clock*.13);
      float drift=.57+.21*sin(q.x*.19+sin(q.y*.32))+.19*cos(q.y*.23+q.x*.12);
      float blend=smoothstep(3.,25.,d)*(1.-smoothstep(68.,115.,d));
      float toward=max(0.,dot(normalize(p-cameraPosition),mistSun.xyz));
      float glow=mistSun.w*toward*toward*toward;
      vec3 scatter=mix(vec3(.63,.75,.91)*brightness,vec3(1.34,.53,.19),glow);
      gl_FragColor=vec4(scatter,blend*drift*fogAmount*(1.-smoothstep(.07,1.55,p.y)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  // The shader is transparent inside 3 m and beyond 115 m. Keep the
  // polygon's outer edges beyond 115 m, including between adjacent vertices.
  const sides=48,outer=115/Math.cos(Math.PI/sides)+.01;
  const mesh=new T.InstancedMesh(new T.RingGeometry(2.99,outer,sides),material,6);
  const o=new T.Object3D();
  for(let i=0;i<6;i++){o.rotation.x=-Math.PI/2;o.position.y=.12+.24*i;o.updateMatrix();mesh.setMatrixAt(i,o.matrix);}
  mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh);
  const u=material.uniforms;
  return (dt,camera,w,light,bank,sky)=>{
    const target=w.mist*(1-smoothstep(bank,-5,12));
    u.fogAmount.value=damp(u.fogAmount.value,target*.22,.15,dt);
    mesh.visible=u.fogAmount.value>.003;
    u.brightness.value=.011+.94*light*light;
    if(sky)u.mistSun.value.set(sky.sun.x,sky.sun.y,sky.sun.z,sky.clear*sky.warm);
    u.clock.value+=dt;mesh.position.set(camera.position.x,0,camera.position.z);
  };
}

export function runningGear(scene,root,belt,lugs,single){
  const packed={value:0};
  for(const mat of [belt,lugs]){
    mat.onBeforeCompile=s=>{
      s.uniforms.packedIce=packed;
      s.vertexShader='varying vec3 tread;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        tread=position;
      `);
      s.fragmentShader='varying vec3 tread;uniform float packedIce;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float iceBits=sin(tread.x*98.+sin(tread.z*73.))*cos(tread.y*66.+tread.z*39.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.78,.85),packedIce*smoothstep(-.52,.62,iceBits));
      `);
    };
  }
  const geo=new T.BufferGeometry(),n=28,pts=new T.BufferAttribute(new Float32Array(n*3),3),attr=new T.BufferAttribute(new Float32Array(n*2),2);
  geo.setAttribute('position',pts);geo.setAttribute('puff',attr);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{light:{value:1}},
    vertexShader:`attribute vec2 puff;varying float a;void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);a=puff.y;
      gl_PointSize=clamp(puff.x/max(.2,-mv.z),1.,112.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying float a;uniform float light;void main(){
      vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p)+.09*sin(8.*p.x)*sin(7.*p.y);
      gl_FragColor=vec4(vec3(.85,.89,.92)*light,a*(1.-smoothstep(.0,1.,r)));}`});
  const cloud=new T.Points(geo,mat);cloud.visible=false;cloud.frustumCulled=false;scene.add(cloud);
  const particles=Array.from({length:n},()=>({p:new T.Vector3(),v:new T.Vector3(),age:2}));
  let slot=0,next=0,alive=false;
  return {
    step(dt,speed,throttle,ice,w,active){
      const motion=Math.min(1,Math.abs(speed)/4);
      const snow=ice?(.16*w.snowfall):1;
      packed.value=damp(packed.value,snow*.89,motion*(ice ? .19 : .37),dt);
      next-=dt;
      if(active&&root.visible&&next<=0){
        next=.075-.042*throttle;
        const p=particles[slot++%n];p.age=0;alive=true;
        p.p.set(single?.42:.31,.43,-1.34);root.localToWorld(p.p);
        p.v.set(.12*Math.sin(slot*3),.12,-.64-throttle).transformDirection(root.matrixWorld).multiplyScalar(.73+throttle);
        p.v.y+=.21;
      }
      if(!alive)return;
      const windX=w.gustWind*.27*Math.cos(w.direction),windZ=w.gustWind*.27*Math.sin(w.direction);
      const blend=1-Math.exp(-2*dt),opacity=.16+.15*smoothstep(-w.temperature,4,22);
      let count=0;
      for(const p of particles){
        if(p.age>=1.18)continue;
        p.age+=dt;
        p.v.x=T.MathUtils.lerp(p.v.x,windX,blend);
        p.v.z=T.MathUtils.lerp(p.v.z,windZ,blend);
        p.p.addScaledVector(p.v,dt);
        pts.setXYZ(count,p.p.x,p.p.y,p.p.z);
        attr.setXY(count++,34+230*p.age,opacity*(1-smoothstep(p.age,.04,1.18)));
      }
      mat.uniforms.light.value=.15+.85*w.light;
      cloud.visible=alive=count>0;geo.setDrawRange(0,count);
      if(count)pts.needsUpdate=attr.needsUpdate=true;
    },
    dispose(){cloud.removeFromParent();geo.dispose();mat.dispose();}
  };
}

import {snagAt} from './105-lake.js';
import * as T from 'three';
import { mobile } from './66-mobile.js';

// Bent, partially buried deadfall. Rebuild only when the camera moves to a
// new hole. Local metres and ground contacts use the actual bed triangles.
export function createSubmergedCover(scene,height){
  const bark=new T.MeshStandardMaterial({roughness:1});
  bark.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 woodPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      woodPos=(instanceMatrix*vec4(position,1.)).xyz;
    `);
    shader.fragmentShader='varying vec3 woodPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float streak=sin(woodPos.y*122.+woodPos.z*41.+3.*sin(woodPos.x*8.));
      float crust=sin(woodPos.x*17.+streak)*cos(woodPos.z*27.+woodPos.y*12.);
      diffuseColor.rgb*=.89+.14*streak+.12*crust;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.155,.056),.43*smoothstep(-.25,.84,crust));
    `);
  };
  const wood=new T.InstancedMesh(new T.CylinderGeometry(.76,1,1,8),bark,260);
  const debrisGeo=new T.BufferGeometry();
  // Folded, slightly curled leaves with a raised vein and darker tips.
  const xyz=[],colors=[],index=[];
  for(let i=0;i<7;i++){
    const u=i/6,r=Math.sin(Math.PI*u)**.64;
    for(let k=-1;k<=1;k++){
      xyz.push(u-.5,.03+.065*(1-Math.abs(k))*r+.06*u*u,k*r*(i===2?.32:.26));
      const b=k===0?.97:.58+.21*r;
      colors.push(b,b,b);
      const n=3*i+k+1;
      if(k<1&&i<6)index.push(n,n+3,n+1,n+1,n+3,n+4);
    }
  }
  debrisGeo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  debrisGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  debrisGeo.setIndex(index);debrisGeo.computeVertexNormals();
  const leaves=new T.InstancedMesh(debrisGeo,new T.MeshLambertMaterial({
    vertexColors:true,side:T.DoubleSide
  }),mobile?78:160);
  scene.add(wood,leaves);
  const dummy=new T.Object3D(),up=new T.Vector3(0,1,0),tint=new T.Color();
  const dir=new T.Vector3(),slope=new T.Vector3();
  const shade=Array.from({length:3},()=>new T.Vector4());
  function build(rand,depth,density,origin){
    let n=0;
    function segment(a,b,r,age){
      if(n>=wood.instanceMatrix.count)return;
      dir.subVectors(b,a);
      dummy.position.lerpVectors(a,b,.5);
      dummy.scale.set(r,dir.length()+r*.36,r);
      dummy.quaternion.setFromUnitVectors(up,dir.normalize());dummy.updateMatrix();
      wood.setMatrixAt(n,dummy.matrix);
      wood.setColorAt(n++,tint.setHSL(.071+age*.067,.21+age*.29,.14+rand()*.125));
    }
    const trunks=density>.45?3:density>.08?2:depth<6?1:0;
    const snag=snagAt(origin,depth),side=snag?.side||1;
    for(let i=0;i<3;i++){
      if(i>=trunks){shade[i].set(99,99,100,100);continue;}
      const sign=side*(i===1?-1:1);
      const x=sign*(i===2?2.3:3.3+rand()*.8);
      const z=i===2?2.1:-1.45-i*.94-rand()*.72;
      let a=new T.Vector3(x,height(x,z)+.04,z);
      const angle=(sign>0?Math.PI:0)+(rand()-.5)*.57;
      const radius=.094+rand()*.068;
      const length=(i===2?1.52:2.55)+rand()*.54;
      const endX=i===0?snag.x:x+length*Math.cos(angle),endZ=i===0?snag.z:z+length*Math.sin(angle);
      shade[i].set(x,z,endX,endZ);
      // Splayed root ball, half covered with river mud.
      for(let j=0;j<7;j++){
        const yaw=angle+1.15+j*.69;
        const b=a.clone().add(new T.Vector3(.26*Math.cos(yaw),rand()*.43,.26*Math.sin(yaw)));
        const c=b.clone().add(new T.Vector3(.22*Math.cos(yaw+.37),rand()*.21-.18,.22*Math.sin(yaw+.37)));
        segment(a,b,.057,.69);segment(b,c,.028,.8);
      }
      for(let k=1;k<=7;k++){
        const u=k/7,bx=x+(endX-x)*u,bz=z+(endZ-z)*u+.105*Math.sin(u*6);
        const by=height(bx,bz)+.035+Math.sin(u*3)*.10+u*u*(i===1?.36:.09);
        const b=new T.Vector3(bx,by,bz);
        segment(a,b,radius*(1-.73*u),rand());
        const yaw=angle+(k%2?1:-1)*(.46+rand()*.9);
        let root=b;
        for(let j=0;j<3;j++){
          const len=(.16+.2*rand())*(1-j*.21);
          const tip=root.clone().add(new T.Vector3(Math.cos(yaw+j*.22)*len,.05+rand()*.217,Math.sin(yaw+j*.22)*len));
          segment(root,tip,radius*.32*(1-j*.32),rand());
          if(j!==0){
            const fork=tip.clone().add(new T.Vector3(rand()*.33-.165,rand()*.215,rand()*.37-.185));
            segment(tip,fork,.011,rand());
          }
          root=tip;
        }
        a=b;
      }
    }
    wood.count=n;
    leaves.count=Math.round(leaves.instanceMatrix.count*T.MathUtils.clamp(1.48-depth*.095,.29,1));
    for(let i=0;i<leaves.count;i++){
      const radius=.17+rand()**1.4*3.7,angle=rand()*6.283;
      const x=radius*Math.cos(angle),z=radius*Math.sin(angle);
      const len=.047+.084*rand();
      dummy.position.set(x,height(x,z)+.002,z);
      slope.set(height(x-.025,z)-height(x+.025,z),.05,height(x,z-.025)-height(x,z+.025)).normalize();
      dummy.quaternion.setFromUnitVectors(up,slope);
      dummy.rotateY(.54+rand()**2*5.7);
      dummy.scale.set(len,len,len*(.46+.76*rand()));dummy.updateMatrix();
      leaves.setMatrixAt(i,dummy.matrix);
      leaves.setColorAt(i,tint.setHSL(.051+.092*rand(),.33+.36*rand(),.15+.18*rand()));
    }
    for(const mesh of [wood,leaves]){
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
  }
  return {build,shade};
}

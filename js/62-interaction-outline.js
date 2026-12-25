import * as THREE from 'three';
const white=new THREE.ShaderMaterial({
  uniforms:{width:{value:.010}},
  vertexShader:`uniform float width;void main(){vec4 p=modelViewMatrix*vec4(position,1.);p.xyz+=normalize(normalMatrix*normal)*width;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`void main(){gl_FragColor=vec4(1.,1.,1.,1.);}`,
  side:THREE.BackSide,depthTest:true,depthWrite:false,toneMapped:false,
});
export function createInteractionOutline(root){
  const contours=[],meshes=[];
  root.traverse(o=>{if(o.isMesh&&o.geometry.attributes.normal&&!o.userData.interactionOutline)meshes.push(o);});
  for(const mesh of meshes){
    const edge=new THREE.Mesh(mesh.geometry,white);
    edge.visible=false;edge.raycast=()=>{};edge.userData.interactionOutline=true;edge.userData.boxShared=true;
    edge.renderOrder=2;
    mesh.add(edge);contours.push(edge);
  }
  return value=>{for(const edge of contours)edge.visible=!!value;};
}

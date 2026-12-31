// Run from the repository root with node --experimental-loader ./tests/three-loader.mjs scripts/forest-benchmark.mjs
// CPU only. Disable the per-frame queue to compare the same work across runs.
import * as T from 'three';
import {GLTFLoader} from '../assets/vendor/three-addons/loaders/GLTFLoader.js';
import {createMappedForest} from '../js/58-mapped-forest.js';
globalThis.matchMedia=()=>({matches:true});
GLTFLoader.prototype.load=(url,done)=>{
  const geometry=new T.BoxGeometry(.41,1,.42).translate(0,.5,0);
  const tree=new T.Mesh(geometry,new T.MeshStandardMaterial());
  tree.name='spruceFar';
  done({scene:tree});
};
const camera=new T.PerspectiveCamera(52,1.78,.1,2000);
function run(){
  const forest=createMappedForest(new T.Scene(),{clearsTree:()=>false,lodgeTrees:[]},
    ()=>0,()=>20,{west:-958,east:460,north:-1045,south:529},()=>.6);
  forest.apply({trees:75,nearTrees:0,woods:300,stream:0});
  forest.load();
  const start=performance.now();
  for(let i=0;i<240;i++){
    camera.position.set(-850+Math.abs(120-i)*10,1.6,-500);
    forest.update(camera,1/60,{direction:0,wind:3,gustWind:5});
  }
  return performance.now()-start;
}
const times=Array.from({length:17},run).slice(4).sort((a,b)=>a-b);
console.log('Median forest CPU time for 240 updates (ms)',times[6].toFixed(2));

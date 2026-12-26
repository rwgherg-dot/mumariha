import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {addNeedleSnow,createLowChristmasTree} from '../js/45-holiday-market.js';

test('snow mask on tree needle cards preserves original material maps and alpha',()=>{
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([.1,.2,0,.1,.2,0,.4,.7,.2],3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,-1,0,0,1,0],3));
  const map=new T.Texture();
  const mat=new T.MeshStandardMaterial({map,alphaTest:.5,side:T.DoubleSide});
  mat.name='tree_needles_1';const tree=new T.Mesh(geometry,mat);
  addNeedleSnow(tree);
  const a=geometry.attributes.needleSnow;
  assert.equal(geometry.attributes.position.count,a.count);
  assert.equal(a.getX(1),0,'snow does not sit on a downward-facing surface');
  assert.ok(a.array.every(x=>Number.isFinite(x)&&x>=0&&x<=.92001));
  assert.equal(mat.map,map);assert.equal(mat.alphaTest,.5);assert.equal(mat.side,T.DoubleSide);
  const shader={vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>\n#include <color_fragment>\n#include <alphatest_fragment>'};
  mat.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('attribute float needleSnow;'));
  assert.ok(shader.fragmentShader.includes('diffuseColor.rgb=mix'));
  assert.ok(shader.fragmentShader.includes('#include <alphatest_fragment>'));
  addNeedleSnow(tree);assert.equal(geometry.attributes.needleSnow,a);
});

test('low tree has a snowy silhouette, warm bulbs and correct height',()=>{
  const root=createLowChristmasTree();const box=new T.Box3().setFromObject(root);
  assert.ok(Math.abs(box.max.y-root.userData.height)<.001);
  assert.equal(root.children.length,4);
  const lights=root.children.find(x=>x.isInstancedMesh);
  assert.ok(lights.count>=35&&lights.material.emissiveIntensity>1);
  assert.ok(root.children.every(x=>x.isMesh));
});

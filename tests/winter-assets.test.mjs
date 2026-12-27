import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root=new URL('../assets/graphics/',import.meta.url);
const assets=[{"path":"materials/Ice002_1K-JPG_Color.jpg","size":1081720,"sha":"1aae9b922d9eb54017e485049c2cf3b9f3d7b4ce"},{"path":"materials/Ice002_1K-JPG_NormalGL.jpg","size":1277023,"sha":"8a0e65c389fa2cde8a24dda6f04c42ad30f27879"},{"path":"materials/Ice002_1K-JPG_Roughness.jpg","size":467557,"sha":"8ade9ee374d55c97add5798591ab41042f0abb31"},{"path":"materials/snow_02_diff_1k.jpg","size":325497,"sha":"5efa97b8b56da422819f16e976c64fa1e07eaa35"},{"path":"materials/snow_02_nor_gl_1k.exr","size":2216343,"sha":"68803683ca537b7c8f04b9a318eb24488ffb2999"},{"path":"materials/snow_02_rough_1k.jpg","size":146089,"sha":"d2f238c721b7fd5b9d5066172fcf3b95e7eb4d57"},{"path":"materials/snow_03_diff_1k.jpg","size":574004,"sha":"603e9118f134b7462700102413a6aec387da558d"},{"path":"materials/snow_03_nor_gl_1k.exr","size":2573565,"sha":"ffa6cb8e195cd72c3e36ef8e32f90ee64ba89a9f"},{"path":"materials/snow_03_rough_1k.jpg","size":229529,"sha":"98a5a795fe2e715ab150522caaa9f316d56d697c"}];
test('original winter material maps remain byte-identical',()=>{
 for(const a of assets){
  const bytes=readFileSync(new URL(a.path,root));
  assert.equal(bytes.length,a.size,a.path);
  const gitHash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  assert.equal(gitHash,a.sha,a.path);
 }
});
test('2K HDR parts reconstruct original unmodified EXR',()=>{
 const bytes=Buffer.concat(Array.from({length:10},(_,i)=>readFileSync(new URL('environment/frozen_lake_2k.exr.part'+String(i).padStart(2,'0'),root))));
 assert.equal(bytes.length,22281768);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'e0ab5d131c13c0ea86daa37c381f665ef3a09d6e90f2cddcd150624614ba6a5e');
});

test('new mobile-friendly snow maps are complete 1K JPEGs, not large EXR downloads',()=>{
 const files=['snow_floor_diff_1k.jpg','snow_floor_nor_gl_1k.jpg','snow_floor_rough_1k.jpg','snow_03_nor_gl_1k.jpg'];
 for(const file of files){
  const b=readFileSync(new URL('materials/'+file,root));
  assert.equal(b.readUInt16BE(0),0xffd8,file);
  let p=2,found=false;
  while(p+8<b.length){
   assert.equal(b[p++],0xff,file);
   while(b[p]===0xff)p++;
   const marker=b[p++],size=b.readUInt16BE(p);
   if([0xc0,0xc1,0xc2].includes(marker)){
    assert.equal(b.readUInt16BE(p+3),1024,file);
    assert.equal(b.readUInt16BE(p+5),1024,file);
    found=true;break;
   }
   if(size<2||p+size>b.length||marker===0xda)break;
   p+=size;
  }
  assert.ok(found,file);assert.ok(b.length<1.2*1024*1024,file);
 }
});

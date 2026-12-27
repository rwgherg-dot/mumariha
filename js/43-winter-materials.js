import * as THREE from 'three';
import { EXRLoader } from '../assets/vendor/three-addons/loaders/EXRLoader.js';

const root = new URL('../assets/graphics/', import.meta.url);
const groups = {
  fresh: ['Snow007A_1K-JPG_Color.jpg','Snow007A_1K-JPG_NormalGL.jpg','Snow007A_1K-JPG_Roughness.jpg'],
  packed: ['Snow010A_1K-JPG_Color.jpg','Snow010A_1K-JPG_NormalGL.jpg','Snow010A_1K-JPG_Roughness.jpg'],
  bank: ['Snow004_1K-JPG_Color.jpg','Snow004_1K-JPG_NormalGL.jpg','Snow004_1K-JPG_Roughness.jpg'],
  scraped: ['snow_floor_diff_1k.jpg','snow_floor_nor_gl_1k.jpg','snow_floor_rough_1k.jpg'],
  plough: ['snow_03_diff_1k.jpg','snow_03_nor_gl_1k.jpg','snow_03_rough_1k.jpg'],
  ice: ['Ice002_1K-JPG_Color.jpg','Ice002_1K-JPG_NormalGL.jpg','Ice002_1K-JPG_Roughness.jpg'],
};
const HDR_BYTES = 22281768;
const HDR_PARTS = 10;
const materialCache = new Map();
let hdrPromise;

async function mapTexture(name, color = false) {
  const url = new URL('materials/' + name, root).href;
  const loader = name.endsWith('.exr') ? new EXRLoader() : new THREE.TextureLoader();
  const texture = await loader.loadAsync(url);
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

// Full-resolution original material maps, not resized or transcoded.
function cachedTexture(name,color=false){
  if(!materialCache.has(name)){
    materialCache.set(name,mapTexture(name,color).catch(error=>{
      materialCache.delete(name);
      throw error;
    }));
  }
  return materialCache.get(name);
}

export async function loadWinterMaterial(kind,detail=true) {
  if (!groups[kind]) throw new Error('Unknown winter material: '+kind);
  const [color,normal,rough]=groups[kind];
  const [map,normalMap,roughnessMap]=await Promise.all([
    cachedTexture(color,true),detail?cachedTexture(normal):null,cachedTexture(rough)
  ]);
  return {map,normalMap,roughnessMap};
}

export function prepareWinterMaps(maps, colorRepeat, detailRepeat=colorRepeat) {
  maps.map.repeat.setScalar(colorRepeat);
  maps.normalMap?.repeat.setScalar(detailRepeat);
  maps.roughnessMap.repeat.setScalar(detailRepeat);
  return maps;
}

// The original 2048×1024 EXR is stored byte-for-byte in separate transport files.
// Reassembling the parts does not resize or recompress the HDR.
export function joinHDRParts(parts, expected=HDR_BYTES) {
  const bytes = new Uint8Array(expected);
  let offset=0;
  for (const part of parts) {
    const chunk=part instanceof Uint8Array ? part : new Uint8Array(part);
    if(offset+chunk.length>bytes.length) throw new Error('HDR segment length mismatch');
    bytes.set(chunk,offset);offset+=chunk.length;
  }
  if(offset!==expected)throw new Error('Incomplete winter HDR');
  return bytes.buffer;
}
export function decodeWinterHDR(buffer) {
  const parsed = new EXRLoader().parse(buffer);
  if(parsed.width!==2048||parsed.height!==1024)throw new Error('Unexpected HDR dimensions');
  const texture=new THREE.DataTexture(parsed.data,parsed.width,parsed.height,parsed.format,parsed.type);
  texture.colorSpace=parsed.colorSpace;
  texture.mapping=THREE.EquirectangularReflectionMapping;
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.generateMipmaps=false;
  texture.flipY=false;
  texture.needsUpdate=true;
  return texture;
}
export function loadWinterEnvironment() {
  if(!hdrPromise) {
    hdrPromise=Promise.all(Array.from({length:HDR_PARTS},async(_,index)=>{
      const url=new URL('environment/frozen_lake_2k.exr.part'+String(index).padStart(2,'0'),root);
      const response=await fetch(url);
      if(!response.ok)throw new Error('HDR part '+index+' returned '+response.status);
      return response.arrayBuffer();
    })).then(parts=>decodeWinterHDR(joinHDRParts(parts)))
      .catch(error=>{hdrPromise=null;throw error});
  }
  return hdrPromise;
}

let nightPromise;
export function loadNightEnvironment(){
  if(!nightPromise){
    // CC0 Poly Haven / Greg Zaal, Kloppenheim 07. 512x256 linear half-float
    // reflection-only map, loaded only on reflection-enabled night scenes.
    nightPromise=new EXRLoader().loadAsync(new URL('environment/kloppenheim_07_night_512.exr',root).href)
      .then(t=>{t.mapping=THREE.EquirectangularReflectionMapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;return t;})
      .catch(error=>{nightPromise=null;throw error;});
  }
  return nightPromise;
}

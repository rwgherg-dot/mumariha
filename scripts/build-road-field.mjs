// Rebuild the versioned, lossless geometry field used by winter roads.
// This uses the real village splines and road-history generator, not image generation.
// node --experimental-loader ./tests/three-loader.mjs scripts/build-road-field.mjs
import {writeFileSync,mkdirSync,readdirSync,unlinkSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createTerrainClearance} from '../js/19-village.js';
import {makeRoadSurface,encodeRoadField,ROAD_FIELD_VERSION} from '../js/79-road-history.js';
const out=resolve(process.argv[2]||'assets/graphics/materials');
const tag='road-history-field-r'+ROAD_FIELD_VERSION;
const surface=makeRoadSurface(createTerrainClearance());
const bytes=encodeRoadField(surface),compressed=gzipSync(bytes,{level:9}),partSize=524288,parts=[];
mkdirSync(out,{recursive:true});
for(const file of readdirSync(out))if(file.startsWith(tag+'-')&&file.endsWith('.bin'))unlinkSync(join(out,file));
for(let at=0;at<compressed.byteLength;at+=partSize){
  const name=tag+'-'+parts.length+'.bin';parts.push(name);
  writeFileSync(join(out,name),compressed.subarray(at,at+partSize));
}
const manifest={version:ROAD_FIELD_VERSION,signature:surface.signature,encoding:'row-predictor+gzip',parts,
  compressedBytes:compressed.byteLength,decodedBytes:bytes.byteLength,...surface.stats};
writeFileSync(join(out,tag+'.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({...manifest,out},null,2));

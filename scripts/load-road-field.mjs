// Local counterpart of the game's asynchronous field loader. Reuse the
// shipped bake for geometry exports and developer tools, not a surrogate.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {decodeRoadField,ROAD_FIELD_VERSION} from '../js/79-road-history.js';
export function loadLocalRoadField(){
  const root=new URL('../assets/graphics/materials/',import.meta.url),tag='road-history-field-r'+ROAD_FIELD_VERSION;
  try{
    const manifest=JSON.parse(readFileSync(new URL(tag+'.json',root),'utf8'));
    const bytes=Buffer.concat(manifest.parts.map(p=>readFileSync(new URL(p,root))));
    return decodeRoadField(gunzipSync(bytes));
  }catch{return null;}
}

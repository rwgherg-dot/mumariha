// Public verification keys only. The two offline issuers never ship with the game.
const verifiers = {
  "admin": {
    "kty": "EC",
    "x": "1dnLrGYsLaE-a3K33QPrQW-YocDwkGW6wu4dD-nvIxI",
    "y": "UvFdtcofjKlEdLlfmjkzcheW3TGKEfJxqPZS3geQ8k8",
    "crv": "P-256"
  },
  "player": {
    "kty": "EC",
    "x": "76xdAH3FgKwkf2c-wXTdOxiHsEsuF30uBWqbK6PrAVg",
    "y": "sTDXrywRNoExw81ovNhXxpr4n5AKL1herfTC1uHS-IA",
    "crv": "P-256"
  }
};
const DB='mumariha-offline-v1';
const encoder=new TextEncoder();
const encode64=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const decode64=text=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
let opening;
function openDatabase(){
  if(!opening)opening=new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('local');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>resolve(req.result);
  });
  return opening;
}
async function record(key, value, insert=false){
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('local',value===undefined?'readonly':'readwrite');
    const store=tx.objectStore('local');
    const req=value===undefined?store.get(key):insert?store.add(value,key):store.put(value,key);
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=()=>reject(tx.error);
  });
}
async function device(){
  let key=await record('device');
  if(!key){
    const generated=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
    try{await record('device',generated,true);key=generated}
    catch(error){key=await record('device');if(!key)throw error}
  }
  const bytes=await crypto.subtle.sign('HMAC',key,encoder.encode('mumariha/offline/device/1'));
  return 'M1-'+encode64(new Uint8Array(bytes,0,16));
}
async function verify(code){
  const match=/^M1\.(player|admin)\.([A-Za-z0-9_-]{86})$/.exec(code??'');
  if(!match)return null;
  const [,role,signature]=match;
  const key=await crypto.subtle.importKey('jwk',verifiers[role],{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  const message='mumariha/offline/v1/'+role+'/'+await device();
  const valid=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,decode64(signature),encoder.encode(message));
  return valid?role:null;
}
async function role(){return verify(await record('license'))}
const CONTENT='mumariha-files-v1';
const objectURL=hash=>new URL('objects/'+hash,typeof document==='undefined'?self.registration.scope:location.href).href;

// The same verifier also runs as a module on the direct solo page.
if(typeof window!=='undefined')window.verifyMumarihaCode=verify;

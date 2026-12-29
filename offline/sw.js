'use strict';
importScripts('./access.js');
const root=new URL(self.registration.scope);
const shell='mumariha-launcher-1';
const resources=['start.html','access.js','launcher.js','manifest.webmanifest','icon-192.png','icon-512.png'];
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',
  png:'image/png',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',wav:'audio/wav',
  woff2:'font/woff2',json:'application/json',glb:'model/gltf-binary'};
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(shell);
  await cache.addAll(resources.map(name=>new Request(new URL(name,root),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('mumariha-launcher-')&&name!==shell)await caches.delete(name);
  await self.clients.claim();
})()));

const manifests=new Map();
async function serve(request,revision,path){
  const isDocument=path==='index.html';
  // Validate again on navigation, even after a worker restart or activation
  // on a different profile. Never use a role passed in a URL.
  let session=manifests.get(revision);
  if(!session||isDocument||path==='access.json'){
    const [access,versions]=await Promise.all([role(),record('versions')]);
    const entry=versions?.find(v=>v.revision===revision);
    if(!access||!entry){
      if(isDocument)return Response.redirect(new URL('start.html',root).href);
      return new Response('Access denied',{status:403});
    }
    session={access,files:entry.files};
    manifests.set(revision,session);
  }
  if(path==='access.json')return new Response(JSON.stringify({role:session.access}),{
    headers:{'Content-Type':'application/json','Cache-Control':'no-store'}
  });
  const hash=Object.hasOwn(session.files,path)&&session.files[path];
  if(!hash)return new Response('Missing game file',{status:404});
  const cached=await (await caches.open(CONTENT)).match(objectURL(hash));
  if(!cached)return isDocument?Response.redirect(new URL('start.html',root).href):new Response('Missing local data',{status:503});
  const headers=new Headers({
    'Content-Type':types[path.split('.').pop()]||'application/octet-stream',
    'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'
  });
  if(isDocument){
    headers.set('Content-Security-Policy',"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' data: blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'");
  }
  return new Response(cached.body,{headers});
}
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return;
  const path=url.pathname.slice(root.pathname.length);
  const match=/^play\/([a-f0-9]{40})\/(.*)$/.exec(path);
  if(match){
    event.respondWith(serve(req,match[1],decodeURIComponent(match[2])||'index.html'));
  }else if(resources.includes(path)){
    event.respondWith(caches.open(shell).then(async cache=>
      (await cache.match(new URL(path,root)))||fetch(req)));
  }
});

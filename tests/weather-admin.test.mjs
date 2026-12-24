import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// The public room is exercised with local sockets and a deterministic identity
// stub: no network connection, DB, token, or live admin account is needed.
test('admin weather authorization, validation, broadcast, late join and automatic reset',async()=>{
  const data = s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
  const api=data("export const species={}; export async function publicIdentity(token){return token==='admin'?{id:'a',name:'Admin',helicopter:true}:null;} export async function holidayState(){return {type:'holiday-tree'};}");
  const holiday=data('export function listenTree(){}');
  const source=(await readFile(new URL('../public-room.js',import.meta.url),'utf8'))
    .replace("'./api.js'","'"+api+"'").replace("'./holiday.js'","'"+holiday+"'")
    .replace("'./weather.js'","'"+new URL('../weather.js',import.meta.url).href+"'")
    .replace("'./hole-lifecycle.js'","'"+new URL('../hole-lifecycle.js',import.meta.url).href+"'");
  const {publicMessage}=await import(data(source));
  const now=Date.now;let time=now();Date.now=()=>time;
  const prevWS=globalThis.WebSocket;globalThis.WebSocket={OPEN:1};
  const socket=()=>({readyState:1,data:{},messages:[],send(json){this.messages.push(JSON.parse(json));},close(){this.readyState=3;}});
  const admin=socket(),guest=socket(),late=socket();
  const pose={x:0,y:0,z:0,yaw:0,phase:'idle',action:{snowfall:0}};
  const send=(ws,packet)=>publicMessage(ws,JSON.stringify(packet));
  const last=(ws,type)=>ws.messages.findLast(p=>p.type===type);
  try{
    await send(guest,{type:'hello',name:'Guest',pose});
    await send(admin,{type:'hello',token:'admin',name:'Fake admin display',pose});
    assert.deepEqual(last(admin,'admin-state').weatherOverride,{snow:null,wind:null});
    assert.ok(last(admin,'welcome').players.some(p=>p.name==='Admin'));
    await send(guest,{type:'admin',action:'weather',field:'wind',value:25,request:1});
    assert.equal(last(guest,'admin-result'),undefined);
    let req=0;
    async function command(field,value,ok){
      time+=1000;
      await send(admin,{type:'admin',action:'weather',field,value,request:++req});
      assert.equal(last(admin,'admin-result').request,req);assert.equal(last(admin,'admin-result').ok,ok);
    }
    await command('snow',101,false);await command('wind',26,false);await command('wind','10',false);
    await command('__proto__',null,false);
    await command('wind',0,true);await command('snow',100,true);
    assert.deepEqual(last(admin,'admin-state').weatherOverride,{snow:100,wind:0});
    await send(late,{type:'hello',name:'Late',pose});
    assert.deepEqual(last(late,'welcome').weatherOverride,{snow:100,wind:0});
    await send(guest,{type:'hole',hole:{x:1,z:0,snow:0}});
    time+=1000;
    await new Promise(resolve=>setTimeout(resolve,150));
    assert.deepEqual(last(guest,'players').weatherOverride,{snow:100,wind:0});
    assert.ok(guest.messages.findLast(p=>p.type==='players'&&Array.isArray(p.holes)).holes[0].snow>0,'client-reported zero snowfall cannot stop server accumulation');
    await command('wind',25,true);
    await command('snow',null,true);
    await command('wind',null,true);
    assert.deepEqual(last(admin,'admin-state').weatherOverride,{snow:null,wind:null});
    assert.equal(last(admin,'admin-state').history[0].text,'Ветер · автоматически');
  }finally{Date.now=now;globalThis.WebSocket=prevWS;}
});

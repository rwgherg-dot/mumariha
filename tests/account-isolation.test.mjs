import test from 'node:test';
import assert from 'node:assert/strict';
import {createStorage,createFreshProfile} from '../js/17-storage.js?v=accountfix1';
import {createAccount} from '../js/24-account.js?v=accountfix1';

const GAME='mumarikha.journal.v1',ACCOUNT='mumarikha.account.v1',OWNER='mumarikha.profile.owner.v1',GUEST='mumarikha.guest.v1';
const settle=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r));};
function fixture(initial,handler){
  const before=Object.fromEntries(['localStorage','fetch','window','location','setInterval'].map(k=>[k,globalThis[k]]));
  const values=new Map(Object.entries(initial)),elements=new Map(),requests=[];
  let reloads=0;
  globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
  globalThis.window={addEventListener(){},dispatchEvent(){}};
  globalThis.setInterval=()=>0;
  globalThis.location={reload(){reloads++;}};
  globalThis.fetch=async (url,options)=>{
    const entry={path:new URL(url).pathname,method:options.method,token:options.headers.Authorization,body:options.body?JSON.parse(options.body):null};
    requests.push(entry);
    const data=await handler(entry);
    return {ok:!data.error,status:data.error?data.status||400:200,json:async()=>data};
  };
  const doc={getElementById(id){if(!elements.has(id))elements.set(id,{value:'',addEventListener(k,fn){this[k]=fn;}});return elements.get(id);},querySelectorAll:()=>[]};
  const storage=createStorage();
  return {values,requests,doc,storage,create:()=>createAccount(doc,storage),get reloads(){return reloads;},
    click(id){doc.getElementById(id).click();},restore(){Object.assign(globalThis,before);}};
}
function rich(){
  const profile=createFreshProfile();
  profile.market.cash=1000000000;profile.market.owned=['mebaru','camp-flood'];
  profile.market.equipped.lure='mebaru';profile.market.equipped.light='camp-flood';
  profile.rewardCredits=1000;profile.collection.owned=['0:1'];profile.collection.equipped=[1,0,0];
  return profile;
}
test('legacy relay registration uploads only a fresh starter profile, even while guest autosaves',async()=>{
  let server=null,f;
  f=fixture({[GAME]:JSON.stringify(rich())},async req=>{
    if(req.path==='/api/register')return {token:'new-token',player:{id:2,name:'new'}};
    assert.equal(req.token,'Bearer new-token');
    if(req.method==='GET'){
      if(!server)f.storage.setSetting('volume',.4); // background save while switching
      return {profile:server};
    }
    assert.equal(req.body.revision,0);
    assert.deepEqual(req.body.state,createFreshProfile());
    server={revision:1,state:req.body.state};return {revision:1};
  });
  try{
    f.create();f.doc.getElementById('account-name').value='new';f.doc.getElementById('account-password').value='test12345';f.click('account-register');await settle();
    assert.equal(f.reloads,1);assert.equal(f.storage.state.market.cash,0);
    assert.deepEqual(f.storage.state.market.owned,[]);assert.equal(f.storage.state.market.equipped.lure,'drop');
    assert.equal(f.storage.state.rewardCredits,0);assert.deepEqual(f.storage.state.collection.owned,[]);
    assert.equal(JSON.parse(f.values.get(GUEST)).market.cash,1000000000);
    assert.equal(JSON.parse(f.values.get(ACCOUNT)).playerId,2);
    assert.equal(f.values.get(OWNER),'2');
    f.storage.grantAdminBalance(); // late old-scene callback before reload
    assert.equal(JSON.parse(f.values.get(GAME)).market.cash,0);
    assert.equal(f.requests.filter(r=>r.path==='/api/profile'&&r.method==='POST').length,1);
  }finally{f.restore();}
});

test('server-initialized account never uploads the guest save or old equipment',async()=>{
  const f=fixture({[GAME]:JSON.stringify(rich())},async req=>{
    if(req.path==='/api/register')return {token:'new-token',player:{id:'3',name:'new'}};
    assert.equal(req.method,'GET');return {profile:{revision:1,state:createFreshProfile()}};
  });
  try{
    f.create();f.click('account-register');await settle();assert.equal(f.reloads,1);
    assert.equal(f.storage.state.market.cash,0);assert.equal(f.storage.state.market.equipped.light,undefined);
    assert.equal(f.requests.length,2);
  }finally{f.restore();}
});

test('log out keeps server-owned admin progress intact and restores guest separately',async()=>{
  const f=fixture({[GAME]:JSON.stringify(rich()),[GUEST]:JSON.stringify(createFreshProfile()),[OWNER]:'1',[ACCOUNT]:JSON.stringify({token:'old',name:'old',playerId:'1',revision:4,dirty:false,pending:[]})},async req=>{
    if(req.path==='/api/logout')return {ok:true};
    assert.equal(req.method,'GET');return {profile:{revision:4,state:rich()}};
  });
  try{
    f.create();await settle();f.click('account-logout');await settle();assert.equal(f.reloads,1);
    assert.equal(f.storage.state.market.cash,0);assert.equal(f.values.has(ACCOUNT),false);assert.equal(f.values.has(OWNER),false);
    assert.equal(f.requests.filter(r=>r.path==='/api/profile'&&r.method==='POST').length,0);
  }finally{f.restore();}
});

test('mismatched browser save is never autosaved under a different account',async()=>{
  let release;
  const gate=new Promise(r=>release=r);
  const remote=createFreshProfile();remote.market.cash=450;
  const f=fixture({[GAME]:JSON.stringify(rich()),[OWNER]:'1',[ACCOUNT]:JSON.stringify({token:'other',name:'other',playerId:2,revision:1,dirty:true,pending:[]})},async req=>{
    assert.equal(req.method,'GET');await gate;return {profile:{revision:1,state:remote}};
  });
  try{
    f.create();
    f.storage.grantAdminBalance(); // autosave during profile recovery must not leak
    await settle();assert.equal(f.requests.length,1);
    release();await settle();
    assert.equal(f.storage.state.market.cash,450);assert.equal(f.values.get(OWNER),'2');
    assert.equal(JSON.parse(f.values.get('mumarikha.profile.backup.owner.1')).market.cash,1000000000);
    assert.equal(f.requests.length,1);
  }finally{release();f.restore();}
});

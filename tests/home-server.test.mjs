import test from 'node:test';
import assert from 'node:assert/strict';
import {createPublicMultiplayer} from '../js/26-public-network.js';

test('home connection omits account credentials and falls back on failure', async t=>{
  const saved=globalThis.WebSocket;
  t.after(()=>{globalThis.WebSocket=saved});
  let socket;
  globalThis.WebSocket=class {
    static OPEN=1;
    readyState=1;
    constructor(url){this.url=url;socket=this}
    send(data){this.packet=JSON.parse(data)}
    close(){this.readyState=3}
  };
  const net=createPublicMultiplayer({onState(){},onRoster(){},getToken:()=>'test'});
  t.after(()=>net.leave());
  net.connect('A');
  await new Promise(r=>setTimeout(r,20));
  socket.onopen();
  assert.ok(socket.url.endsWith('.ts.net/public'));
  assert.ok(!('token' in socket.packet));
  socket.onclose({code:1006});
  await new Promise(r=>setTimeout(r,1000));
  socket.onopen();
  assert.ok(socket.url.endsWith('.onreza.app/public'));
  assert.equal(socket.packet.token,'test');
});

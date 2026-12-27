import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
for(const mode of ['desktop','mobile']){
  test('real player GLB arms and active fishing model fit the '+mode+' camera',()=>{
    const args=['--experimental-loader','./tests/three-loader.mjs','scripts/tackle-pose-audit.mjs','--check'];
    if(mode==='mobile')args.push('--mobile');
    const result=spawnSync(process.execPath,args,{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:1024*1024});
    assert.equal(result.status,0,result.stderr+'\n'+result.stdout);
    assert.match(result.stdout,new RegExp('count: '+(mode==='mobile'?40:50)));
    assert.match(result.stdout,/crankNoRays: 0/);
    assert.match(result.stdout,/handleOutside: 0/);
  });
}

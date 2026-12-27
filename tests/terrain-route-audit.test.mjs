import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
test('all rural routes have raised virgin snow, visible banks and matching physical/mesh height, no loose pockets on spawn',()=>{
  const root=fileURLToPath(new URL('../',import.meta.url));
  const result=spawnSync(process.execPath,['--experimental-loader','./tests/three-loader.mjs','scripts/terrain-route-audit.mjs','--check'],{cwd:root,encoding:'utf8',timeout:45000,maxBuffer:1024*1024});
  assert.equal(result.status,0,result.stderr.slice(-3000)+'\n'+result.stdout);
  const a=JSON.parse(result.stdout.slice(result.stdout.indexOf('{')));
  assert.ok(a.openSections>=1200);assert.ok(a.plazaSamples>=1700);
  assert.equal(a.plazaBad,0);assert.equal(a.lowFields,0);assert.equal(a.lowBanks,0);
  assert.equal(a.rayMissing,0);assert.ok(a.rayCount>=500);
  assert.ok(a.meshHeightError.max<.001);
});

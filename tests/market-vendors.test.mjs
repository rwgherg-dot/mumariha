import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from '../assets/vendor/market-three-addons/loaders/GLTFLoader.js';

for (const name of ['Petrovich', 'Alexey', 'Marina']) {
  test(name + ' has animated head, vertex colours and two lighter distance meshes', async () => {
    const data = await readFile(new URL('../assets/models/'+name+'.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(data).buffer, '');
    const part = id => scene.getObjectByName(name+'_'+id);
    assert.equal(part('Eyes').parent, part('Head'));
    assert.equal(part('Head').parent, part('Coat'));
    const triangles = root => {
      let count = 0;
      root.traverse(mesh => {
        assert.ok(mesh.isMesh && mesh.geometry.hasAttribute('color'));
        count += mesh.geometry.index.count / 3;
      });
      return count;
    };
    const [near, mid, far] = ['Coat', 'LOD1', 'LOD2'].map(id => triangles(part(id)));
    assert.ok(near <= 10000 && near > mid && mid > far && far > 0);
  });
}

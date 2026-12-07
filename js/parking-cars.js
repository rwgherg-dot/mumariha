import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const CAR_MODELS = [
  { url: './assets/models/cars/UAZHanter-v1.glb', length: 4.15, yawOffset: 0 },
  { url: './assets/models/cars/lada_azimut (1).glb', length: 4.42, yawOffset: 0 },
];

export async function loadCarTemplates() {
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');

  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);

  const loaded = await Promise.all(
    CAR_MODELS.map(
      (cfg) =>
        new Promise((resolve) => {
          loader.load(
            encodeURI(cfg.url),
            (gltf) => resolve({ scene: gltf.scene, cfg }),
            undefined,
            (err) => {
              console.warn(`[parking-cars] Не удалось загрузить ${cfg.url}:`, err);
              resolve(null);
            }
          );
        })
    )
  );

  dracoLoader.dispose();
  return loaded.filter(Boolean);
}

export function createNormalizedCar(template, cfg) {
  const wrapper = new THREE.Group();
  const model = template.clone(true);

  model.rotation.y = cfg.yawOffset || 0;
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);

  const rawLength = Math.max(size.x, size.z) || 1;
  const scale = (cfg.length || 4.3) / rawLength;
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);

  model.position.set(-center.x, -scaledBox.min.y, -center.z);

  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  wrapper.add(model);
  return wrapper;
}

export async function replaceParkingCars(carObjects) {
  const templates = await loadCarTemplates();
  if (!templates.length) return;

  carObjects.forEach((oldCar, index) => {
    if (!oldCar || !oldCar.parent) return;

    const pick = templates[index % templates.length];
    const newCar = createNormalizedCar(pick.scene, pick.cfg);

    newCar.position.copy(oldCar.position);
    newCar.rotation.copy(oldCar.rotation);

    oldCar.parent.add(newCar);
    oldCar.removeFromParent();
  });
}

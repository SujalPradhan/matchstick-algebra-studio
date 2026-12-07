import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface BlenderModels {
  matchstick: THREE.Group;
  pegNode: THREE.Group;
  matchbox: THREE.Group;
}

let cachedPromise: Promise<BlenderModels> | null = null;

function enableShadows(root: THREE.Object3D) {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

export function loadBlenderModels(): Promise<BlenderModels> {
  if (cachedPromise) return cachedPromise;

  const loader = new GLTFLoader();
  const base = import.meta.env.BASE_URL || './';

  const loadOne = (filename: string) =>
    new Promise<THREE.Group>((resolve, reject) => {
      loader.load(
        `${base}models/${filename}`,
        (gltf) => {
          const group = gltf.scene;
          enableShadows(group);
          resolve(group);
        },
        undefined,
        reject
      );
    });

  cachedPromise = Promise.all([
    loadOne('matchstick.glb'),
    loadOne('peg_node.glb'),
    loadOne('matchbox.glb'),
  ]).then(([matchstick, pegNode, matchbox]) => ({
    matchstick,
    pegNode,
    matchbox,
  }));

  return cachedPromise;
}

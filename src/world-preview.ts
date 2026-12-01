import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import { AgentWorld } from './lib/agent-world';
import { defaultAgentProfiles } from './lib/agency-roster';

/** Dev-only 3D preview of the agent world. Not part of the packaged app. */

const canvas = document.querySelector<HTMLCanvasElement>('#world');
if (!canvas) throw new Error('The agent world preview needs its canvas.');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 100);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 2.5;
controls.maxDistance = 12;
function frameWorld() {
  const aspect = Math.max(0.5, window.innerWidth / window.innerHeight);
  const halfVertical = Math.tan(((camera.fov / 2) * Math.PI) / 180);
  const distance = Math.max(3.2, (4.3 / 2) / (halfVertical * aspect));
  camera.position.set(0, distance * 0.24, distance);
  controls.target.set(0, 0.56, 0);
  camera.lookAt(controls.target);
  controls.update();
}
frameWorld();

scene.add(new THREE.HemisphereLight(0xd9f9ff, 0x192133, 2.2));
const key = new THREE.DirectionalLight(0xffffff, 3.2);
key.position.set(2.5, 4, 3);
scene.add(key);
const rim = new THREE.DirectionalLight(0xffd21a, 2.4);
rim.position.set(-3, 2, -2);
scene.add(rim);

const grid = new THREE.GridHelper(12, 48, 0x285b60, 0x202a3b);
grid.position.y = -0.012;
scene.add(grid);

const world = new AgentWorld(defaultAgentProfiles());
scene.add(world.group);
world.setRouted('engineering');

const raycaster = new THREE.Raycaster();
canvas.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  raycaster.setFromCamera(
    new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -(((event.clientY - rect.top) / rect.height) * 2 - 1),
    ),
    camera,
  );
  const picked = world.pick(raycaster);
  if (picked) world.setRouted(picked);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const delta = clock.getDelta();
  world.update(clock.elapsedTime, delta, false);
  controls.update();
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  frameWorld();
});

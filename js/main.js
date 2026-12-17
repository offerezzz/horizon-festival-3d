import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { World } from './world.js';
import { CarPhysics } from './carPhysics.js';
import { GameAudio } from './audio.js';
import { GameUI } from './ui.js';

/**
 * Horizon Festival 3D — Main Entry Point
 * - Daytime sunny WebGL renderer (PCFSoftShadowMap + ACESFilmicToneMapping)
 * - Loads real .glb Sports Car (Ferrari 458 via Three.js r170 CDN) with wheel rigging & material tuning
 * - Multi-part sculpted sports car fallback if offline/CORS blocked
 * - Dynamic chase camera with speed-reactive FOV + hood camera
 */

const canvas = document.getElementById('game-canvas');
const loadingScreen = document.getElementById('loading-screen');
const loadingStatus = document.getElementById('loading-status');
const loadingBarFill = document.getElementById('loading-bar-fill');
const btnStart = document.getElementById('btn-start');
const hudEl = document.getElementById('hud');

const setProgress = (pct, text) => {
  loadingBarFill.style.width = `${pct}%`;
  if (text) loadingStatus.textContent = text;
};

// 1. Renderer & Scene Setup (Strictly Bright Sunny Daytime)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd0f2);
scene.fog = new THREE.FogExp2(0xc7dff0, 0.00145);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 1600);

// 2. Natural Daytime Lighting
const hemiLight = new THREE.HemisphereLight(0x9bd3ff, 0x7b8a57, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff4dc, 2.75);
sunLight.position.set(80, 95, -90);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 320;
const shadowBounds = 65;
sunLight.shadow.camera.left = -shadowBounds;
sunLight.shadow.camera.right = shadowBounds;
sunLight.shadow.camera.top = shadowBounds;
sunLight.shadow.camera.bottom = -shadowBounds;
sunLight.shadow.bias = -0.0004;
scene.add(sunLight);
scene.add(sunLight.target);

// 3. GLTF + Draco Loader with CORS enabled
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);
gltfLoader.setCrossOrigin('anonymous');

// 4. Car Assembly (Real .glb + High-Detail Sculpted Fallback)
const carRoot = new THREE.Group();
const carBodyTilt = new THREE.Group();
carRoot.add(carBodyTilt);
scene.add(carRoot);

const riggedWheels = {
  frontPivots: [],
  allSpin: []
};

function buildFallbackSportsCar() {
  const group = new THREE.Group();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xd62828,
    metalness: 0.65,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a2634,
    metalness: 0.15,
    roughness: 0.06,
    transparent: true,
    opacity: 0.78
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.55, metalness: 0.4 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xffe4b5, emissiveIntensity: 0.6 });
  const taillightMat = new THREE.MeshStandardMaterial({ color: 0xd91c1c, emissive: 0x8f0d0d, emissiveIntensity: 0.5 });

  // Lower aerodynamic chassis
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.54, 4.45), paintMat);
  lowerBody.position.set(0, 0.52, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  group.add(lowerBody);

  // Hood slope & front splitter
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.1, 0.45), trimMat);
  splitter.position.set(0, 0.26, -2.18);
  group.add(splitter);

  // Cabin & greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.48, 2.05), glassMat);
  cabin.position.set(0, 0.98, 0.12);
  cabin.castShadow = true;
  group.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 1.35), paintMat);
  roof.position.set(0, 1.24, 0.18);
  roof.castShadow = true;
  group.add(roof);

  // Rear Wing Spoiler
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.07, 0.36), trimMat);
  wing.position.set(0, 1.08, 2.02);
  wing.castShadow = true;
  const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.22), trimMat);
  strutL.position.set(-0.55, 0.92, 1.98);
  const strutR = strutL.clone();
  strutR.position.x = 0.55;
  group.add(wing, strutL, strutR);

  // Headlights & Taillights
  for (const s of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), headlightMat);
    hl.position.set(s, 0.62, -2.23);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.08), taillightMat);
    tl.position.set(s, 0.64, 2.23);
    group.add(hl, tl);
  }

  // 4 Detailed Wheels (Tire + Alloy Rim)
  const tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.28, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd6dce2, metalness: 0.85, roughness: 0.2 });

  const wheelPositions = [
    { x: -0.96, y: 0.35, z: -1.36, front: true },
    { x: 0.96, y: 0.35, z: -1.36, front: true },
    { x: -0.96, y: 0.35, z: 1.38, front: false },
    { x: 0.96, y: 0.35, z: 1.38, front: false }
  ];

  for (const wp of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, wp.y, wp.z);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    spinGroup.add(tire, rim);

    pivot.add(spinGroup);
    group.add(pivot);

    if (wp.front) riggedWheels.frontPivots.push(pivot);
    riggedWheels.allSpin.push(spinGroup);
  }

  return group;
}

async function loadPlayerCar() {
  return new Promise((resolve) => {
    gltfLoader.load(
      'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/ferrari.glb',
      (gltf) => {
        const model = gltf.scene;
        const bodyPaint = new THREE.MeshPhysicalMaterial({
          color: 0xd62828, // Sunlit Crimson Forza Rosso
          metalness: 0.72,
          roughness: 0.22,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06
        });
        const detailsMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          metalness: 0.88,
          roughness: 0.28
        });
        const glassMat = new THREE.MeshPhysicalMaterial({
          color: 0x1e2c38,
          metalness: 0.2,
          roughness: 0.05,
          transparent: true,
          opacity: 0.65
        });

        const wheelCandidates = [];

        model.traverse((obj) => {
          const name = (obj.name || '').toLowerCase();
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (name === 'body') {
              obj.material = bodyPaint;
            } else if (name.includes('glass')) {
              obj.material = glassMat;
            } else if (name.includes('rim') || name === 'trim') {
              obj.material = detailsMat;
            }
          }
          if (/^wheel_(fl|fr|rl|rr)$/.test(name)) {
            wheelCandidates.push({ obj, isFront: name.includes('_f') });
          }
        });

        // Wrap front wheels in steering pivots so spin (X) and steer (Y) stay clean
        for (const w of wheelCandidates) {
          if (w.isFront && w.obj.parent) {
            const pivot = new THREE.Group();
            pivot.position.copy(w.obj.position);
            w.obj.parent.add(pivot);
            w.obj.position.set(0, 0, 0);
            pivot.add(w.obj);
            riggedWheels.frontPivots.push(pivot);
          }
          riggedWheels.allSpin.push(w.obj);
        }

        carBodyTilt.add(model);
        resolve(true);
      },
      undefined,
      () => {
        // Automatic high-detail fallback if CDN/CORS fails
        carBodyTilt.add(buildFallbackSportsCar());
        resolve(false);
      }
    );
  });
}

// 5. Input Handling (Keyboard + Touch shared state)
const input = {
  throttle: false,
  brake: false,
  left: false,
  right: false,
  handbrake: false
};

let cameraMode = 'chase'; // 'chase' | 'hood'
let physics = null;
let audio = new GameAudio();
let ui = null;
let gameStarted = false;

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') input.throttle = true;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') input.brake = true;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = true;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = true;
  if (e.code === 'Space') {
    input.handbrake = true;
    e.preventDefault();
  }
  if (e.code === 'KeyC' && gameStarted) {
    cameraMode = cameraMode === 'chase' ? 'hood' : 'chase';
    const btnCam = document.getElementById('btn-camera');
    if (btnCam) btnCam.textContent = cameraMode === 'chase' ? 'КАМЕРА: ПОГОНЯ' : 'КАМЕРА: КАПОТ';
  }
  if (e.code === 'KeyR' && physics && gameStarted) {
    physics.reset();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') input.throttle = false;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') input.brake = false;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = false;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = false;
  if (e.code === 'Space') input.handbrake = false;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 6. Initialize World, Car & Loop
const world = new World(scene, gltfLoader);
const camPos = new THREE.Vector3(0, 4, 8);
const camLook = new THREE.Vector3(0, 1.2, -10);

async function initGame() {
  setProgress(20, 'Построение трассы и рельефа...');
  await world.build(setProgress);

  setProgress(82, 'Загрузка 3D-модели спорткара...');
  await loadPlayerCar();

  physics = new CarPhysics(scene, world);
  ui = new GameUI(world, audio, input, {
    onToggleCamera: () => {
      cameraMode = cameraMode === 'chase' ? 'hood' : 'chase';
      return cameraMode;
    },
    onResetCar: () => physics.reset()
  });

  // Snap initial camera behind car
  camPos.set(physics.position.x, physics.position.y + 3.2, physics.position.z + 7.5);
  camera.position.copy(camPos);

  setProgress(100, 'Готово! Выходите на старт фестиваля.');
  btnStart.classList.remove('hidden');

  btnStart.addEventListener('click', () => {
    gameStarted = true;
    loadingScreen.classList.add('hidden');
    hudEl.classList.remove('hidden');
    audio.init();
  });

  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    if (gameStarted) {
      physics.update(dt, input);
      audio.update(physics.rpm, input.throttle, physics.slipIntensity, physics.speedKmh);
      ui.update(dt, physics);
    }

    // Sync Car Visuals
    carRoot.position.copy(physics.position);
    carRoot.rotation.y = physics.heading;
    carBodyTilt.rotation.z = physics.bodyRoll;
    carBodyTilt.rotation.x = physics.bodyPitch;

    // Spin & steer wheels
    for (const pivot of riggedWheels.frontPivots) {
      pivot.rotation.y = physics.steerAngle;
    }
    for (const w of riggedWheels.allSpin) {
      w.rotation.x = -physics.wheelSpin;
    }

    // Move dynamic shadow frustum with the car
    sunLight.position.set(physics.position.x + 70, physics.position.y + 90, physics.position.z - 80);
    sunLight.target.position.copy(physics.position);
    sunLight.target.updateMatrixWorld();

    // Dynamic Forza Camera (Inertial Chase + Speed-Reactive FOV or Hood View)
    const forward = new THREE.Vector3(-Math.sin(physics.heading), 0, -Math.cos(physics.heading));

    if (cameraMode === 'chase') {
      const speedRatio = Math.min(physics.speedKmh / 270, 1);
      const targetFov = 60 + speedRatio * 18;
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 6));
      camera.updateProjectionMatrix();

      const desiredPos = new THREE.Vector3(
        physics.position.x - forward.x * (6.6 + speedRatio * 1.1),
        physics.position.y + 2.55 + speedRatio * 0.2,
        physics.position.z - forward.z * (6.6 + speedRatio * 1.1)
      );
      camPos.lerp(desiredPos, Math.min(1, dt * 7.5));

      const desiredLook = new THREE.Vector3(
        physics.position.x + forward.x * 10,
        physics.position.y + 1.25,
        physics.position.z + forward.z * 10
      );
      camLook.lerp(desiredLook, Math.min(1, dt * 11));

      camera.position.copy(camPos);
      camera.lookAt(camLook);
    } else {
      // Hood camera
      camera.fov = THREE.MathUtils.lerp(camera.fov, 70, Math.min(1, dt * 8));
      camera.updateProjectionMatrix();
      camera.position.set(
        physics.position.x + forward.x * 0.45,
        physics.position.y + 1.28,
        physics.position.z + forward.z * 0.45
      );
      camera.lookAt(
        physics.position.x + forward.x * 24,
        physics.position.y + 1.05 + physics.bodyPitch * 6,
        physics.position.z + forward.z * 24
      );
    }

    renderer.render(scene, camera);
  }

  animate();
}

initGame();

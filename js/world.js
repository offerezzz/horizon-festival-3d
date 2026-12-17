import * as THREE from 'three';

/**
 * Procedural PBR Texture Generators (Asphalt, Dirt, Kerbs)
 * + Terrain, Closed Circuit, Shortcuts, Ramps, Festival Hub, and InstancedMesh Props.
 */

export const TRACK_WAYPOINTS = [
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(0, 0, -140),
  new THREE.Vector3(45, 0, -255),
  new THREE.Vector3(165, 0, -310),
  new THREE.Vector3(290, 0, -260),
  new THREE.Vector3(340, 0, -135),
  new THREE.Vector3(280, 0, -10),
  new THREE.Vector3(175, 0, 55),
  new THREE.Vector3(215, 0, 175),
  new THREE.Vector3(145, 0, 285),
  new THREE.Vector3(20, 0, 270),
  new THREE.Vector3(-85, 0, 180),
  new THREE.Vector3(-45, 0, 95)
];

export const DIRT_SHORTCUT_POINTS = [
  new THREE.Vector3(155, 0, -295),
  new THREE.Vector3(180, 0, -155),
  new THREE.Vector3(215, 0, -45),
  new THREE.Vector3(180, 0, 48)
];

export const ROAD_WIDTH = 18;
export const DIRT_WIDTH = 11;

export const RAMPS = [
  { x: 185, z: -140, rotY: Math.PI * 0.93, width: 9, length: 18, height: 3.6 },
  { x: 318, z: -195, rotY: Math.PI * 0.88, width: 8, length: 16, height: 3.0 },
  { x: -35, z: 138, rotY: -Math.PI * 0.14, width: 8.5, length: 16, height: 3.2 }
];

function createAsphaltTextures() {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');

  // Dark weathered asphalt base
  ctx.fillStyle = '#33363b';
  ctx.fillRect(0, 0, size, size);

  // Aggregate mineral grain
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = 40 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${shade},${shade + 1},${shade + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Tire wear dark bands
  const gradL = ctx.createLinearGradient(size * 0.2, 0, size * 0.36, 0);
  gradL.addColorStop(0, 'rgba(18,19,22,0)');
  gradL.addColorStop(0.5, 'rgba(18,19,22,0.28)');
  gradL.addColorStop(1, 'rgba(18,19,22,0)');
  ctx.fillStyle = gradL;
  ctx.fillRect(size * 0.2, 0, size * 0.16, size);

  const gradR = ctx.createLinearGradient(size * 0.64, 0, size * 0.8, 0);
  gradR.addColorStop(0, 'rgba(18,19,22,0)');
  gradR.addColorStop(0.5, 'rgba(18,19,22,0.28)');
  gradR.addColorStop(1, 'rgba(18,19,22,0)');
  ctx.fillStyle = gradR;
  ctx.fillRect(size * 0.64, 0, size * 0.16, size);

  // Crisp white solid edge lines
  ctx.fillStyle = 'rgba(242, 244, 247, 0.9)';
  ctx.fillRect(16, 0, 10, size);
  ctx.fillRect(size - 26, 0, 10, size);

  // Dashed center line
  ctx.fillStyle = 'rgba(240, 210, 110, 0.82)';
  ctx.fillRect(size / 2 - 4, 30, 8, 170);
  ctx.fillRect(size / 2 - 4, 290, 8, 170);

  // Roughness / Bump map
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 140 + Math.floor(Math.random() * 110);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}

function createDirtTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9e7a4f';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 7000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 135 + Math.floor(Math.random() * 48);
    const g = 100 + Math.floor(Math.random() * 38);
    const b = 62 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKerbTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d93829';
  ctx.fillRect(0, 0, 64, 128);
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 128, 64, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGroundFallbackTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#738c49';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const pick = Math.random();
    ctx.fillStyle = pick > 0.35 ? '#667f40' : pick > 0.12 ? '#859b54' : '#9c8c58';
    ctx.fillRect(x, y, 3, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(95, 95);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRibbonGeometry(curve, segments, width, yOffset, closed = true) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const up = new THREE.Vector3(0, 1, 0);
  const totalLength = curve.getLength();
  const count = closed ? segments : segments;

  for (let i = 0; i <= count; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t % 1);
    const tangent = curve.getTangentAt(t % 1).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();

    const leftPt = pt.clone().addScaledVector(right, -width * 0.5);
    const rightPt = pt.clone().addScaledVector(right, width * 0.5);

    positions.push(leftPt.x, yOffset, leftPt.z);
    positions.push(rightPt.x, yOffset, rightPt.z);
    normals.push(0, 1, 0, 0, 1, 0);

    const vCoord = (t * totalLength) / 14;
    uvs.push(0, vCoord, 1, vCoord);

    if (i < count) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

function buildKerbSideGeometry(curve, segments, roadWidth, sideSign, kerbWidth = 1.15) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const up = new THREE.Vector3(0, 1, 0);
  const totalLength = curve.getLength();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t % 1);
    const tangent = curve.getTangentAt(t % 1).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();

    const innerDist = sideSign * (roadWidth * 0.5 - 0.15);
    const outerDist = sideSign * (roadWidth * 0.5 + kerbWidth);
    const pInner = pt.clone().addScaledVector(right, innerDist);
    const pOuter = pt.clone().addScaledVector(right, outerDist);

    positions.push(pInner.x, 0.08, pInner.z);
    positions.push(pOuter.x, 0.03, pOuter.z);
    normals.push(0, 1, 0, 0, 1, 0);
    const vCoord = (t * totalLength) / 5.5;
    uvs.push(0, vCoord, 1, vCoord);

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (sideSign > 0) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

function extractFirstMesh(root) {
  let found = null;
  root.traverse((child) => {
    if (!found && child.isMesh && child.geometry) {
      found = child;
    }
  });
  return found;
}

function createFallbackTreeMesh() {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4c32, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b6e38, roughness: 0.82 });

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.44, 3.2, 7);
  trunkGeo.translate(0, 1.6, 0);
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);

  const crownGeo = new THREE.ConeGeometry(2.35, 5.4, 7);
  crownGeo.translate(0, 5.2, 0);
  const crown = new THREE.Mesh(crownGeo, leafMat);

  group.add(trunk, crown);
  return { trunkGeo, trunkMat, crownGeo, crownMat: leafMat };
}

function createFallbackRockGeometry() {
  const geo = new THREE.DodecahedronGeometry(1.5, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.82 + 0.32 * Math.sin(vx * 2.1 + vz * 1.7) * Math.cos(vy * 2.3);
    pos.setXYZ(i, vx * n, vy * n * 0.72, vz * n);
  }
  geo.computeVertexNormals();
  return geo;
}

export class World {
  constructor(scene, gltfLoader) {
    this.scene = scene;
    this.gltfLoader = gltfLoader;
    this.trackCurve = new THREE.CatmullRomCurve3(TRACK_WAYPOINTS, true, 'catmullrom', 0.45);
    this.dirtCurve = new THREE.CatmullRomCurve3(DIRT_SHORTCUT_POINTS, false, 'catmullrom', 0.5);

    this.trackSamples = this.trackCurve.getSpacedPoints(360);
    this.dirtSamples = this.dirtCurve.getSpacedPoints(90);

    this.startPosition = new THREE.Vector3(0, 0.25, -8);
    this.startHeading = 0; // Facing -Z
  }

  async build(onProgress) {
    this._buildSkyDome();
    this._buildTerrain();
    this._buildRoadAndShortcut();
    this._buildFestivalHub();
    this._buildRamps();
    if (onProgress) onProgress(45, 'Загрузка 3D-деревьев и скал...');
    await this._buildInstancedNature();
    if (onProgress) onProgress(70, 'Сборка окружения завершена...');
  }

  _buildSkyDome() {
    const skyGeo = new THREE.SphereGeometry(1200, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x2876cc) },
        horizonColor: { value: new THREE.Color(0xb8dcf5) },
        sunColor: { value: new THREE.Color(0xfff6dd) },
        sunDir: { value: new THREE.Vector3(0.52, 0.46, -0.72).normalize() }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPosition;
        void main() {
          vec3 dir = normalize(vWorldPosition);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 sky = mix(horizonColor, topColor, pow(h, 0.55));
          float sunAmt = max(dot(dir, sunDir), 0.0);
          sky += sunColor * pow(sunAmt, 16.0) * 0.28;
          sky += vec3(1.0, 0.99, 0.95) * smoothstep(0.9985, 0.9996, sunAmt) * 0.95;
          gl_FragColor = vec4(sky, 1.0);
        }
      `
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(sky);
  }

  _buildTerrain() {
    const fallbackTex = createGroundFallbackTexture();
    const groundMat = new THREE.MeshStandardMaterial({
      map: fallbackTex,
      roughness: 0.94,
      metalness: 0.0
    });

    // Load real seamless grass texture from Three.js CDN with CORS
    const texLoader = new THREE.TextureLoader();
    texLoader.setCrossOrigin('anonymous');
    texLoader.load(
      'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/textures/terrain/grasslight-big.jpg',
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(90, 90);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        groundMat.map = tex;
        groundMat.color.setHex(0xc9d1a0); // Warm sunlit Mediterranean/Mexican tint
        groundMat.needsUpdate = true;
      },
      undefined,
      () => {
        // Keeps procedural fallback seamlessly
      }
    );

    const groundGeo = new THREE.PlaneGeometry(1900, 1900, 48, 48);
    groundGeo.rotateX(-Math.PI / 2);

    // Subtle rolling perimeter hills far outside the track
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const distFromCenter = Math.hypot(x - 110, z - 10);
      if (distFromCenter > 390) {
        const edge = Math.min((distFromCenter - 390) / 280, 1.4);
        const h =
          (Math.sin(x * 0.012) * Math.cos(z * 0.011) * 18 +
            Math.sin(x * 0.025 + z * 0.018) * 8 +
            16) *
          edge *
          edge;
        pos.setY(i, Math.max(0, h));
      }
    }
    groundGeo.computeVertexNormals();

    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  _buildRoadAndShortcut() {
    const asphalt = createAsphaltTextures();
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphalt.map,
      roughnessMap: asphalt.roughnessMap,
      roughness: 0.86,
      metalness: 0.04
    });

    const roadGeo = buildRibbonGeometry(this.trackCurve, 340, ROAD_WIDTH, 0.05, true);
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    this.scene.add(roadMesh);

    // Red-and-white racing kerbs on both sides
    const kerbTex = createKerbTexture();
    const kerbMat = new THREE.MeshStandardMaterial({
      map: kerbTex,
      roughness: 0.78,
      metalness: 0.02
    });
    const leftKerb = new THREE.Mesh(buildKerbSideGeometry(this.trackCurve, 340, ROAD_WIDTH, -1), kerbMat);
    const rightKerb = new THREE.Mesh(buildKerbSideGeometry(this.trackCurve, 340, ROAD_WIDTH, 1), kerbMat);
    leftKerb.receiveShadow = true;
    rightKerb.receiveShadow = true;
    this.scene.add(leftKerb, rightKerb);

    // Dirt shortcut across the valley
    const dirtTex = createDirtTexture();
    const dirtMat = new THREE.MeshStandardMaterial({
      map: dirtTex,
      roughness: 0.96,
      metalness: 0.0
    });
    const dirtGeo = buildRibbonGeometry(this.dirtCurve, 90, DIRT_WIDTH, 0.035, false);
    const dirtMesh = new THREE.Mesh(dirtGeo, dirtMat);
    dirtMesh.receiveShadow = true;
    this.scene.add(dirtMesh);
  }

  _buildFestivalHub() {
    const hub = new THREE.Group();

    // Start/Finish Gantry Arch at z = -22
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.45, metalness: 0.25 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.55, metalness: 0.35 });
    const coralMat = new THREE.MeshStandardMaterial({ color: 0xe84a36, roughness: 0.5, metalness: 0.1 });
    const amberMat = new THREE.MeshStandardMaterial({ color: 0xf4a825, roughness: 0.5, metalness: 0.1 });

    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 11, 2.2), darkMat);
    leftPillar.position.set(-11.2, 5.5, -22);
    leftPillar.castShadow = true;
    leftPillar.receiveShadow = true;

    const rightPillar = leftPillar.clone();
    rightPillar.position.x = 11.2;

    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(24.4, 2.6, 2.4), whiteMat);
    topBeam.position.set(0, 10.2, -22);
    topBeam.castShadow = true;

    const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(24.5, 0.65, 2.5), coralMat);
    accentStrip.position.set(0, 8.9, -22);

    // Horizon Banner Canvas
    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 1024;
    bannerCanvas.height = 128;
    const bctx = bannerCanvas.getContext('2d');
    bctx.fillStyle = '#181a20';
    bctx.fillRect(0, 0, 1024, 128);
    bctx.fillStyle = '#e84a36';
    bctx.fillRect(0, 0, 28, 128);
    bctx.fillRect(996, 0, 28, 128);
    bctx.fillStyle = '#ffffff';
    bctx.font = 'italic 900 58px Montserrat, sans-serif';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText('HORIZON FESTIVAL  •  START / FINISH', 512, 66);

    const bannerTex = new THREE.CanvasTexture(bannerCanvas);
    bannerTex.colorSpace = THREE.SRGBColorSpace;
    const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.5 });
    const bannerFront = new THREE.Mesh(new THREE.PlaneGeometry(21, 2.2), bannerMat);
    bannerFront.position.set(0, 10.2, -20.75);
    const bannerBack = bannerFront.clone();
    bannerBack.rotation.y = Math.PI;
    bannerBack.position.z = -23.25;

    // Checkered Start Line on Road
    const checkCanvas = document.createElement('canvas');
    checkCanvas.width = 256;
    checkCanvas.height = 64;
    const cctx = checkCanvas.getContext('2d');
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < 4; y++) {
        cctx.fillStyle = (x + y) % 2 === 0 ? '#f5f5f5' : '#1b1d22';
        cctx.fillRect(x * 16, y * 16, 16, 16);
      }
    }
    const checkTex = new THREE.CanvasTexture(checkCanvas);
    checkTex.colorSpace = THREE.SRGBColorSpace;
    const startLine = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH - 1.2, 3.2),
      new THREE.MeshStandardMaterial({ map: checkTex, roughness: 0.85 })
    );
    startLine.rotation.x = -Math.PI / 2;
    startLine.position.set(0, 0.08, -22);
    startLine.receiveShadow = true;

    hub.add(leftPillar, rightPillar, topBeam, accentStrip, bannerFront, bannerBack, startLine);

    // Grandstands along both sides of start straight
    const buildGrandstand = (xPos, zPos, rotY) => {
      const stand = new THREE.Group();
      for (let tier = 0; tier < 4; tier++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(24, 1.1, 1.8), tier % 2 === 0 ? whiteMat : darkMat);
        step.position.set(0, 0.55 + tier * 1.1, tier * 1.5);
        step.castShadow = true;
        step.receiveShadow = true;
        stand.add(step);
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(25, 0.4, 7.5), whiteMat);
      roof.position.set(0, 7.2, 2.5);
      roof.rotation.x = 0.08;
      roof.castShadow = true;
      stand.add(roof);

      for (let p = -11; p <= 11; p += 11) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7.2, 0.35), darkMat);
        post.position.set(p, 3.6, 5.4);
        post.castShadow = true;
        stand.add(post);
      }
      stand.position.set(xPos, 0, zPos);
      stand.rotation.y = rotY;
      return stand;
    };

    hub.add(buildGrandstand(-19.5, -45, -Math.PI / 2));
    hub.add(buildGrandstand(-19.5, -75, -Math.PI / 2));
    hub.add(buildGrandstand(19.5, -45, Math.PI / 2));

    // Festival Flag Poles
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, 7.5, 6);
    const flagGeo = new THREE.BoxGeometry(1.8, 0.9, 0.06);
    for (let z = -10; z >= -115; z -= 15) {
      for (const side of [-13.5, 13.5]) {
        const pole = new THREE.Mesh(poleGeo, darkMat);
        pole.position.set(side, 3.75, z);
        pole.castShadow = true;
        const flag = new THREE.Mesh(flagGeo, (Math.abs(z) / 15) % 2 === 0 ? coralMat : amberMat);
        flag.position.set(side + (side > 0 ? 0.9 : -0.9), 6.8, z);
        hub.add(pole, flag);
      }
    }

    this.scene.add(hub);
  }

  _buildRamps() {
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xe69f24, roughness: 0.65, metalness: 0.15 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x383c42, roughness: 0.85, metalness: 0.05 });

    for (const r of RAMPS) {
      const group = new THREE.Group();
      const shape = new THREE.Shape();
      shape.moveTo(-r.length / 2, 0);
      shape.lineTo(r.length / 2, 0);
      shape.lineTo(r.length / 2, r.height);
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: r.width, bevelEnabled: false });
      // Align extruded wedge so X = width, Z = length (ramp rises toward -Z)
      extrudeGeo.translate(0, 0, -r.width / 2);
      extrudeGeo.rotateY(Math.PI / 2);

      const wedge = new THREE.Mesh(extrudeGeo, deckMat);
      wedge.castShadow = true;
      wedge.receiveShadow = true;
      group.add(wedge);

      // Side safety rails
      const railGeo = new THREE.BoxGeometry(0.35, 0.55, Math.hypot(r.length, r.height));
      const slopeAngle = Math.atan2(r.height, r.length);
      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(railGeo, rampMat);
        rail.position.set(s * (r.width / 2 - 0.15), r.height * 0.5 + 0.25, 0);
        rail.rotation.x = slopeAngle;
        rail.castShadow = true;
        group.add(rail);
      }

      group.position.set(r.x, 0, r.z);
      group.rotation.y = r.rotY;
      this.scene.add(group);
    }
  }

  async _buildInstancedNature() {
    const loadGlbSafe = (url) =>
      new Promise((resolve) => {
        this.gltfLoader.load(
          url,
          (gltf) => resolve(gltf),
          undefined,
          () => resolve(null)
        );
      });

    // Attempt loading real .glb nature assets from verified GitHub/jsDelivr CDN
    const [treeGltf, rockGltf, cliffGltf] = await Promise.all([
      loadGlbSafe('https://cdn.jsdelivr.net/gh/Arnklit/WaterwaysDemo@main/assets/models/tree.glb'),
      loadGlbSafe('https://cdn.jsdelivr.net/gh/Arnklit/WaterwaysDemo@main/assets/models/smooth_rock.glb'),
      loadGlbSafe('https://cdn.jsdelivr.net/gh/Arnklit/WaterwaysDemo@main/assets/models/cliff.glb')
    ]);

    const dummy = new THREE.Object3D();

    // Helper: deterministic PRNG so world layout is consistent
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const isClearOfRoads = (x, z, minClearance) => {
      for (let i = 0; i < this.trackSamples.length; i += 2) {
        const p = this.trackSamples[i];
        if (Math.hypot(x - p.x, z - p.z) < ROAD_WIDTH * 0.5 + minClearance) return false;
      }
      for (let i = 0; i < this.dirtSamples.length; i += 2) {
        const p = this.dirtSamples[i];
        if (Math.hypot(x - p.x, z - p.z) < DIRT_WIDTH * 0.5 + minClearance) return false;
      }
      // Keep festival hub area clear
      if (Math.abs(x) < 34 && z < 15 && z > -120) return false;
      return true;
    };

    // 1) Trees (~220 instances via InstancedMesh)
    const treeTransforms = [];
    for (let attempt = 0; attempt < 900 && treeTransforms.length < 220; attempt++) {
      const x = -220 + rand() * 720;
      const z = -430 + rand() * 840;
      if (!isClearOfRoads(x, z, 9)) continue;
      treeTransforms.push({
        x,
        z,
        scale: 0.85 + rand() * 0.75,
        rotY: rand() * Math.PI * 2
      });
    }

    const treeMeshes = [];
    if (treeGltf) {
      treeGltf.scene.traverse((c) => {
        if (c.isMesh && c.geometry) treeMeshes.push(c);
      });
    }

    if (treeMeshes.length > 0) {
      for (const src of treeMeshes) {
        const mat = Array.isArray(src.material) ? src.material[0].clone() : src.material.clone();
        const inst = new THREE.InstancedMesh(src.geometry, mat, treeTransforms.length);
        inst.castShadow = true;
        inst.receiveShadow = true;
        treeTransforms.forEach((t, i) => {
          dummy.position.set(t.x, 0, t.z);
          dummy.rotation.set(0, t.rotY, 0);
          dummy.scale.setScalar(t.scale * 2.2);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        });
        inst.instanceMatrix.needsUpdate = true;
        this.scene.add(inst);
      }
    } else {
      const fb = createFallbackTreeMesh();
      const trunkInst = new THREE.InstancedMesh(fb.trunkGeo, fb.trunkMat, treeTransforms.length);
      const crownInst = new THREE.InstancedMesh(fb.crownGeo, fb.crownMat, treeTransforms.length);
      trunkInst.castShadow = true;
      crownInst.castShadow = true;
      crownInst.receiveShadow = true;
      treeTransforms.forEach((t, i) => {
        dummy.position.set(t.x, 0, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);
        crownInst.setMatrixAt(i, dummy.matrix);
      });
      trunkInst.instanceMatrix.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      this.scene.add(trunkInst, crownInst);
    }

    // 2) Rocks (~130 instances via InstancedMesh)
    const rockTransforms = [];
    for (let attempt = 0; attempt < 600 && rockTransforms.length < 130; attempt++) {
      const x = -220 + rand() * 720;
      const z = -430 + rand() * 840;
      if (!isClearOfRoads(x, z, 6.5)) continue;
      rockTransforms.push({
        x,
        z,
        scaleX: 0.8 + rand() * 1.6,
        scaleY: 0.6 + rand() * 1.1,
        scaleZ: 0.8 + rand() * 1.6,
        rotY: rand() * Math.PI * 2
      });
    }

    const rockSrc = rockGltf ? extractFirstMesh(rockGltf.scene) : null;
    const rockGeo = rockSrc ? rockSrc.geometry : createFallbackRockGeometry();
    const rockMat = rockSrc
      ? rockSrc.material.clone()
      : new THREE.MeshStandardMaterial({ color: 0x8e8373, roughness: 0.92, metalness: 0.02 });
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockTransforms.length);
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;
    rockTransforms.forEach((r, i) => {
      dummy.position.set(r.x, 0, r.z);
      dummy.rotation.set(0, r.rotY, 0);
      dummy.scale.set(r.scaleX * (rockSrc ? 1.8 : 1), r.scaleY * (rockSrc ? 1.8 : 1), r.scaleZ * (rockSrc ? 1.8 : 1));
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    this.scene.add(rockInst);

    // 3) Scenic Cliffs on the Horizon (~22 instances)
    const cliffSrc = cliffGltf ? extractFirstMesh(cliffGltf.scene) : null;
    const cliffGeo = cliffSrc ? cliffSrc.geometry : createFallbackRockGeometry();
    const cliffMat = cliffSrc
      ? cliffSrc.material.clone()
      : new THREE.MeshStandardMaterial({ color: 0xa6896b, roughness: 0.95 });
    const cliffCount = 22;
    const cliffInst = new THREE.InstancedMesh(cliffGeo, cliffMat, cliffCount);
    cliffInst.receiveShadow = true;
    for (let i = 0; i < cliffCount; i++) {
      const ang = (i / cliffCount) * Math.PI * 2;
      const dist = 420 + rand() * 80;
      dummy.position.set(110 + Math.cos(ang) * dist, -1, 10 + Math.sin(ang) * dist);
      dummy.rotation.set(0, ang + rand(), 0);
      const s = cliffSrc ? 9 + rand() * 6 : 12 + rand() * 9;
      dummy.scale.set(s, s * 0.75, s);
      dummy.updateMatrix();
      cliffInst.setMatrixAt(i, dummy.matrix);
    }
    cliffInst.instanceMatrix.needsUpdate = true;
    this.scene.add(cliffInst);
  }

  /**
   * Returns { height, surface } at world (x, z).
   * surface: 'asphalt' | 'dirt' | 'grass' | 'ramp'
   */
  sampleGround(x, z) {
    // Check stunt ramps first
    for (const r of RAMPS) {
      const dx = x - r.x;
      const dz = z - r.z;
      const cos = Math.cos(-r.rotY);
      const sin = Math.sin(-r.rotY);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= r.width * 0.52 && Math.abs(lz) <= r.length * 0.5) {
        // Wedge rises from +length/2 (ground) to -length/2 (top)
        const progress = (r.length * 0.5 - lz) / r.length;
        return { height: Math.max(0, progress * r.height), surface: 'ramp' };
      }
    }

    // Check asphalt circuit proximity
    let minTrackDistSq = Infinity;
    for (let i = 0; i < this.trackSamples.length; i++) {
      const p = this.trackSamples[i];
      const dSq = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
      if (dSq < minTrackDistSq) minTrackDistSq = dSq;
    }
    if (minTrackDistSq <= (ROAD_WIDTH * 0.54) ** 2) {
      return { height: 0.05, surface: 'asphalt' };
    }

    // Check dirt shortcut proximity
    let minDirtDistSq = Infinity;
    for (let i = 0; i < this.dirtSamples.length; i++) {
      const p = this.dirtSamples[i];
      const dSq = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
      if (dSq < minDirtDistSq) minDirtDistSq = dSq;
    }
    if (minDirtDistSq <= (DIRT_WIDTH * 0.55) ** 2) {
      return { height: 0.035, surface: 'dirt' };
    }

    return { height: 0, surface: 'grass' };
  }
}

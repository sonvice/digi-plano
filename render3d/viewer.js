import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createWoodFloorMaps,
  createTileFloorMaps,
  createPlasterMaps,
  createConcreteMaps,
  createCabinetWoodMaps,
  createFabricMaps,
  createBrushedMetalMaps,
  createGrassMaps,
  createAsphaltMaps,
  createContactShadowTexture,
  createLabelSprite,
} from './textures.js';
import { buildDetailedFurniture } from './furniture.js';

const PLAN_CENTER = new THREE.Vector3(2.425, 0.85, 10.5);
const CUT_PLANE = new THREE.Plane(new THREE.Vector3(0, -1, 0), 2.85);

const PRESETS = {
  iso: { pos: [22.0, 25.0, 31.8], target: [2.5, 0.35, 11.2], fov: 30 },
  iso_north: { pos: [20.5, 23.0, -9.0], target: [2.45, 0.35, 10.0], fov: 30 },
  top: { pos: [2.425, 38.0, 10.56], target: [2.425, 0.0, 10.5], fov: 38 },
  front: { pos: [10.0, 6.8, 32.0], target: [2.4, 1.3, 18.8], fov: 35 },
  fondo: { pos: [11.6, 11.4, 7.8], target: [2.2, 0.5, 4.9], fov: 36 },
  frente: { pos: [12.0, 11.4, 19.2], target: [2.2, 0.5, 15.8], fov: 36 },
};

const MOODS = {
  golden: {
    bg: 0xd0cbc2,
    fog: [0xd0cbc2, 84, 210],
    sunColor: 0xffd29b,
    sunIntensity: 2.05,
    sunPos: [22, 12.6, 16],
    fillColor: 0xa6c1e2,
    fillIntensity: 0.28,
    hemiSky: 0xbed0e6,
    hemiGround: 0x625548,
    hemiIntensity: 0.48,
    exposure: 0.90,
    envIntensity: 0.22,
    interiorIntensity: 0.72,
  },
  day: {
    bg: 0xd7e0ea,
    fog: [0xd7e0ea, 90, 215],
    sunColor: 0xfff8ef,
    sunIntensity: 1.85,
    sunPos: [18, 22, 16],
    fillColor: 0xbcd1e8,
    fillIntensity: 0.30,
    hemiSky: 0xd4e4f7,
    hemiGround: 0x6b665f,
    hemiIntensity: 0.48,
    exposure: 0.90,
    envIntensity: 0.24,
    interiorIntensity: 0.25,
  },
  studio: {
    bg: 0xdfddd8,
    fog: [0xdfddd8, 95, 220],
    sunColor: 0xffffff,
    sunIntensity: 1.55,
    sunPos: [16, 20, 18],
    fillColor: 0xe9ecf0,
    fillIntensity: 0.35,
    hemiSky: 0xf4f2ee,
    hemiGround: 0x767068,
    hemiIntensity: 0.54,
    exposure: 0.88,
    envIntensity: 0.26,
    interiorIntensity: 0.14,
  },
};

function applyWorldPlanarUVs(geometry, scaleX = 1.0, scaleZ = 1.0) {
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  if (!pos) return;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm ? Math.abs(norm.getX(i)) : 0;
    const ny = norm ? Math.abs(norm.getY(i)) : 1;
    const nz = norm ? Math.abs(norm.getZ(i)) : 0;
    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x / scaleX;
      uvs[i * 2 + 1] = z / scaleZ;
    } else if (nx >= nz) {
      uvs[i * 2] = z / scaleZ;
      uvs[i * 2 + 1] = y / scaleX;
    } else {
      uvs[i * 2] = x / scaleX;
      uvs[i * 2 + 1] = y / scaleZ;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function makeDimTextSprite(text, bg = 'rgba(28,31,36,0.88)', fg = '#f6f3ee') {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = '600 28px system-ui, -apple-system, sans-serif';
  const w = ctx.measureText(text).width + 32;
  const h = 44;
  canvas.width = Math.ceil(w);
  canvas.height = h;
  const c2 = canvas.getContext('2d');
  c2.fillStyle = bg;
  c2.beginPath();
  c2.roundRect(0, 0, canvas.width, h, 8);
  c2.fill();
  c2.fillStyle = fg;
  c2.font = '600 26px system-ui, -apple-system, sans-serif';
  c2.textAlign = 'center';
  c2.textBaseline = 'middle';
  c2.fillText(text, canvas.width / 2, h / 2 + 1);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  const worldH = 0.54;
  sprite.scale.set((canvas.width / h) * worldH, worldH, 1);
  sprite.renderOrder = 10;
  return sprite;
}

function buildDimensionGroup() {
  const group = new THREE.Group();
  group.name = 'dimensions';
  const lineMat = new THREE.LineBasicMaterial({ color: 0x26292e, transparent: true, opacity: 0.88 });
  const y = 0.05;

  const addLine = (a, b) => {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
    group.add(new THREE.Line(geo, lineMat));
  };

  // Width: 5.00 m at south front (z = 22.05)
  addLine([-0.075, y, 22.05], [4.925, y, 22.05]);
  addLine([-0.075, y, 21.3], [-0.075, y, 22.35]);
  addLine([4.925, y, 21.3], [4.925, y, 22.35]);
  const sWidth = makeDimTextSprite('5.00 m');
  sWidth.position.set(2.425, 0.38, 22.55);
  group.add(sWidth);

  // Total length: 21.00 m along east side (x = 6.15)
  addLine([6.15, y, 0.0], [6.15, y, 21.0]);
  addLine([5.35, y, 0.0], [6.45, y, 0.0]);
  addLine([5.35, y, 20.5], [6.35, y, 20.5]);
  addLine([5.35, y, 21.0], [6.45, y, 21.0]);
  const sLen = makeDimTextSprite('21.00 m');
  sLen.position.set(7.35, 0.38, 10.5);
  group.add(sLen);

  const sRet = makeDimTextSprite('Retiro 0.50 m');
  sRet.position.set(7.85, 0.36, 20.75);
  sRet.scale.multiplyScalar(0.76);
  group.add(sRet);

  return group;
}

function buildStairwellDetail(mats) {
  const group = new THREE.Group();
  group.name = 'stairwell_detail';

  // Exact polygon from planta-alta-v2.arch hueco_escalera:
  // (0.075,9.825) (3.325,9.825) (3.325,10.925) (1.100,10.925) (1.100,12.675) (0.075,12.675)
  // Rails on edges 0, 2, 3
  const railHeight = 0.96;
  const railSegments = [
    [[0.075, 9.825], [3.325, 9.825]],
    [[3.325, 10.925], [1.100, 10.925]],
    [[1.100, 10.925], [1.100, 12.675]],
  ];
  for (const [p1, p2] of railSegments) {
    const dx = p2[0] - p1[0];
    const dz = p2[1] - p1[1];
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const seg = new THREE.Group();
    seg.position.set((p1[0] + p2[0]) * 0.5, 0, (p1[1] + p2[1]) * 0.5);
    seg.rotation.y = angle;

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.014, railHeight - 0.08, len - 0.06), mats.glassRail);
    glass.position.y = (railHeight - 0.08) * 0.5 + 0.04;
    seg.add(glass);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.036, len), mats.brushedSteel);
    topRail.position.y = railHeight;
    topRail.castShadow = true;
    seg.add(topRail);

    const postCount = Math.max(2, Math.round(len / 1.1) + 1);
    for (let i = 0; i < postCount; i++) {
      const t = i / (postCount - 1) - 0.5;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.036, railHeight, 0.036), mats.metalDark);
      post.position.set(0, railHeight * 0.5, t * (len - 0.04));
      post.castShadow = true;
      seg.add(post);
    }
    group.add(seg);
  }

  // Descending steps inside caja_escalera (x=0.075..1.10, z=10.95..12.65)
  const stepCount = 9;
  const stepMat = new THREE.MeshStandardMaterial({ color: 0xb7b0a4, roughness: 0.78 });
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0x2d3034, roughness: 0.95 });

  // Dark shaft bottom recess
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 1.72), shaftMat);
  bottom.position.set(0.585, -1.65, 11.8);
  group.add(bottom);
  const bottom2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 1.1), shaftMat);
  bottom2.position.set(1.7, -1.65, 10.38);
  group.add(bottom2);

  for (let i = 0; i < stepCount; i++) {
    const sy = -0.14 - i * 0.165;
    const sz = 11.06 + i * 0.175;
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.15, 0.18), stepMat);
    step.position.set(0.585, sy, sz);
    step.receiveShadow = true;
    step.castShadow = true;
    group.add(step);
  }

  // Subtle floor hatch rim
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x3b3e42, roughness: 0.65 });
  for (const [p1, p2] of railSegments) {
    const dx = p2[0] - p1[0];
    const dz = p2[1] - p1[1];
    const len = Math.hypot(dx, dz);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.03, len + 0.02), rimMat);
    rim.position.set((p1[0] + p2[0]) * 0.5, 0.012, (p1[1] + p2[1]) * 0.5);
    rim.rotation.y = Math.atan2(dx, dz);
    group.add(rim);
  }

  return group;
}

function buildTree(x, z, scale, rng) {
  const g = new THREE.Group();
  g.position.set(x, -0.18, z);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.94 });
  const leafPalette = [0x2d481e, 0x3b5926, 0x49682c, 0x263e19];
  const trunkH = 1.65 * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.10 * scale, 0.17 * scale, trunkH, 10), trunkMat);
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const puffs = 11;
  for (let i = 0; i < puffs; i++) {
    const col = leafPalette[Math.floor(rng() * leafPalette.length)];
    const lm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 });
    const r = (0.48 + rng() * 0.34) * scale;
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), lm);
    const angle = (i / puffs) * Math.PI * 2 + rng() * 0.6;
    const dist = i < 2 ? rng() * 0.25 * scale : (0.38 + rng() * 0.52) * scale;
    puff.position.set(
      Math.cos(angle) * dist,
      trunkH + (i < 2 ? 0.62 : 0.18 + rng() * 0.55) * scale,
      Math.sin(angle) * dist
    );
    puff.scale.set(1.0 + rng() * 0.2, 0.78 + rng() * 0.2, 1.0 + rng() * 0.2);
    puff.castShadow = true;
    puff.receiveShadow = true;
    g.add(puff);
  }
  return g;
}

function buildContexts(anisotropy) {
  const studio = new THREE.Group();
  studio.name = 'ctx_studio';
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c9, roughness: 0.92 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 22.8), plinthMat);
  plinth.position.set(2.425, -0.38, 10.5);
  plinth.receiveShadow = true;
  plinth.castShadow = false;
  studio.add(plinth);
  const floorPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ color: 0xe3dfd7, roughness: 0.96 })
  );
  floorPlane.rotation.x = -Math.PI / 2;
  floorPlane.position.set(2.425, -0.56, 10.5);
  floorPlane.receiveShadow = true;
  studio.add(floorPlane);

  // Urban context matching frontal-casa.jpeg (medianera west, 1-story neighbor east, street south)
  const urban = new THREE.Group();
  urban.name = 'ctx_urban';
  const asphaltMaps = createAsphaltMaps(anisotropy);
  const concreteMaps = createConcreteMaps('#c8c2b7', anisotropy);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.MeshStandardMaterial({ color: 0xd6d1c8, roughness: 0.96 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(2.425, -0.24, 10.5);
  ground.receiveShadow = true;
  urban.add(ground);

  // Street at south front (z > 22.6)
  const street = new THREE.Mesh(
    new THREE.PlaneGeometry(76, 8.5),
    new THREE.MeshStandardMaterial({
      map: asphaltMaps.map,
      bumpMap: asphaltMaps.bumpMap,
      bumpScale: 0.025,
      roughness: 0.92,
    })
  );
  street.rotation.x = -Math.PI / 2;
  street.position.set(2.425, -0.22, 26.8);
  street.receiveShadow = true;
  urban.add(street);

  // Concrete sidewalk
  const sidewalk = new THREE.Mesh(
    new THREE.BoxGeometry(76, 0.16, 2.2),
    new THREE.MeshStandardMaterial({ map: concreteMaps.map, bumpMap: concreteMaps.bumpMap, bumpScale: 0.015, roughness: 0.9 })
  );
  sidewalk.position.set(2.425, -0.20, 21.75);
  sidewalk.receiveShadow = true;
  urban.add(sidewalk);

  // Dashed street center line
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xd8d3c4 });
  for (let x = -22; x <= 28; x += 4.2) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.14), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, -0.215, 26.8);
    urban.add(dash);
  }

  // Low subtle ground-floor facade hint directly beneath Planta Alta slab
  const lowerBody = new THREE.Mesh(
    new THREE.BoxGeometry(5.0, 0.55, 20.5),
    new THREE.MeshStandardMaterial({ color: 0x3a3e44, roughness: 0.85 })
  );
  lowerBody.position.set(2.425, -0.475, 10.25);
  lowerBody.receiveShadow = true;
  urban.add(lowerBody);

  // Low neighbor roof on east side (1 story, stays well below window sill height!)
  const eastRoof = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.45, 21.0),
    new THREE.MeshStandardMaterial({ color: 0xb8b2a7, roughness: 0.94 })
  );
  eastRoof.position.set(8.35, -0.425, 10.3);
  eastRoof.receiveShadow = true;
  urban.add(eastRoof);

  // Neighbor block hint on west (party wall side)
  const westHint = new THREE.Mesh(
    new THREE.BoxGeometry(6.0, 0.52, 21.0),
    new THREE.MeshStandardMaterial({ color: 0xc2bcb1, roughness: 0.94 })
  );
  westHint.position.set(-3.2, -0.44, 10.3);
  westHint.receiveShadow = true;
  urban.add(westHint);

  // Garden context inspired by after.jpeg
  const garden = new THREE.Group();
  garden.name = 'ctx_garden';
  const grassMaps = createGrassMaps(anisotropy);
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshStandardMaterial({
      map: grassMaps.map,
      bumpMap: grassMaps.bumpMap,
      bumpScale: 0.05,
      roughness: 0.95,
    })
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(2.425, -0.21, 10.5);
  lawn.receiveShadow = true;
  garden.add(lawn);

  // Gravel perimeter apron matching after.jpeg
  const gravel = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 0.08, 21.8),
    new THREE.MeshStandardMaterial({ map: concreteMaps.map, color: 0x8b877f, roughness: 0.96 })
  );
  gravel.position.set(2.425, -0.20, 10.5);
  gravel.receiveShadow = true;
  garden.add(gravel);

  // Stone stepping walkway at front (south)
  const stoneMat = new THREE.MeshStandardMaterial({ map: concreteMaps.map, color: 0xcbc5b9, roughness: 0.88 });
  for (let i = 0; i < 6; i++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.62), stoneMat);
    slab.position.set(2.425, -0.18, 21.95 + i * 0.95);
    slab.receiveShadow = true;
    slab.castShadow = true;
    garden.add(slab);
  }

  // Low trimmed hedges framing the building footprint
  let s = 4471;
  const rng = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x324c21, roughness: 0.94 });
  for (let z = 1.2; z <= 19.6; z += 1.35) {
    for (const x of [-1.25, 6.2]) {
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38 + rng() * 0.14, 2), hedgeMat);
      bush.position.set(x + (rng() - 0.5) * 0.12, 0.08 + rng() * 0.08, z);
      bush.scale.set(0.95, 0.68, 1.2);
      bush.castShadow = true;
      bush.receiveShadow = true;
      garden.add(bush);
    }
  }

  // Architectural perimeter trees positioned to frame without blocking sightlines
  const treeCoords = [
    [-5.4, 2.2, 1.15], [-6.2, 9.6, 1.28], [-5.2, 18.2, 1.08], [-3.8, 24.4, 1.05],
    [10.2, 1.4, 1.1], [12.0, 12.2, 1.18], [10.4, 24.8, 1.0], [1.4, -4.8, 1.15],
  ];
  for (const [tx, tz, sc] of treeCoords) {
    garden.add(buildTree(tx, tz, sc, rng));
  }

  // Weathered cedar fence backdrop along back/left edge
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x6b5c49, roughness: 0.92 });
  const fenceWest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.4, 30), fenceMat);
  fenceWest.position.set(-8.5, 0.48, 10.5);
  fenceWest.castShadow = true;
  fenceWest.receiveShadow = true;
  garden.add(fenceWest);
  const fenceNorth = new THREE.Mesh(new THREE.BoxGeometry(24, 1.4, 0.14), fenceMat);
  fenceNorth.position.set(3.5, 0.48, -6.5);
  fenceNorth.castShadow = true;
  fenceNorth.receiveShadow = true;
  garden.add(fenceNorth);

  return { studio, urban, garden };
}

function buildInteriorFillLights() {
  const group = new THREE.Group();
  group.name = 'interior_lights';
  const points = [
    [3.1, 2.35, 1.7],   // Dorm Fondo
    [0.75, 2.35, 1.1],  // Baño Fondo
    [2.7, 2.35, 4.9],   // Sala Fondo
    [2.3, 2.35, 8.4],   // Cocina Fondo
    [3.5, 2.35, 10.3],  // Hall
    [2.8, 2.35, 12.2],  // Cocina Frente
    [2.6, 2.35, 15.2],  // Sala Frente
    [0.75, 2.35, 16.1], // Baño Frente
    [2.3, 2.35, 18.9],  // Dorm Frente
  ];
  const lights = points.map(([x, y, z]) => {
    const l = new THREE.PointLight(0xffcf8f, MOODS.golden.interiorIntensity, 6.5, 2);
    l.position.set(x, y, z);
    group.add(l);
    return l;
  });
  return { group, lights };
}

function buildRoomLabels(describeData) {
  const group = new THREE.Group();
  group.name = 'room_labels';
  const centers = {
    bano_norte: [0.72, 1.12],
    dist_norte: [0.72, 2.78],
    dorm_norte: [3.15, 1.72],
    sala_norte: [2.55, 4.75],
    lav_norte: [0.58, 6.45],
    cocina_norte: [2.85, 8.45],
    hall: [3.95, 10.38],
    caja_escalera: [0.60, 11.85],
    lavanderia: [0.58, 13.35],
    cocina_sur: [3.15, 12.25],
    sala_sur: [2.65, 14.95],
    bano_sur: [0.72, 16.12],
    dist_sur: [2.02, 16.58],
    dorm_sur: [2.55, 18.85],
  };
  for (const r of describeData.rooms || []) {
    const pos = centers[r.id];
    if (!pos) continue;
    const area = typeof r.net_area_m2 === 'number' ? `${r.net_area_m2.toFixed(1)} m²` : '';
    const sp = createLabelSprite(r.label || r.id, area);
    sp.position.set(pos[0], 2.15, pos[1]);
    group.add(sp);
  }
  return group;
}

async function init() {
  const canvasWrap = document.getElementById('viewport');
  const statusEl = document.getElementById('load-status');
  const tooltipEl = document.getElementById('room-tooltip');

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(canvasWrap.clientWidth, canvasWrap.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = MOODS.golden.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  canvasWrap.appendChild(renderer.domElement);

  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(MOODS.golden.bg);
  scene.fog = new THREE.Fog(...MOODS.golden.fog);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = MOODS.golden.envIntensity;

  const camera = new THREE.PerspectiveCamera(
    PRESETS.iso.fov,
    canvasWrap.clientWidth / Math.max(1, canvasWrap.clientHeight),
    0.1,
    240
  );
  camera.position.set(...PRESETS.iso.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minDistance = 4.0;
  controls.maxDistance = 65.0;
  controls.target.set(...PRESETS.iso.target);
  controls.update();

  // Lights
  const hemi = new THREE.HemisphereLight(MOODS.golden.hemiSky, MOODS.golden.hemiGround, MOODS.golden.hemiIntensity);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(MOODS.golden.sunColor, MOODS.golden.sunIntensity);
  sun.position.set(...MOODS.golden.sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 70;
  sun.shadow.camera.left = -16;
  sun.shadow.camera.right = 16;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -18;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.025;
  sun.target.position.copy(PLAN_CENTER);
  scene.add(sun, sun.target);

  const fill = new THREE.DirectionalLight(MOODS.golden.fillColor, MOODS.golden.fillIntensity);
  fill.position.set(-16, 12, -8);
  scene.add(fill);

  const { group: interiorLightGroup, lights: interiorLights } = buildInteriorFillLights();
  scene.add(interiorLightGroup);

  // Procedural PBR texture sets
  const woodFloor = createWoodFloorMaps(anisotropy);
  const kitchenTile = createTileFloorMaps({
    grid: 2,
    baseRGB: [196, 190, 179],
    groutRGB: [142, 136, 126],
    variation: 11,
    roughBase: 98,
    seed: 7101,
    anisotropy,
  });
  const bathTile = createTileFloorMaps({
    grid: 4,
    baseRGB: [176, 178, 173],
    groutRGB: [128, 128, 124],
    variation: 13,
    roughBase: 114,
    seed: 7209,
    anisotropy,
  });
  const plaster = createPlasterMaps(anisotropy);
  const concrete = createConcreteMaps('#9b958b', anisotropy);
  const balconyStone = createTileFloorMaps({
    grid: 2,
    baseRGB: [164, 155, 141],
    groutRGB: [118, 110, 100],
    variation: 14,
    roughBase: 195,
    seed: 7305,
    anisotropy,
  });
  const oakMaps = createCabinetWoodMaps([180, 148, 112], anisotropy);
  const darkWoodMaps = createCabinetWoodMaps([78, 60, 44], anisotropy);
  const doorWoodMaps = createCabinetWoodMaps([166, 126, 86], anisotropy);
  const fabricBeige = createFabricMaps('#cdc4b6', 6601, anisotropy);
  const fabricCushion = createFabricMaps('#dad2c6', 6602, anisotropy);
  const fabricLinen = createFabricMaps('#f2efe9', 6603, anisotropy);
  const fabricBlanket = createFabricMaps('#c9bfb0', 6604, anisotropy);
  const fabricAccent = createFabricMaps('#979488', 6605, anisotropy);
  const fabricRug = createFabricMaps('#cfc7ba', 6606, anisotropy);
  const steelMaps = createBrushedMetalMaps(anisotropy);
  const shadowTex = createContactShadowTexture();

  const clippedMaterials = [];
  const registerClipped = (mat) => {
    mat.clippingPlanes = [CUT_PLANE];
    mat.clipShadows = true;
    clippedMaterials.push(mat);
    return mat;
  };

  const mats = {
    wall: registerClipped(new THREE.MeshStandardMaterial({
      map: plaster.map,
      bumpMap: plaster.bumpMap,
      bumpScale: 0.012,
      roughness: 0.92,
      metalness: 0.0,
      vertexColors: true,
      side: THREE.DoubleSide,
    })),
    slab: new THREE.MeshStandardMaterial({
      map: concrete.map,
      bumpMap: concrete.bumpMap,
      bumpScale: 0.015,
      roughness: 0.92,
      metalness: 0.0,
    }),
    balcony: new THREE.MeshStandardMaterial({
      map: balconyStone.map,
      roughnessMap: balconyStone.roughnessMap,
      bumpMap: balconyStone.bumpMap,
      bumpScale: 0.012,
      roughness: 0.88,
    }),
    floorTimber: new THREE.MeshStandardMaterial({
      map: woodFloor.map,
      roughnessMap: woodFloor.roughnessMap,
      bumpMap: woodFloor.bumpMap,
      bumpScale: 0.009,
      roughness: 0.68,
      metalness: 0.02,
    }),
    floorKitchen: new THREE.MeshStandardMaterial({
      map: kitchenTile.map,
      roughnessMap: kitchenTile.roughnessMap,
      bumpMap: kitchenTile.bumpMap,
      bumpScale: 0.008,
      roughness: 0.56,
      metalness: 0.02,
    }),
    floorBath: new THREE.MeshStandardMaterial({
      map: bathTile.map,
      roughnessMap: bathTile.roughnessMap,
      bumpMap: bathTile.bumpMap,
      bumpScale: 0.01,
      roughness: 0.65,
      metalness: 0.0,
    }),
    door: registerClipped(new THREE.MeshStandardMaterial({
      map: doorWoodMaps.map,
      bumpMap: doorWoodMaps.bumpMap,
      bumpScale: 0.008,
      roughness: 0.58,
    })),
    frameDark: registerClipped(new THREE.MeshStandardMaterial({
      color: 0x26292e,
      roughness: 0.44,
      metalness: 0.55,
    })),
    glassWindow: registerClipped(new THREE.MeshPhysicalMaterial({
      color: 0xc2dce6,
      transparent: true,
      opacity: 0.34,
      roughness: 0.04,
      metalness: 0.05,
      reflectivity: 0.9,
      ior: 1.5,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      depthWrite: false,
    })),
    glassShower: new THREE.MeshPhysicalMaterial({
      color: 0xcce3ea,
      transparent: true,
      opacity: 0.32,
      roughness: 0.05,
      metalness: 0.05,
      ior: 1.5,
      clearcoat: 1.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    glassRail: new THREE.MeshPhysicalMaterial({
      color: 0xc6dde6,
      transparent: true,
      opacity: 0.28,
      roughness: 0.05,
      ior: 1.5,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    oak: new THREE.MeshStandardMaterial({
      map: oakMaps.map,
      bumpMap: oakMaps.bumpMap,
      bumpScale: 0.008,
      roughness: 0.6,
    }),
    woodDark: new THREE.MeshStandardMaterial({
      map: darkWoodMaps.map,
      bumpMap: darkWoodMaps.bumpMap,
      bumpScale: 0.006,
      roughness: 0.56,
    }),
    cabinetWhite: new THREE.MeshStandardMaterial({ color: 0xe6e2da, roughness: 0.44 }),
    cabinetFront: new THREE.MeshStandardMaterial({ color: 0xddd7cd, roughness: 0.42 }),
    cabinetTrim: new THREE.MeshStandardMaterial({ color: 0xc2bab0, roughness: 0.56 }),
    stoneLight: new THREE.MeshStandardMaterial({
      map: kitchenTile.map,
      color: 0xd4cfc5,
      roughness: 0.34,
      metalness: 0.02,
    }),
    ceramic: new THREE.MeshPhysicalMaterial({
      color: 0xe6e3dd,
      roughness: 0.16,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
    }),
    brushedSteel: new THREE.MeshStandardMaterial({
      map: steelMaps.map,
      bumpMap: steelMaps.bumpMap,
      bumpScale: 0.004,
      metalness: 0.82,
      roughness: 0.30,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xe8ecef,
      metalness: 0.96,
      roughness: 0.14,
    }),
    metalDark: new THREE.MeshStandardMaterial({
      color: 0x22252a,
      metalness: 0.48,
      roughness: 0.42,
    }),
    tvScreen: new THREE.MeshPhysicalMaterial({
      color: 0x0f1216,
      roughness: 0.10,
      metalness: 0.18,
      clearcoat: 0.9,
      clearcoatRoughness: 0.05,
    }),
    sofaFabric: new THREE.MeshPhysicalMaterial({
      map: fabricBeige.map,
      bumpMap: fabricBeige.bumpMap,
      bumpScale: 0.012,
      roughness: 0.94,
      sheen: 0.42,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xf2ece2),
    }),
    sofaCushion: new THREE.MeshPhysicalMaterial({
      map: fabricCushion.map,
      bumpMap: fabricCushion.bumpMap,
      bumpScale: 0.01,
      roughness: 0.92,
      sheen: 0.45,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color(0xfaf5ee),
    }),
    linenWhite: new THREE.MeshPhysicalMaterial({
      map: fabricLinen.map,
      bumpMap: fabricLinen.bumpMap,
      bumpScale: 0.009,
      roughness: 0.9,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xffffff),
    }),
    linenWarm: new THREE.MeshPhysicalMaterial({
      color: 0xcbc2b4,
      bumpMap: fabricBeige.bumpMap,
      bumpScale: 0.012,
      roughness: 0.93,
      sheen: 0.3,
    }),
    bedBlanket: new THREE.MeshPhysicalMaterial({
      map: fabricBlanket.map,
      bumpMap: fabricBlanket.bumpMap,
      bumpScale: 0.012,
      roughness: 0.94,
      sheen: 0.45,
      sheenColor: new THREE.Color(0xe6dccb),
    }),
    pillowAccent: new THREE.MeshPhysicalMaterial({
      map: fabricAccent.map,
      bumpMap: fabricAccent.bumpMap,
      bumpScale: 0.012,
      roughness: 0.92,
      sheen: 0.4,
      sheenColor: new THREE.Color(0xc5ceb8),
    }),
    throwWarm: new THREE.MeshPhysicalMaterial({
      color: 0x9c8671,
      bumpMap: fabricCushion.bumpMap,
      bumpScale: 0.01,
      roughness: 0.92,
      sheen: 0.38,
    }),
    rug: new THREE.MeshStandardMaterial({
      map: fabricRug.map,
      bumpMap: fabricRug.bumpMap,
      bumpScale: 0.018,
      roughness: 0.98,
    }),
  };

  // Context groups
  const contexts = buildContexts(anisotropy);
  scene.add(contexts.urban, contexts.studio, contexts.garden);
  contexts.studio.visible = false;
  contexts.garden.visible = false;

  const dimGroup = buildDimensionGroup();
  scene.add(dimGroup);

  const stairwellDetail = buildStairwellDetail(mats);
  scene.add(stairwellDetail);

  // Load describe.json & GLB in parallel
  let describeData = { rooms: [] };
  const roomMap = new Map();
  const [descRes, gltf] = await Promise.all([
    fetch('./planta-alta-v2.describe.json').then((r) => (r.ok ? r.json() : { rooms: [] })).catch(() => ({ rooms: [] })),
    new Promise((resolve, reject) => {
      new GLTFLoader().load('./planta-alta-v2.glb', resolve, undefined, reject);
    }),
  ]);
  describeData = descRes;
  for (const r of describeData.rooms || []) roomMap.set(r.id, r);

  const model = gltf.scene;
  scene.add(model);

  const roomLabelGroup = buildRoomLabels(describeData);
  roomLabelGroup.visible = false;
  scene.add(roomLabelGroup);

  const detailedFurnitureGroup = new THREE.Group();
  detailedFurnitureGroup.name = 'detailed_furniture';
  scene.add(detailedFurnitureGroup);

  const originalFurnitureMeshes = [];
  const floorMeshes = [];
  let roofMesh = null;

  model.updateMatrixWorld(true);
  const bboxTmp = new THREE.Box3();
  const sizeTmp = new THREE.Vector3();
  const centerTmp = new THREE.Vector3();

  model.traverse((obj) => {
    if (!obj.isMesh) return;
    const ex = obj.userData?.archlang || {};
    const kind = ex.kind || '';
    const matName = obj.material?.name || '';

    obj.castShadow = true;
    obj.receiveShadow = true;

    if (kind === 'roof') {
      roofMesh = obj;
      obj.visible = false;
      obj.material = mats.slab.clone();
      obj.material.color.set(0xc9c2b6);
      return;
    }

    if (kind === 'furniture') {
      originalFurnitureMeshes.push(obj);
      bboxTmp.setFromObject(obj);
      bboxTmp.getSize(sizeTmp);
      bboxTmp.getCenter(centerTmp);
      const yawDeg = Number(ex.yaw_deg || 0);
      const rad = (yawDeg * Math.PI) / 180;
      const swapped = Math.abs(Math.sin(rad)) > 0.5;
      const localW = swapped ? sizeTmp.z : sizeTmp.x;
      const localD = swapped ? sizeTmp.x : sizeTmp.z;
      const built = buildDetailedFurniture(
        ex.category,
        localW,
        sizeTmp.y,
        localD,
        mats,
        shadowTex,
        obj.name
      );
      if (built) {
        built.position.set(centerTmp.x, bboxTmp.min.y, centerTmp.z);
        built.rotation.y = rad;
        detailedFurnitureGroup.add(built);
        obj.visible = false;
      }
      return;
    }

    if (kind === 'floor') {
      // Uniform continuous rectified wood-look porcelain tile across all rooms
      applyWorldPlanarUVs(obj.geometry, 1.55, 1.85);
      obj.material = mats.floorTimber;
      obj.castShadow = false;
      obj.receiveShadow = true;
      obj.userData.roomId = ex.id;
      floorMeshes.push(obj);
      return;
    }

    if (kind === 'wall') {
      if (obj.geometry.index) {
        obj.geometry = obj.geometry.toNonIndexed();
      }
      obj.geometry.computeVertexNormals();
      applyWorldPlanarUVs(obj.geometry, 2.8, 2.8);
      const norm = obj.geometry.attributes.normal;
      if (norm) {
        const colors = new Float32Array(norm.count * 3);
        for (let i = 0; i < norm.count; i++) {
          const isTop = norm.getY(i) > 0.7;
          colors[i * 3] = isTop ? 0.80 : 1.0;
          colors[i * 3 + 1] = isTop ? 0.78 : 1.0;
          colors[i * 3 + 2] = isTop ? 0.74 : 0.99;
        }
        obj.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      }
      obj.material = mats.wall;
      return;
    }

    if (kind === 'slab') {
      if (obj.geometry.index) obj.geometry = obj.geometry.toNonIndexed();
      obj.geometry.computeVertexNormals();
      applyWorldPlanarUVs(obj.geometry, 2.4, 2.4);
      obj.material = mats.slab;
      obj.castShadow = true;
      obj.receiveShadow = true;
      return;
    }

    if (kind === 'outdoor') {
      if (obj.geometry.index) obj.geometry = obj.geometry.toNonIndexed();
      obj.geometry.computeVertexNormals();
      applyWorldPlanarUVs(obj.geometry, 1.2, 1.2);
      obj.material = mats.balcony;
      obj.castShadow = true;
      obj.receiveShadow = true;
      return;
    }

    if (kind === 'door') {
      if (matName.includes('glass')) {
        obj.material = mats.glassWindow;
        obj.castShadow = false;
      } else if (matName.includes('frame') || matName.includes('reveal')) {
        obj.material = mats.frameDark;
      } else {
        if (obj.geometry.index) obj.geometry = obj.geometry.toNonIndexed();
        obj.geometry.computeVertexNormals();
        applyWorldPlanarUVs(obj.geometry, 1.0, 2.1);
        obj.material = mats.door;
      }
      return;
    }

    if (kind === 'window') {
      if (matName.includes('glass')) {
        obj.material = mats.glassWindow;
        obj.castShadow = false;
      } else if (matName.includes('sill')) {
        obj.material = mats.stoneLight;
      } else if (matName.includes('board')) {
        obj.material = mats.oak;
      } else {
        obj.material = mats.frameDark;
      }
      return;
    }

    if (kind === 'opening') {
      obj.material = mats.door;
    }
  });

  // Ensure scene is cleanly positioned for camera transition
  let cameraAnim = null;
  function flyTo(presetKey, instant = false) {
    const p = PRESETS[presetKey];
    if (!p) return;
    if (instant) {
      cameraAnim = null;
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
      camera.position.set(...p.pos);
      controls.target.set(...p.target);
      controls.update();
      return;
    }
    cameraAnim = {
      startPos: camera.position.clone(),
      endPos: new THREE.Vector3(...p.pos),
      startTarget: controls.target.clone(),
      endTarget: new THREE.Vector3(...p.target),
      startFov: camera.fov,
      endFov: p.fov,
      t: 0,
      dur: 0.55,
    };
  }

  function applyMood(key) {
    const m = MOODS[key];
    if (!m) return;
    scene.background.setHex(m.bg);
    scene.fog.color.setHex(m.fog[0]);
    scene.fog.near = m.fog[1];
    scene.fog.far = m.fog[2];
    sun.color.setHex(m.sunColor);
    sun.intensity = m.sunIntensity;
    sun.position.set(...m.sunPos);
    fill.color.setHex(m.fillColor);
    fill.intensity = m.fillIntensity;
    hemi.color.setHex(m.hemiSky);
    hemi.groundColor.setHex(m.hemiGround);
    hemi.intensity = m.hemiIntensity;
    renderer.toneMappingExposure = m.exposure;
    scene.environmentIntensity = m.envIntensity;
    for (const l of interiorLights) l.intensity = m.interiorIntensity;
  }

  function applyContext(key) {
    contexts.urban.visible = key === 'urban';
    contexts.studio.visible = key === 'studio';
    contexts.garden.visible = key === 'garden';
  }

  function setWallCut(h) {
    const val = Math.min(2.85, Math.max(1.0, Number(h)));
    CUT_PLANE.constant = val >= 2.79 ? 5.0 : val;
    const label = document.getElementById('cut-val');
    if (label) label.textContent = val >= 2.79 ? '2.80 m' : `${val.toFixed(2)} m`;
  }

  function setDetailedFurniture(enabled) {
    detailedFurnitureGroup.visible = enabled;
    for (const m of originalFurnitureMeshes) {
      m.visible = !enabled;
    }
  }

  function renderOnce() {
    renderer.render(scene, camera);
  }

  // Hover room tooltip via raycaster
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  renderer.domElement.addEventListener('pointermove', (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(floorMeshes, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.roomId;
      const room = roomMap.get(id);
      if (room) {
        tooltipEl.hidden = false;
        const area = typeof room.net_area_m2 === 'number' ? `${room.net_area_m2.toFixed(2)} m²` : '';
        tooltipEl.textContent = area ? `${room.label} (${area})` : room.label;
        tooltipEl.style.left = `${e.clientX + 14}px`;
        tooltipEl.style.top = `${e.clientY + 14}px`;
        return;
      }
    }
    tooltipEl.hidden = true;
  });
  renderer.domElement.addEventListener('pointerleave', () => {
    tooltipEl.hidden = true;
  });

  // Wire UI controls
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      flyTo(btn.dataset.preset);
    });
  });

  document.querySelectorAll('[data-mood]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-mood]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      applyMood(btn.dataset.mood);
    });
  });

  document.querySelectorAll('[data-ctx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-ctx]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      applyContext(btn.dataset.ctx);
    });
  });

  document.getElementById('cut-slider')?.addEventListener('input', (e) => {
    setWallCut(parseFloat(e.target.value));
  });

  document.getElementById('toggle-roof')?.addEventListener('change', (e) => {
    if (roofMesh) roofMesh.visible = e.target.checked;
  });

  document.getElementById('toggle-dims')?.addEventListener('change', (e) => {
    dimGroup.visible = e.target.checked;
  });

  document.getElementById('toggle-labels')?.addEventListener('change', (e) => {
    roomLabelGroup.visible = e.target.checked;
  });

  document.getElementById('toggle-detail')?.addEventListener('change', (e) => {
    setDetailedFurniture(e.target.checked);
  });

  const panel = document.getElementById('controls-panel');
  const toggleBtn = document.getElementById('btn-toggle-panel');
  toggleBtn?.addEventListener('click', () => {
    const collapsed = panel.classList.toggle('collapsed');
    toggleBtn.textContent = collapsed ? 'Ajustes' : 'Ocultar';
    toggleBtn.setAttribute('aria-expanded', String(!collapsed));
  });

  document.getElementById('btn-snapshot')?.addEventListener('click', () => {
    renderOnce();
    const url = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'planta-alta-v2-3d.png';
    a.click();
  });

  window.addEventListener('resize', () => {
    const w = canvasWrap.clientWidth;
    const h = Math.max(1, canvasWrap.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  // Expose automation/debug hook
  window.__setViewerState = (opts = {}) => {
    if (opts.mood) {
      applyMood(opts.mood);
      document.querySelectorAll('[data-mood]').forEach((b) => b.classList.toggle('active', b.dataset.mood === opts.mood));
    }
    if (opts.context) {
      applyContext(opts.context);
      document.querySelectorAll('[data-ctx]').forEach((b) => b.classList.toggle('active', b.dataset.ctx === opts.context));
    }
    if (opts.preset) {
      flyTo(opts.preset, true);
      document.querySelectorAll('[data-preset]').forEach((b) => b.classList.toggle('active', b.dataset.preset === opts.preset));
    }
    if (opts.pos && opts.target) {
      cameraAnim = null;
      camera.position.set(...opts.pos);
      controls.target.set(...opts.target);
      if (opts.fov) {
        camera.fov = opts.fov;
        camera.updateProjectionMatrix();
      }
      controls.update();
    }
    if (typeof opts.cut === 'number') {
      setWallCut(opts.cut);
      const sl = document.getElementById('cut-slider');
      if (sl) sl.value = String(opts.cut);
    }
    if (typeof opts.dims === 'boolean') {
      dimGroup.visible = opts.dims;
      const el = document.getElementById('toggle-dims');
      if (el) el.checked = opts.dims;
    }
    if (typeof opts.labels === 'boolean') {
      roomLabelGroup.visible = opts.labels;
      const el = document.getElementById('toggle-labels');
      if (el) el.checked = opts.labels;
    }
    if (typeof opts.roof === 'boolean' && roofMesh) {
      roofMesh.visible = opts.roof;
      const el = document.getElementById('toggle-roof');
      if (el) el.checked = opts.roof;
    }
    if (typeof opts.detail === 'boolean') {
      setDetailedFurniture(opts.detail);
      const el = document.getElementById('toggle-detail');
      if (el) el.checked = opts.detail;
    }
    renderOnce();
  };

  if (statusEl) statusEl.remove();

  // Animation loop
  let last = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (cameraAnim) {
      cameraAnim.t += dt;
      const u = Math.min(1, cameraAnim.t / cameraAnim.dur);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      camera.position.lerpVectors(cameraAnim.startPos, cameraAnim.endPos, e);
      controls.target.lerpVectors(cameraAnim.startTarget, cameraAnim.endTarget, e);
      camera.fov = THREE.MathUtils.lerp(cameraAnim.startFov, cameraAnim.endFov, e);
      camera.updateProjectionMatrix();
      if (u >= 1) cameraAnim = null;
    }
    controls.update();
    renderer.render(scene, camera);
  }
  renderOnce();
  window.__viewerReady = true;
  requestAnimationFrame(animate);
}

init().catch((err) => {
  console.error(err);
  const s = document.getElementById('load-status');
  if (s) s.textContent = `No se pudo cargar el modelo 3D: ${err.message || err}`;
});

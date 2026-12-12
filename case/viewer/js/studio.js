import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { STLExporter } from 'three/addons/STLExporter.js';

import { buildBaseHardware } from './base-pcb.js';
import { setExplodeFactor } from './geom-utils.js';
import { buildDesign1 } from './designs/design-1-brutalist.js';
import { buildDesign2 } from './designs/design-2-frosted.js';

const DESIGNS = [
  {
    id: '0',
    label: '0. Base Hardware',
    desc: 'Raw 1.6 mm matte-black FR4 PCB + 21x 5-pin MX switches + top-side DO-35 diodes + socketed nRF52840 + 401230 LiPo + EC11 + top-edge PWR/RST.',
    build: (geom) => ({
      group: buildBaseHardware(geom).group,
      caseMeshes: [],
    }),
  },
  { id: '1', label: '1. Brutalist (Charcoal)', desc: 'Work Louder × Corne: diode-cleared matte-charcoal switch plate, exposed ProMicro, pocketed smoke-PETG bottom, flat skirtless tiles + dark purple T3.', build: buildDesign1 },
  { id: '2', label: '2. Frosted Brutalist (PETG)', desc: 'Flush 3-layer sandwich: cool frosted translucent PETG shell (15.0 mm bezel, stepped USB-C & PWR/RST windows) + matte-black 1.6 mm PCB + matte warm-stone keycaps + dark purple T3.', build: buildDesign2 },
  { id: 'compare', label: 'Compare Both (1 vs 2)', desc: 'Side-by-side live WebGL comparison of Design 1 (Charcoal) and Design 2 (Frosted PETG) at true 1:1 scale.', build: null },
];

const CAM_PRESETS = {
  hero: { pos: [0, 145, 135], target: [0, 8, 0] },
  top: { pos: [0, 200, 1], target: [0, 8, 0] },
  front: { pos: [0, 32, 160], target: [0, 10, 0] },
  mcu: { pos: [65, 68, 42], target: [42, 12, -14] },
  back: { pos: [34, 24, -125], target: [34, 9, -40] },
  bottom: { pos: [0, -140, 110], target: [0, 2, 0] },
};

const LIGHT_PRESETS = {
  studio: { bg: 0xeef2f6, key: 0xffffff, keyInt: 1.65, fill: 0xdbeafe, fillInt: 0.75, amb: 0.48 },
  desk: { bg: 0xe7dfd3, key: 0xfff3e0, keyInt: 1.75, fill: 0xfef3c7, fillInt: 0.7, amb: 0.52 },
  dark: { bg: 0x0b1120, key: 0xf8fafc, keyInt: 2.1, fill: 0x38bdf8, fillInt: 0.7, amb: 0.35 },
  clay: { bg: 0xe2e8f0, key: 0xffffff, keyInt: 1.6, fill: 0xe2e8f0, fillInt: 0.8, amb: 0.6 },
  editorial: {
    bg: 0xeee8df,
    grad: ['#f6f2eb', '#eae3d7', '#d5ccbe'],
    key: 0xfff8ee,
    keyInt: 2.05,
    fill: 0xe8f0fe,
    fillInt: 0.85,
    rim: 0xffffff,
    rimInt: 1.35,
    amb: 0.42,
    envInt: 0.65,
    shadowOp: 0.22,
    hemiSky: 0xfffaf2,
    hemiGnd: 0xcbc2b4,
    hemiInt: 0.55,
    exposure: 1.06,
  },
  obsidian: {
    bg: 0x0d111a,
    grad: ['#1f2738', '#121825', '#070a10'],
    key: 0xf8fafc,
    keyInt: 2.35,
    fill: 0x93c5fd,
    fillInt: 0.72,
    rim: 0xe0f2fe,
    rimInt: 1.75,
    amb: 0.28,
    envInt: 0.58,
    shadowOp: 0.46,
    hemiSky: 0xdbeafe,
    hemiGnd: 0x090d16,
    hemiInt: 0.38,
    exposure: 1.08,
  },
  nothing_dark: {
    bg: 0x090b0f,
    grad: ['#1c2029', '#0e1016', '#050608'],
    dotColor: 'rgba(255,255,255,0.16)',
    key: 0xffffff,
    keyInt: 2.75,
    keyPos: [210, 145, 95],
    fill: 0x94a3b8,
    fillInt: 0.48,
    rim: 0xffffff,
    rimInt: 2.25,
    rimPos: [-90, 80, -190],
    amb: 0.22,
    envInt: 0.72,
    shadowOp: 0.56,
    hemiSky: 0xe2e8f0,
    hemiGnd: 0x07090d,
    hemiInt: 0.34,
    exposure: 1.12,
  },
  nothing_concrete: {
    bg: 0xe4e7eb,
    grad: ['#f2f4f6', '#dfe3e8', '#c6cdd5'],
    dotColor: 'rgba(15,23,42,0.13)',
    key: 0xffffff,
    keyInt: 2.25,
    keyPos: [200, 160, 110],
    fill: 0xdbeafe,
    fillInt: 0.65,
    rim: 0xffffff,
    rimInt: 1.5,
    rimPos: [-80, 90, -180],
    amb: 0.38,
    envInt: 0.65,
    shadowOp: 0.24,
    hemiSky: 0xffffff,
    hemiGnd: 0xbfc6cf,
    hemiInt: 0.45,
    exposure: 1.06,
  },
};

const dotGridCache = new Map();
function makeDotGridTexture(dotColorRgba) {
  if (dotGridCache.has(dotColorRgba)) return dotGridCache.get(dotColorRgba);
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = dotColorRgba;
  const step = 32;
  for (let y = step / 2; y < 1024; y += step) {
    for (let x = step / 2; x < 1024; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(512, 512, 320, 512, 512, 500);
  mask.addColorStop(0.0, 'rgba(0,0,0,1)');
  mask.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 1024, 1024);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  dotGridCache.set(dotColorRgba, tex);
  return tex;
}

const cycloramaCache = new Map();
function makeCycloramaTexture(innerHex, midHex, outerHex) {
  const key = `${innerHex}|${midHex}|${outerHex}`;
  if (cycloramaCache.has(key)) return cycloramaCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(512, 430, 40, 512, 512, 680);
  grad.addColorStop(0.0, innerHex);
  grad.addColorStop(0.55, midHex);
  grad.addColorStop(1.0, outerHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cycloramaCache.set(key, tex);
  return tex;
}

function parseVec3Param(val) {
  if (!val) return null;
  const parts = val.split(',').map(Number);
  return parts.length === 3 && parts.every(Number.isFinite) ? parts : null;
}

const params = new URLSearchParams(window.location.search);
const fovParam = parseFloat(params.get('fov'));
const state = {
  design: params.get('design') || '2',
  view: params.get('view') || 'hero',
  pair: params.get('pair') === '1',
  flip: params.get('flip') === '1',
  explode: Math.max(0, Math.min(1, parseFloat(params.get('explode') || '0'))),
  light: params.get('light') || 'studio',
  hud: params.get('hud') !== '0',
  camOverride: parseVec3Param(params.get('cam')),
  targetOverride: parseVec3Param(params.get('target')),
  fovOverride: Number.isFinite(fovParam) && fovParam >= 12 && fovParam <= 80 ? fovParam : null,
};

const wrap = document.getElementById('canvas-wrap');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.5, 2000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;

// Studio Lights
const ambLight = new THREE.AmbientLight(0xffffff, 0.7);
const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0xcbc2b4, 0.4);
const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(135, 210, 145);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(4096, 4096);
keyLight.shadow.radius = 4;
keyLight.shadow.camera.near = 20;
keyLight.shadow.camera.far = 650;
keyLight.shadow.camera.left = -260;
keyLight.shadow.camera.right = 260;
keyLight.shadow.camera.top = 200;
keyLight.shadow.camera.bottom = -200;
keyLight.shadow.bias = -0.0003;
keyLight.shadow.normalBias = 0.04;

const fillLight = new THREE.DirectionalLight(0xdbeafe, 1.0);
fillLight.position.set(-140, 90, -100);
const rimLight = new THREE.DirectionalLight(0xffffff, 0.85);
rimLight.position.set(0, 80, -170);

scene.add(ambLight, hemiLight, keyLight, fillLight, rimLight);

// Desk shadow receiver at Y = 0
const desk = new THREE.Mesh(
  new THREE.PlaneGeometry(1400, 1400),
  new THREE.ShadowMaterial({ opacity: 0.18 })
);
desk.rotation.x = -Math.PI / 2;
desk.position.y = -0.02;
desk.receiveShadow = true;
scene.add(desk);

// Procedural micro-dot matrix tabletop (visible in Nothing studio presets)
const dotFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(540, 540),
  new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })
);
dotFloor.rotation.x = -Math.PI / 2;
dotFloor.position.y = -0.04;
dotFloor.visible = false;
scene.add(dotFloor);

let geometryData = null;
let stageGroup = new THREE.Group();
scene.add(stageGroup);
let activeCaseMeshes = [];
const clayMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75, metalness: 0.05 });

function applyClayIfNeeded(group) {
  if (state.light !== 'clay') return;
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.material = clayMat;
    }
  });
}

function buildHalfPair(builder) {
  const pairGroup = new THREE.Group();
  const leftRes = builder(geometryData);
  const rightRes = builder(geometryData);

  // Mirror right half cleanly in X with DoubleSide materials
  rightRes.group.scale.x = -1;
  rightRes.group.traverse((obj) => {
    if (obj.isMesh && obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => { const c = m.clone(); c.side = THREE.DoubleSide; return c; });
      } else {
        obj.material = obj.material.clone();
        obj.material.side = THREE.DoubleSide;
      }
    }
  });

  const sep = 86;
  const splay = (8 * Math.PI) / 180;
  leftRes.group.position.set(-sep, 0, 0);
  leftRes.group.rotation.y = splay;
  rightRes.group.position.set(sep, 0, 0);
  rightRes.group.rotation.y = -splay;

  pairGroup.add(leftRes.group, rightRes.group);
  return { group: pairGroup, caseMeshes: leftRes.caseMeshes || [] };
}

function rebuildStage() {
  scene.remove(stageGroup);
  stageGroup = new THREE.Group();
  activeCaseMeshes = [];

  if (state.design === 'compare') {
    const d1 = buildDesign1(geometryData);
    const d2 = buildDesign2(geometryData);
    d1.group.position.set(-84, 0, 0);
    d2.group.position.set(84, 0, 0);
    applyClayIfNeeded(d1.group);
    applyClayIfNeeded(d2.group);
    setExplodeFactor(d1.group, state.explode);
    setExplodeFactor(d2.group, state.explode);
    stageGroup.add(d1.group, d2.group);
  } else {
    const d = DESIGNS.find((x) => x.id === state.design) || DESIGNS[1];
    if (state.pair) {
      const res = buildHalfPair(d.build);
      applyClayIfNeeded(res.group);
      setExplodeFactor(res.group, state.explode);
      stageGroup.add(res.group);
      activeCaseMeshes = res.caseMeshes;
    } else {
      const res = d.build(geometryData);
      applyClayIfNeeded(res.group);
      setExplodeFactor(res.group, state.explode);
      stageGroup.add(res.group);
      activeCaseMeshes = res.caseMeshes || [];
    }
  }

  if (state.flip) {
    stageGroup.rotation.z = Math.PI;
    stageGroup.position.y = 20.6;
  }

  scene.add(stageGroup);
  updateCamera();
  updateUI();
}

function updateCamera() {
  if (state.fovOverride) {
    camera.fov = state.fovOverride;
    camera.updateProjectionMatrix();
  }
  if (state.camOverride) {
    camera.position.set(...state.camOverride);
    controls.target.set(...(state.targetOverride || [0, 8, 0]));
    controls.update();
    return;
  }
  if (state.design === 'compare') {
    camera.position.set(0, 215, 195);
    controls.target.set(0, 8, 0);
    controls.update();
    return;
  }
  const p = CAM_PRESETS[state.view] || CAM_PRESETS.hero;
  const scale = state.pair ? 1.72 : 1.0;
  camera.position.set(p.pos[0] * scale, p.pos[1] * scale, p.pos[2] * scale);
  controls.target.set(...p.target);
  controls.update();
}

function applyLighting() {
  const lp = LIGHT_PRESETS[state.light] || LIGHT_PRESETS.studio;
  scene.background = lp.grad ? makeCycloramaTexture(...lp.grad) : new THREE.Color(lp.bg);
  keyLight.color.setHex(lp.key);
  keyLight.intensity = lp.keyInt;
  keyLight.position.set(...(lp.keyPos || [135, 210, 145]));
  fillLight.color.setHex(lp.fill);
  fillLight.intensity = lp.fillInt;
  rimLight.color.setHex(lp.rim ?? 0xffffff);
  rimLight.intensity = lp.rimInt ?? 0.85;
  rimLight.position.set(...(lp.rimPos || [0, 80, -170]));
  ambLight.intensity = lp.amb;
  hemiLight.color.setHex(lp.hemiSky ?? 0xfffaf2);
  hemiLight.groundColor.setHex(lp.hemiGnd ?? 0xcbc2b4);
  hemiLight.intensity = lp.hemiInt ?? 0.35;
  scene.environmentIntensity = lp.envInt ?? 0.45;
  desk.material.opacity = lp.shadowOp ?? 0.18;
  renderer.toneMappingExposure = lp.exposure ?? 1.05;
  if (lp.dotColor) {
    dotFloor.material.map = makeDotGridTexture(lp.dotColor);
    dotFloor.material.needsUpdate = true;
    dotFloor.visible = true;
  } else {
    dotFloor.visible = false;
  }
  rebuildStage();
}

function updateUI() {
  document.querySelectorAll('[data-design]').forEach((b) => {
    b.classList.toggle('active', b.dataset.design === state.design);
  });
  document.querySelectorAll('[data-cam]').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === state.view);
  });
  document.querySelectorAll('[data-light]').forEach((b) => {
    b.classList.toggle('active', b.dataset.light === state.light);
  });
  document.getElementById('btn-single').classList.toggle('active', !state.pair);
  document.getElementById('btn-pair').classList.toggle('active', state.pair);
  document.getElementById('explode-slider').value = String(state.explode);
  document.getElementById('explode-val').textContent = `${Math.round(state.explode * 100)}%`;

  const d = DESIGNS.find((x) => x.id === state.design);
  document.getElementById('design-desc').textContent = d ? d.desc : '';
  document.getElementById('hud').classList.toggle('hidden', !state.hud);
  document.getElementById('hint').classList.toggle('hidden', !state.hud);
}

function setupUI() {
  const dWrap = document.getElementById('design-btns');
  for (const d of DESIGNS) {
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.dataset.design = d.id;
    btn.textContent = d.label;
    btn.onclick = () => { state.design = d.id; rebuildStage(); };
    dWrap.appendChild(btn);
  }

  const cWrap = document.getElementById('cam-btns');
  for (const [k, label] of [['hero', 'Hero 3/4'], ['top', 'Top-Down'], ['front', 'Front Edge'], ['back', 'Rear Ports'], ['mcu', 'MCU Close-Up'], ['bottom', 'Bottom Plate']]) {
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.dataset.cam = k;
    btn.textContent = label;
    btn.onclick = () => {
      state.camOverride = null;
      state.targetOverride = null;
      state.view = k;
      updateCamera();
      updateUI();
    };
    cWrap.appendChild(btn);
  }

  const lWrap = document.getElementById('light-btns');
  for (const [k, label] of [['studio', 'Studio'], ['desk', 'Warm Desk'], ['editorial', 'Editorial'], ['obsidian', 'Obsidian'], ['nothing_dark', 'Nothing Dark'], ['nothing_concrete', 'Concrete'], ['dark', 'Dark'], ['clay', 'Clay CAD']]) {
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.dataset.light = k;
    btn.textContent = label;
    btn.onclick = () => { state.light = k; applyLighting(); };
    lWrap.appendChild(btn);
  }

  document.getElementById('btn-single').onclick = () => { state.pair = false; rebuildStage(); };
  document.getElementById('btn-pair').onclick = () => { state.pair = true; rebuildStage(); };
  document.getElementById('explode-slider').oninput = (e) => {
    state.explode = parseFloat(e.target.value);
    setExplodeFactor(stageGroup, state.explode);
    document.getElementById('explode-val').textContent = `${Math.round(state.explode * 100)}%`;
  };

  document.getElementById('btn-stl').onclick = () => {
    if (!activeCaseMeshes.length) {
      alert('Switch to a case design (1–6) in Single/Pair view to export its printable STL.');
      return;
    }
    const exporter = new STLExporter();
    const expGroup = new THREE.Group();
    activeCaseMeshes.forEach((m) => expGroup.add(m.clone()));
    const stl = exporter.parse(expGroup);
    const blob = new Blob([stl], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `split-keyboard-design-${state.design}.stl`;
    a.click();
  };

  window.addEventListener('keydown', (e) => {
    if (e.key === 'h' || e.key === 'H') {
      state.hud = !state.hud;
      updateUI();
    }
  });
}

async function init() {
  const resp = await fetch('./geometry.json');
  geometryData = await resp.json();
  setupUI();
  applyLighting();

  let frameCount = 0;
  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
    frameCount++;
    if (frameCount === 3) {
      window.__STUDIO_READY__ = true;
    }
  }
  animate();
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

init();

import * as THREE from 'three';
import {
  makePerimeterShape,
  addCircleHole,
  addRectHole,
  extrudeXZ,
  tagExplode,
} from '../geom-utils.js';
import {
  buildBaseHardware,
  buildPocketedBottomPlate,
  buildDiodeClearedLowerShell,
  buildNotchedPerimeter,
} from '../base-pcb.js';
import { createBottleCapTile } from '../keycaps.js';

function makeFuzzyPetgBumpMap() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  let seed = 1337;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = 105 + ((seed >>> 24) % 90);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

/**
 * Build upper bezel perimeter with open top-edge U-notches for PWR/RST and USB-C/MCU
 * while keeping the R=4.5 mm Apple G2 top-right corner completely intact.
 */


/**
 * Design 2: Frosted Brutalist (PETG)
 * - Flush 3-layer sandwich (frosted PETG bottom -> matte-black 1.6 mm FR4 PCB -> frosted PETG top)
 * - Full inter-switch frosted grid up to Y=15.0 mm with open top-edge notches for USB-C & PWR/RST
 * - Bottle-cap frosted PETG keycaps (Y=14.4..20.6 mm, solid 1.6 mm roof above Y=19.0 switch stem)
 */
export function buildDesign2(geometry) {
  const root = new THREE.Group();
  const caseMeshes = [];
  const bumpMap = makeFuzzyPetgBumpMap();

  const base = buildBaseHardware(geometry);
  root.add(base.group);

  const shellPetgMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe3ec,
    roughness: 0.34,
    metalness: 0.0,
    transmission: 0.62,
    thickness: 2.6,
    ior: 1.50,
    transparent: true,
    opacity: 0.72,
    clearcoat: 0.15,
    clearcoatRoughness: 0.45,
    bumpMap,
    bumpScale: 0.12,
  });

  const botPetgMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8e0ea,
    roughness: 0.32,
    metalness: 0.0,
    transmission: 0.64,
    thickness: 2.0,
    ior: 1.50,
    transparent: true,
    opacity: 0.70,
    bumpMap,
    bumpScale: 0.08,
  });

  const capPetgMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.58,
    metalness: 0.02,
    bumpMap,
    bumpScale: 0.035,
  });

  const capAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0x4c1d95,
    roughness: 0.44,
    metalness: 0.04,
    clearcoat: 0.08,
    clearcoatRoughness: 0.55,
    bumpMap,
    bumpScale: 0.035,
  });

  // 1. True-Pocketed Frosted PETG Bottom Plate (Y=0.5..2.8)
  const darkScrewMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.85 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 });
  const bot = buildPocketedBottomPlate(geometry, botPetgMat, darkScrewMat, gripMat);
  tagExplode(bot.group, -18);
  root.add(bot.group);
  caseMeshes.push(...bot.caseMeshes);

  // 2. Diode-Cleared Lower Switch Plate (Y=4.4..9.4) + Upper High-Profile Grid Bezel (Y=9.4..15.0)
  const topGroup = new THREE.Group();
  const lower = buildDiodeClearedLowerShell(geometry, shellPetgMat);
  topGroup.add(lower.group);
  caseMeshes.push(...lower.caseMeshes);

  // Upper sub-layer A (Y=9.4..11.4): un-notched outer wall + closed MCU/LiPo pocket below ProMicro PCB
  const upperLowShape = makePerimeterShape(geometry.perimeter, 0);
  addRectHole(upperLowShape, geometry.mcu.x, -25.4, 18.4, 31.6);
  for (const sw of geometry.switches) {
    addRectHole(upperLowShape, sw.x, sw.z, 17.0, sw.isTall ? 24.5 : 16.0, sw.rotDeg);
  }
  addCircleHole(upperLowShape, geometry.encoder.x, geometry.encoder.z, 8.0);
  const upperLowMesh = extrudeXZ(upperLowShape, 2.0, 11.4, shellPetgMat);
  topGroup.add(upperLowMesh);
  caseMeshes.push(upperLowMesh);

  // Upper sub-layer B (Y=11.4..15.0): stepped USB-C & ProMicro PCB notch above Y=11.4
  const upperHighShape = makePerimeterShape(
    buildNotchedPerimeter(geometry.perimeter, geometry.mcu, {
      pwrNotch: false,
      mcuNotch: true,
    }),
    0
  );
  for (const sw of geometry.switches) {
    addRectHole(upperHighShape, sw.x, sw.z, 17.0, sw.isTall ? 24.5 : 16.0, sw.rotDeg);
  }
  addCircleHole(upperHighShape, geometry.encoder.x, geometry.encoder.z, 8.0);
  const upperHighMesh = extrudeXZ(upperHighShape, 3.6, 15.0, shellPetgMat);
  topGroup.add(upperHighMesh);
  caseMeshes.push(upperHighMesh);

  tagExplode(topGroup, 30);
  root.add(topGroup);

  // 3. Frosted Bottle-Cap Keycaps (16.4 x 15.4 / 23.9 mm -> 0.30 mm press clearance, zero stem poke-through)
  const capGroup = new THREE.Group();
  const markerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 });

  for (const sw of geometry.switches) {
    const isAccent = sw.isTall;
    const tile = createBottleCapTile(16.4, isAccent ? 23.9 : 15.4, {
      material: isAccent ? capAccentMat : capPetgMat,
      markerMat,
      isHomeDot: sw.isHomeDot,
      isHomingBar: sw.isHomingBar,
    });
    tile.position.set(sw.x, 0, sw.z);
    tile.rotation.y = (sw.rotDeg * Math.PI) / 180;
    capGroup.add(tile);
  }
  tagExplode(capGroup, 42);
  root.add(capGroup);

  // 4. Knurled Black EC11 Knob (Y=10.8..18.8 seated cleanly on Y=9.4..17.4 shaft)
  const knobGroup = new THREE.Group();
  const { encoder } = geometry;
  const knobMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.32, metalness: 0.72 });
  const purpleIdxMat = new THREE.MeshStandardMaterial({ color: 0x9333ea, roughness: 0.38 });
  const knobBody = new THREE.Mesh(new THREE.CylinderGeometry(7.0, 7.0, 8.0, 32), knobMat);
  knobBody.position.set(encoder.x, 14.8, encoder.z);
  knobBody.castShadow = true;
  knobBody.receiveShadow = true;
  knobGroup.add(knobBody);

  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.4, 0.45), knobMat);
    rib.position.set(encoder.x + Math.cos(a) * 6.95, 14.8, encoder.z + Math.sin(a) * 6.95);
    rib.rotation.y = -a;
    knobGroup.add(rib);
  }

  const idxLine = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, 3.8), purpleIdxMat);
  idxLine.position.set(encoder.x, 18.85, encoder.z - 2.6);
  knobGroup.add(idxLine);

  tagExplode(knobGroup, 42);
  root.add(knobGroup);

  return { group: root, caseMeshes };
}

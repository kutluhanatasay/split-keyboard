import * as THREE from 'three';
import { tagExplode } from '../geom-utils.js';
import { createWorkLouderTile } from '../keycaps.js';
import {
  buildBaseHardware,
  buildPocketedBottomPlate,
  buildDiodeClearedLowerShell,
} from '../base-pcb.js';

/**
 * Design 1: Brutalist Sandwich (Work Louder x Corne)
 * - True-pocketed 2.3 mm smoke-translucent PETG bottom plate + 5x silicone grip dots
 * - Diode-cleared matte-charcoal lower switch plate (Y=4.4..9.4)
 * - Flat skirtless Work Louder tiles (off-white + signal-yellow T3)
 * - Knurled matte-black anodized aluminum EC11 knob seated on Y=9.4..17.4 shaft
 */
export function buildDesign1(geometry) {
  const root = new THREE.Group();
  const caseMeshes = [];

  const base = buildBaseHardware(geometry);
  root.add(base.group);

  const petgMat = new THREE.MeshPhysicalMaterial({
    color: 0x334155,
    roughness: 0.25,
    metalness: 0.05,
    transmission: 0.45,
    transparent: true,
    opacity: 0.78,
  });
  const charcoalMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.78, metalness: 0.06 });
  const darkScrewMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.85 });
  const siliconeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92, metalness: 0.0 });
  const capWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf3f4f6, roughness: 0.42, metalness: 0.02 });
  const capPurpleMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.44, metalness: 0.04 });
  const idxPurpleMat = new THREE.MeshStandardMaterial({ color: 0x9333ea, roughness: 0.38 });
  const markerMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.45 });
  const knobMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.7, roughness: 0.32 });

  // 1. True-Pocketed Bottom Plate (Y=0.5..2.8)
  const bot = buildPocketedBottomPlate(geometry, petgMat, darkScrewMat, siliconeMat);
  tagExplode(bot.group, -18);
  root.add(bot.group);
  caseMeshes.push(...bot.caseMeshes);

  // 2. Diode-Cleared Lower Switch Plate (Y=4.4..9.4)
  const top = buildDiodeClearedLowerShell(geometry, charcoalMat);
  tagExplode(top.group, 30);
  root.add(top.group);
  caseMeshes.push(...top.caseMeshes);

  // 3. Keycaps: Work Louder Flat Skirtless Tiles (Y=19.0..21.2)
  const capGroup = new THREE.Group();
  for (const sw of geometry.switches) {
    const isT3 = sw.isTall || sw.col === 'outer_thumb';
    const cap = createWorkLouderTile(17.0, sw.isTall ? 24.5 : 16.0, {
      material: isT3 ? capPurpleMat : capWhiteMat,
      markerMat,
      isHomeDot: sw.isHomeDot,
      isHomingBar: sw.isHomingBar,
    });
    cap.position.set(sw.x, 0, sw.z);
    cap.rotation.y = (sw.rotDeg * Math.PI) / 180;
    capGroup.add(cap);
  }
  tagExplode(capGroup, 42);
  root.add(capGroup);

  // 4. EC11 Knob (Ø14.0 mm, 8.0 mm tall, Y=10.6..18.6 seated cleanly on Y=9.4..17.4 shaft)
  const knobGroup = new THREE.Group();
  const { encoder } = geometry;
  const knobBody = new THREE.Mesh(new THREE.CylinderGeometry(7.0, 7.0, 8.0, 32), knobMat);
  knobBody.position.set(encoder.x, 14.6, encoder.z);
  knobBody.castShadow = true;
  knobBody.receiveShadow = true;
  knobGroup.add(knobBody);

  const ribGeo = new THREE.BoxGeometry(0.45, 7.4, 0.55);
  for (let i = 0; i < 28; i++) {
    const angle = (i / 28) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeo, knobMat);
    rib.position.set(encoder.x + Math.sin(angle) * 7.0, 14.6, encoder.z + Math.cos(angle) * 7.0);
    rib.rotation.y = angle;
    knobGroup.add(rib);
  }

  const indexLine = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 5.2), idxPurpleMat);
  indexLine.position.set(encoder.x, 18.65, encoder.z - 2.0);
  knobGroup.add(indexLine);

  tagExplode(knobGroup, 42);
  root.add(knobGroup);

  return { group: root, caseMeshes };
}

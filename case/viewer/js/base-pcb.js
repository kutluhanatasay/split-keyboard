import * as THREE from 'three';
import {
  makePerimeterShape,
  addCircleHole,
  addRectHole,
  addMountingHoles,
  addSwitchCutouts,
  extrudeXZ,
  tagExplode,
} from './geom-utils.js';

function createCrossStem(mat) {
  const g = new THREE.Group();
  const v = new THREE.Mesh(new THREE.BoxGeometry(1.25, 3.6, 4.1), mat);
  v.position.y = 1.8;
  const h = new THREE.Mesh(new THREE.BoxGeometry(4.1, 3.6, 1.25), mat);
  h.position.y = 1.8;
  v.castShadow = true;
  h.castShadow = true;
  g.add(v, h);
  return g;
}

function createMxSwitch(mats) {
  const g = new THREE.Group();

  // Lower housing (13.9 x 13.9, Y=4.4..9.4)
  const lower = new THREE.Mesh(new THREE.BoxGeometry(13.9, 5.0, 13.9), mats.housing);
  lower.position.y = 6.9;
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Plate flange (15.6 x 15.6, Y=9.4..10.2)
  const flange = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.8, 15.6), mats.housing);
  flange.position.y = 9.8;
  flange.castShadow = true;
  flange.receiveShadow = true;
  g.add(flange);

  // Tapered upper housing (Y=10.2..15.4)
  const upperGeo = new THREE.CylinderGeometry(7.2, 9.6, 5.2, 4);
  upperGeo.rotateY(Math.PI / 4);
  const upper = new THREE.Mesh(upperGeo, mats.housing);
  upper.position.y = 12.8;
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  // Creamy-yellow POM cross-stem (Y=15.4..19.0)
  const stem = createCrossStem(mats.stem);
  stem.position.y = 15.4;
  g.add(stem);

  // Underside 5-pin MX center post (1.7 mm protrusion, Y=1.1..2.8) + 2 metal pins
  const centerPost = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.8, 1.7, 14), mats.housing);
  centerPost.position.y = 1.95;
  g.add(centerPost);

  for (const [px, pz] of [[-2.54, -5.08], [3.81, -2.54]]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.5, 8), mats.metal);
    pin.position.set(px, 2.05, pz);
    g.add(pin);
  }
  return g;
}

function createDo35Diode(mats) {
  const g = new THREE.Group();
  // Glass body along Z (vertical in column gap)
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.5, 12), mats.diodeGlass);
  glass.rotation.x = Math.PI / 2;
  glass.position.y = 5.35;
  glass.castShadow = true;
  g.add(glass);

  // Black cathode band
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.65, 12), mats.cathode);
  band.rotation.x = Math.PI / 2;
  band.position.set(0, 5.35, -1.1);
  g.add(band);

  // Bent silver leads (5.08 mm pitch) + 1.2 mm clipped pins underneath (Y=1.6..2.8)
  for (const lz of [-2.54, 2.54]) {
    const hLead = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.9, 8), mats.metal);
    hLead.rotation.x = Math.PI / 2;
    hLead.position.set(0, 5.35, lz * 0.82);
    g.add(hLead);

    const vLead = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.75, 8), mats.metal);
    vLead.position.set(0, 3.47, lz);
    g.add(vLead);
  }
  return g;
}

/**
 * Build true-to-mm Base Hardware Assembly (PCB + Switches + Diodes + MCU/LiPo + EC11 + PWR/RST)
 */
export function buildBaseHardware(geometry, options = {}) {
  const root = new THREE.Group();

  const mats = {
    pcb: new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.72, metalness: 0.08 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.28, metalness: 0.88 }),
    housing: new THREE.MeshStandardMaterial({ color: 0xf4ead2, roughness: 0.48, metalness: 0.02 }),
    stem: new THREE.MeshStandardMaterial({ color: 0xf2c94c, roughness: 0.35, metalness: 0.04 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.88 }),
    copper: new THREE.MeshStandardMaterial({ color: 0x262b35, roughness: 0.55, metalness: 0.25 }),
    diodeGlass: new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.82,
    }),
    cathode: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 }),
    mcuPcb: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.1 }),
    lipo: new THREE.MeshStandardMaterial({ color: 0xbec7d4, roughness: 0.35, metalness: 0.65 }),
    kapton: new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.25,
      transparent: true,
      opacity: 0.85,
    }),
    darkPlastic: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 }),
    redActuator: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }),
    ec11Body: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.75 }),
  };

  // 1. FR4 PCB (1.6 mm, Y = 2.8..4.4)
  const pcbGroup = new THREE.Group();
  const pcbShape = makePerimeterShape(geometry.perimeter, 0);
  addMountingHoles(pcbShape, geometry.mountingHoles, 1.1);
  const pcbMesh = extrudeXZ(pcbShape, 1.6, 4.4, mats.pcb);
  pcbGroup.add(pcbMesh);

  // Gold ENIG annular rings on top & bottom of 5x M2 holes
  for (const h of geometry.mountingHoles) {
    const ringGeo = new THREE.RingGeometry(1.12, 1.85, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const topRing = new THREE.Mesh(ringGeo, mats.gold);
    topRing.position.set(h.x, 4.42, h.z);
    const botRing = new THREE.Mesh(ringGeo, mats.gold);
    botRing.rotation.x = Math.PI;
    botRing.position.set(h.x, 2.78, h.z);
    pcbGroup.add(topRing, botRing);
  }

  // Top-left custom ENIG gold geometric graphic motif (on free forehead above outer/pinky)
  const artGroup = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(16 - i * 3.2, 0.04, 0.55), mats.gold);
    bar.position.set(-48 + i * 1.6, 4.42, -37.5 + i * 1.5);
    artGroup.add(bar);
  }
  const emblem = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.7, 24), mats.gold);
  emblem.rotation.x = -Math.PI / 2;
  emblem.position.set(-59, 4.42, -35.2);
  artGroup.add(emblem);
  pcbGroup.add(artGroup);

  tagExplode(pcbGroup, 0);
  root.add(pcbGroup);

  // 2. 21x 5-Pin MX Switches
  const switchGroup = new THREE.Group();
  for (const sw of geometry.switches) {
    const m = createMxSwitch(mats);
    m.position.set(sw.x, 0, sw.z);
    m.rotation.y = (sw.rotDeg * Math.PI) / 180;
    switchGroup.add(m);
  }
  tagExplode(switchGroup, 16);
  root.add(switchGroup);

  // 3. 21x Top-Side 1N4148 (DO-35) Diodes
  const diodeGroup = new THREE.Group();
  for (const d of geometry.diodes) {
    const dm = createDo35Diode(mats);
    dm.position.set(d.x, 0, d.z);
    dm.rotation.y = (d.rotDeg * Math.PI) / 180;
    diodeGroup.add(dm);
  }
  tagExplode(diodeGroup, 8);
  root.add(diodeGroup);

  // 4. Socketed nRF52840 ProMicro + Hidden 401230 LiPo
  const mcuGroup = new THREE.Group();
  const { mcu } = geometry;

  // Lale Soket 2x12 headers (Y=4.4..11.4)
  for (const hx of [-7.62, 7.62]) {
    for (let i = 0; i < 12; i++) {
      const hz = -13.97 + i * 2.54;
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 7.0, 10), mats.gold);
      sock.position.set(mcu.x + hx, 7.9, mcu.z + hz);
      mcuGroup.add(sock);
    }
  }

  // 401230 LiPo pouch tucked underneath (4.0 x 12 x 30 mm, Y=4.6..8.6)
  const lipo = new THREE.Mesh(new THREE.BoxGeometry(12.0, 4.0, 29.0), mats.lipo);
  lipo.position.set(mcu.x, 6.6, mcu.z + 1.0);
  lipo.castShadow = true;
  mcuGroup.add(lipo);

  const kapton = new THREE.Mesh(new THREE.BoxGeometry(12.2, 4.1, 4.5), mats.kapton);
  kapton.position.set(mcu.x, 6.6, mcu.z - 11.8);
  mcuGroup.add(kapton);

  // ProMicro PCB (18 x 33 x 1.6 mm, Y=11.4..13.0)
  const mcuBoard = new THREE.Mesh(new THREE.BoxGeometry(mcu.width, 1.6, mcu.length), mats.mcuPcb);
  mcuBoard.position.set(mcu.x, 12.2, mcu.z);
  mcuBoard.castShadow = true;
  mcuBoard.receiveShadow = true;
  mcuGroup.add(mcuBoard);

  // Flush USB-C receptacle (overhangs 1.2 mm to Z = topEdgeZ)
  const usbc = new THREE.Mesh(new THREE.BoxGeometry(9.0, 3.2, 7.3), mats.metal);
  usbc.position.set(mcu.x, 14.6, mcu.topEdgeZ + 3.65);
  usbc.castShadow = true;
  mcuGroup.add(usbc);

  // nRF52840 QFN chip + ceramic BLE antenna
  const qfn = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.9, 7.0), mats.darkPlastic);
  qfn.position.set(mcu.x, 13.45, mcu.z + 1.5);
  mcuGroup.add(qfn);

  const antenna = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 1.6), mats.housing);
  antenna.position.set(mcu.x - 5.5, 13.55, mcu.z + 13.0);
  mcuGroup.add(antenna);

  tagExplode(mcuGroup, 24);
  root.add(mcuGroup);

  // 5. EC11 Rotary Encoder Body (Y=4.4..9.4) + 8 mm Short D-Shaft (Y=9.4..17.4)
  const encGroup = new THREE.Group();
  const { encoder } = geometry;
  const encBase = new THREE.Mesh(new THREE.BoxGeometry(12.0, 1.6, 12.5), mats.darkPlastic);
  encBase.position.set(encoder.x, 5.2, encoder.z);
  const encCan = new THREE.Mesh(new THREE.BoxGeometry(11.6, 3.4, 11.8), mats.ec11Body);
  encCan.position.set(encoder.x, 7.7, encoder.z);
  encCan.castShadow = true;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 8.0, 18), mats.metal);
  shaft.position.set(encoder.x, 13.4, encoder.z);
  shaft.castShadow = true;
  encGroup.add(encBase, encCan, shaft);
  tagExplode(encGroup, 22);
  root.add(encGroup);

  // 6. Top-Edge Right-Angle Power Slide Switch & Reset Button
  const ctrlGroup = new THREE.Group();
  const { powerSwitch, resetButton } = geometry.topControls;

  const pwrBody = new THREE.Mesh(new THREE.BoxGeometry(6.7, 2.5, 2.8), mats.metal);
  pwrBody.position.set(powerSwitch.x, 5.65, powerSwitch.z);
  const pwrAct = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 2.0), mats.darkPlastic);
  pwrAct.position.set(powerSwitch.x - 1.1, 5.65, powerSwitch.z - 2.0);
  ctrlGroup.add(pwrBody, pwrAct);

  const rstBody = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.8, 3.5), mats.metal);
  rstBody.position.set(resetButton.x, 5.8, resetButton.z);
  const rstAct = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 12), mats.redActuator);
  rstAct.rotation.x = Math.PI / 2;
  rstAct.position.set(resetButton.x, 5.8, resetButton.z - 2.2);
  ctrlGroup.add(rstBody, rstAct);

  tagExplode(ctrlGroup, 12);
  root.add(ctrlGroup);

  return {
    group: root,
    layers: { pcbGroup, switchGroup, diodeGroup, mcuGroup, encGroup, ctrlGroup },
    mats,
  };
}

/**
 * Helper to add 5x bottom-up countersunk M2 screws on the bottom plate
 */
export function buildBottomScrews(geometry, mat) {
  const g = new THREE.Group();
  for (const h of geometry.mountingHoles) {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.05, 1.2, 16), mat);
    head.position.set(h.x, 1.1, h.z);
    g.add(head);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 4.0, 12), mat);
    shaft.position.set(h.x, 3.1, h.z);
    g.add(shaft);
  }
  return g;
}

/**
 * Shared true-pocketed bottom plate (0.5 mm floor Y=0.5..1.0 + 1.8 mm rim Y=1.0..2.8 clearing MX center posts)
 */
export function buildPocketedBottomPlate(geometry, plateMat, screwMat, gripMat) {
  const botGroup = new THREE.Group();
  const caseMeshes = [];

  // 0.5 mm solid pocket floor (Y=0.5..1.0)
  const floorShape = makePerimeterShape(geometry.perimeter, 0);
  addMountingHoles(floorShape, geometry.mountingHoles, 1.15);
  const floorMesh = extrudeXZ(floorShape, 0.5, 1.0, plateMat);
  botGroup.add(floorMesh);
  caseMeshes.push(floorMesh);

  // 1.8 mm pocketed perimeter rim (Y=1.0..2.8) — opens switch-pin pockets >= 3.5 mm clear of M2 holes
  const rimShape = makePerimeterShape(geometry.perimeter, 0);
  addMountingHoles(rimShape, geometry.mountingHoles, 1.15);
  // Matrix pin pocket (cols outer..inner)
  addRectHole(rimShape, -8.5, -13.0, 96.0, 50.0);
  // Thumb pin pockets (3 individual 12x12 mm rotated pockets)
  for (const sw of geometry.switches) {
    if (sw.row === 'cluster') {
      addRectHole(rimShape, sw.x, sw.z, 12.0, 12.0, sw.rotDeg);
    }
  }
  const rimMesh = extrudeXZ(rimShape, 1.8, 2.8, plateMat);
  botGroup.add(rimMesh);
  caseMeshes.push(rimMesh);

  botGroup.add(buildBottomScrews(geometry, screwMat));

  // 5x silicone grip dots placed strictly beside (never overlapping) M2 screw heads
  const gripCoords = [
    [-61.5, -31.0],
    [55.0, -37.0],
    [-55.0, 17.0],
    [-7.5, 18.0],
    [55.0, 10.0],
  ];
  for (const [gx, gz] of gripCoords) {
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.0, 0.5, 16), gripMat);
    dot.position.set(gx, 0.25, gz);
    dot.receiveShadow = true;
    botGroup.add(dot);
  }

  return { group: botGroup, caseMeshes };
}

/**
 * Shared diode-cleared lower switch plate:
 * - Bridging switch plate at Y=6.9..9.4 (clears all 21 DO-35 diodes at Y=4.4..6.25!)
 * - 5x cylindrical M2 standoff bosses at Y=4.4..6.9 with 1.8 mm pilot holes
 */
export function buildNotchedPerimeter(perimeter, mcu, opts = {}) {
  const { pwrNotch = true, mcuNotch = true } = opts;
  const topZ = mcu.topEdgeZ;
  const out = [];
  let insertedNotches = false;
  for (let i = 0; i < perimeter.length; i++) {
    const [x, z] = perimeter[i];
    out.push([x, z]);
    if (!insertedNotches && Math.abs(x - -62.2) < 0.05 && Math.abs(z - topZ) < 0.05) {
      insertedNotches = true;
      if (pwrNotch) {
        out.push(
          [14.2, topZ],
          [14.2, topZ + 3.4],
          [21.8, topZ + 3.4],
          [21.8, topZ],
          [25.6, topZ],
          [25.6, topZ + 3.9],
          [32.4, topZ + 3.9],
          [32.4, topZ]
        );
      }
      if (mcuNotch) {
        const uL = mcu.x - 6.0;
        const uR = mcu.x + 6.0;
        const mL = mcu.x - 9.45;
        const mR = mcu.x + 9.45;
        const mTop = mcu.z - mcu.length / 2 - 0.3;
        const mBot = mcu.z + mcu.length / 2 + 0.45;
        out.push(
          [uL, topZ],
          [uL, mTop],
          [mL, mTop],
          [mL, mBot],
          [mR, mBot],
          [mR, mTop],
          [uR, mTop],
          [uR, topZ]
        );
      }
    }
  }
  return out;
}

export function buildDiodeClearedLowerShell(geometry, mat) {
  const g = new THREE.Group();
  const caseMeshes = [];

  // Layer 1 (Y=4.4..7.4): rests flush on PCB with targeted diode slots, tight PWR/RST windows, and closed MCU/LiPo pocket
  const layer1Perim = buildNotchedPerimeter(geometry.perimeter, geometry.mcu, {
    pwrNotch: true,
    mcuNotch: false,
  });
  const layer1Shape = makePerimeterShape(layer1Perim, 0);
  addSwitchCutouts(layer1Shape, geometry.switches, 14.3);
  for (const d of geometry.diodes) {
    addRectHole(layer1Shape, d.x, d.z, 2.4, 6.2, d.rotDeg);
  }
  addRectHole(layer1Shape, geometry.mcu.x, -25.4, 18.4, 31.6);
  addRectHole(layer1Shape, geometry.encoder.x, geometry.encoder.z, 13.0, 13.5);
  addMountingHoles(layer1Shape, geometry.mountingHoles, 0.9);
  const layer1Mesh = extrudeXZ(layer1Shape, 3.0, 7.4, mat);
  g.add(layer1Mesh);
  caseMeshes.push(layer1Mesh);

  // Layer 2 (Y=7.4..9.4): un-notched outer perimeter roofs over PWR/RST and keeps rear Type-C wall solid
  const layer2Shape = makePerimeterShape(geometry.perimeter, 0);
  addSwitchCutouts(layer2Shape, geometry.switches, 14.3);
  addRectHole(layer2Shape, geometry.mcu.x, -25.4, 18.4, 31.6);
  addRectHole(layer2Shape, geometry.encoder.x, geometry.encoder.z, 13.0, 13.5);
  addMountingHoles(layer2Shape, geometry.mountingHoles, 0.9);
  const layer2Mesh = extrudeXZ(layer2Shape, 2.0, 9.4, mat);
  g.add(layer2Mesh);
  caseMeshes.push(layer2Mesh);

  return { group: g, caseMeshes };
}

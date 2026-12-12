import * as THREE from 'three';

/**
 * MX cross-stem socket underneath keycap (spans Y=15.4..topY, never poking through top roof)
 */
function buildMxStemPost(mat, topY = 19.0) {
  const h = Math.max(1.0, topY - 15.4);
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, h, 16), mat);
  post.position.y = 15.4 + h / 2;
  g.add(post);
  return g;
}

/**
 * Build a subdivided box mesh whose top vertices (y > 0) can be sculpted analytically.
 */
function buildSculptedCapMesh(w, h, d, segX, segZ, topSculptFn, material) {
  const geo = new THREE.BoxGeometry(w, h, d, segX, 1, segZ);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const nx = vx / (w / 2);
    const nz = vz / (d / 2);
    const out = topSculptFn(vx, vy, vz, nx, nz, w, h, d);
    pos.setXYZ(i, out[0], out[1], out[2]);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addTactileMarkers(group, topY, opts, mat) {
  if (opts.isHomingBar) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.32, 0.8), mat);
    bar.position.set(0, topY + 0.1, 3.4);
    bar.castShadow = true;
    group.add(bar);
  } else if (opts.isHomeDot) {
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.26, 12), mat);
    dot.position.set(0, topY + 0.06, 0);
    group.add(dot);
  }
}

/**
 * Style 1: Work Louder Flat Skirtless Tile (Y=19.0..21.2, 2.2 mm solid roof above Y=19.0 stem)
 */
export function createWorkLouderTile(w, d, opts = {}) {
  const g = new THREE.Group();
  const mat = opts.material;
  const h = 2.2;
  const mesh = buildSculptedCapMesh(w, h, d, 16, 16, (vx, vy, vz, nx, nz) => {
    if (vy < 0) return [vx, vy, vz];
    const edge = Math.max(Math.abs(nx), Math.abs(nz));
    const inset = edge > 0.86 ? (edge - 0.86) / 0.14 : 0;
    const r2 = nx * nx + nz * nz;
    const dish = -0.26 * Math.max(0, 1 - r2 * 0.9);
    const bevelY = -0.42 * inset;
    return [vx * (1 - 0.045 * inset), vy + dish + bevelY, vz * (1 - 0.045 * inset)];
  }, mat);
  mesh.position.y = 20.1; // Y=19.0..21.2
  g.add(mesh);
  g.add(buildMxStemPost(mat, 19.0));
  addTactileMarkers(g, 21.0, opts, opts.markerMat || mat);
  return g;
}

/**
 * Style 2: Bottle-Cap Work Louder Tile (solid roof Y=19.0..20.6 strictly above stem + hollow skirt Y=14.4..19.0)
 */
export function createBottleCapTile(w, d, opts = {}) {
  const g = new THREE.Group();
  const mat = opts.material;
  const topH = 1.6;

  // Solid sculpted top deck strictly above Y=19.0 switch stem (Y=19.0..20.6)
  const topMesh = buildSculptedCapMesh(w, topH, d, 16, 16, (vx, vy, vz, nx, nz) => {
    if (vy < 0) return [vx, vy, vz];
    const edge = Math.max(Math.abs(nx), Math.abs(nz));
    const inset = edge > 0.85 ? (edge - 0.85) / 0.15 : 0;
    const r2 = nx * nx + nz * nz;
    const dish = -0.24 * Math.max(0, 1 - r2 * 0.9);
    const bevelY = -0.38 * inset;
    return [vx * (1 - 0.045 * inset), vy + dish + bevelY, vz * (1 - 0.045 * inset)];
  }, mat);
  topMesh.position.y = 19.8; // Y=19.0..20.6
  g.add(topMesh);

  // 4 hollow vertical skirt walls (Y=14.4..19.0, wall = 1.1 mm)
  const wallT = 1.1;
  const skirtH = 4.6;
  const skirtY = 14.4 + skirtH / 2;
  for (const [wx, wz] of [[0, -(d / 2 - wallT / 2)], [0, d / 2 - wallT / 2]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, skirtH, wallT), mat);
    m.position.set(wx, skirtY, wz);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  const sideD = d - wallT * 2;
  for (const [wx, wz] of [[-(w / 2 - wallT / 2), 0], [w / 2 - wallT / 2, 0]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(wallT, skirtH, sideD), mat);
    m.position.set(wx, skirtY, wz);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }

  g.add(buildMxStemPost(mat, 19.0));
  addTactileMarkers(g, 20.4, opts, opts.markerMat || mat);
  return g;
}

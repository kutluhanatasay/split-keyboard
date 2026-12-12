import * as THREE from 'three';

/**
 * Compute outward-offset polygon in 2D (x, z) using signed area to determine winding.
 */
export function offsetPolygon(pts, offsetMm = 0) {
  if (!offsetMm) return pts.map(([x, z]) => [x, z]);
  const n = pts.length;
  let area2 = 0;
  for (let i = 0; i < n; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % n];
    area2 += x1 * z2 - x2 * z1;
  }
  const sign = area2 >= 0 ? 1 : -1;

  const edges = [];
  for (let i = 0; i < n; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % n];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz) || 1e-6;
    const nx = (sign * dz) / len;
    const nz = (-sign * dx) / len;
    edges.push({
      px: x1 + nx * offsetMm,
      pz: z1 + nz * offsetMm,
      dx: dx / len,
      dz: dz / len,
      nx,
      nz,
    });
  }

  const out = [];
  for (let i = 0; i < n; i++) {
    const e1 = edges[(i - 1 + n) % n];
    const e2 = edges[i];
    const det = e1.dx * -e2.dz - e1.dz * -e2.dx;
    if (Math.abs(det) < 1e-5) {
      out.push([e2.px, e2.pz]);
    } else {
      const rx = e2.px - e1.px;
      const rz = e2.pz - e1.pz;
      const t = (rx * -e2.dz - rz * -e2.dx) / det;
      const ix = e1.px + t * e1.dx;
      const iz = e1.pz + t * e1.dz;
      const [ox, oz] = pts[i];
      const miter = Math.hypot(ix - ox, iz - oz);
      if (miter > Math.abs(offsetMm) * 2.5 + 0.5) {
        out.push([ox + (e1.nx + e2.nx) * 0.5 * offsetMm, oz + (e1.nz + e2.nz) * 0.5 * offsetMm]);
      } else {
        out.push([ix, iz]);
      }
    }
  }
  return out;
}

export function makePerimeterShape(pts, offsetMm = 0) {
  const poly = offsetPolygon(pts, offsetMm);
  const shape = new THREE.Shape();
  poly.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  });
  shape.closePath();
  return shape;
}

export function addCircleHole(shape, x, z, radius, segments = 20) {
  const path = new THREE.Path();
  path.absarc(x, z, radius, 0, Math.PI * 2, true);
  shape.holes.push(path);
}

export function addRectHole(shape, cx, cz, w, d, rotDeg = 0) {
  const hx = w / 2;
  const hz = d / 2;
  const rad = (-rotDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const corners = [
    [-hx, -hz],
    [-hx, hz],
    [hx, hz],
    [hx, -hz],
  ].map(([lx, lz]) => [cx + lx * c - lz * s, cz + lx * s + lz * c]);

  const path = new THREE.Path();
  corners.forEach(([px, pz], idx) => {
    if (idx === 0) path.moveTo(px, pz);
    else path.lineTo(px, pz);
  });
  path.closePath();
  shape.holes.push(path);
}

export function addMountingHoles(shape, holes, radius = 1.1) {
  for (const h of holes) {
    addCircleHole(shape, h.x, h.z, radius, 20);
  }
}

export function addSwitchCutouts(shape, switches, size = 14.2) {
  for (const sw of switches) {
    addRectHole(shape, sw.x, sw.z, size, size, sw.rotDeg);
  }
}

export function extrudeXZ(shape, depth, yTop, material, bevelOpts = null) {
  const opts = {
    depth,
    bevelEnabled: Boolean(bevelOpts),
    curveSegments: 20,
    ...(bevelOpts || {}),
  };
  const geo = new THREE.ExtrudeGeometry(shape, opts);
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = yTop;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function tagExplode(obj, explodeY) {
  obj.userData.explodeY = explodeY;
  obj.userData.baseY = obj.position.y;
  return obj;
}

export function setExplodeFactor(root, t) {
  root.traverse((obj) => {
    if (typeof obj.userData.explodeY === 'number') {
      if (typeof obj.userData.baseY !== 'number') {
        obj.userData.baseY = obj.position.y;
      }
      obj.position.y = obj.userData.baseY + t * obj.userData.explodeY;
    }
  });
}

export function makeRoundedRectShape(w, d, r = 1.0) {
  const hw = w / 2;
  const hd = d / 2;
  const cr = Math.min(r, hw * 0.9, hd * 0.9);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hd);
  s.lineTo(hw - cr, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + cr);
  s.lineTo(hw, hd - cr);
  s.quadraticCurveTo(hw, hd, hw - cr, hd);
  s.lineTo(-hw + cr, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - cr);
  s.lineTo(-hw, -hd + cr);
  s.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
  return s;
}

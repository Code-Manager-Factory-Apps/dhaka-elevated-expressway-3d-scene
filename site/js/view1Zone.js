import * as THREE from 'three';

// View 1 landmarks: the market frontage, the sign structures, and the cream
// apartment block. All dimensions are metres and the street-facing side is +Z.
const mat = (color, roughness = 0.82, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const concrete = mat(0xb9b0a4);
const cream = mat(0xd8cdc4);
const creamDark = mat(0xc8b9ae);
const plaster = mat(0xe4d9c9);
const shadow = mat(0x483e37);
const glass = new THREE.MeshStandardMaterial({ color: 0x52636c, roughness: 0.32, metalness: 0.22 });
const steel = mat(0x373b3d, 0.46, 0.72);
const galvanized = mat(0x8e9697, 0.5, 0.65);
const rust = mat(0x71533d, 0.82, 0.12);
const awningRed = mat(0x9e3b2d);
const awningGreen = mat(0x527254);
const shutterMat = mat(0x777a76, 0.68, 0.28);
const wood = mat(0x6a4830);

function box(group, x, y, z, w, h, d, material, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.rotation.z = rz;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function cylinderBetween(group, a, b, r1, r2, material, radial = 8) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const delta = new THREE.Vector3().subVectors(end, start);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, delta.length(), radial), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function tube(group, points, radius, material, radial = 5) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(12, points.length * 5), radius, radial, false), material);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

function signTexture({ width, height, background, draw }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
}

function addSignFace(group, x, y, z, w, h, material, angle = 0) {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  face.position.set(x, y, z);
  face.rotation.y = angle;
  face.castShadow = false;
  group.add(face);
  return face;
}

function buildShopRow(group) {
  const left = -71, right = -46, front = -15, back = -22;
  // Continuous, fully enclosed two-level masonry shell and flat roof slab.
  box(group, (left + right) / 2, 3.65, (front + back) / 2, right - left, 7.3, front - back, plaster);
  box(group, -58.5, 7.37, -18.5, 25.8, 0.24, 7.55, concrete);
  box(group, -58.5, 0.18, -18.5, 25.3, 0.36, 7.25, concrete);
  box(group, -58.5, 3.83, -14.91, 25.3, 0.27, 0.2, creamDark);

  const bays = [-68.5, -63.5, -58.5, -53.5, -48.5];
  bays.forEach((x, i) => {
    // Ground floor shop openings with recessed jambs and separately modelled shutters.
    const openingW = 3.75;
    box(group, x, 1.65, -14.91, openingW, 2.85, 0.08, shadow);
    box(group, x, 1.62, -14.81, openingW - 0.18, 2.54, 0.08, shutterMat);
    for (let k = 0; k < 13; k++) box(group, x, 0.45 + k * 0.19, -14.75, openingW - 0.2, 0.035, 0.035, galvanized);
    box(group, x - openingW / 2 - 0.09, 1.63, -14.76, 0.16, 2.9, 0.2, creamDark);
    box(group, x + openingW / 2 + 0.09, 1.63, -14.76, 0.16, 2.9, 0.2, creamDark);
    // Painted signboard and striped projecting awning.
    box(group, x, 3.4, -14.77, 4.55, 0.56, 0.18, i % 2 ? awningGreen : awningRed);
    box(group, x, 2.98, -14.25, 4.55, 0.16, 1.12, i % 2 ? awningGreen : awningRed, -0.035);
    for (let s = 0; s < 5; s++) {
      box(group, x - 1.8 + s * 0.9, 2.965, -14.24, 0.12, 0.17, 1.08, s % 2 ? plaster : (i % 2 ? cream : mat(0xe2a58a)));
    }
    // Second-floor windows: dark inset, sash and protective grille.
    box(group, x, 5.55, -14.91, 2.35, 1.8, 0.1, shadow);
    box(group, x, 5.58, -14.82, 2.06, 1.51, 0.07, glass);
    box(group, x, 5.58, -14.75, 0.1, 1.64, 0.07, galvanized);
    box(group, x, 5.58, -14.75, 2.18, 0.09, 0.07, galvanized);
    for (let q = -1; q <= 1; q++) box(group, x + q * 0.48, 5.58, -14.69, 0.045, 1.55, 0.05, steel);
  });
  // Parapet, roof water tank, drain pipes and back wall details.
  box(group, -58.5, 7.68, -21.85, 25.2, 0.54, 0.28, creamDark);
  box(group, -71.3, 7.68, -18.5, 0.28, 0.54, 6.9, creamDark);
  box(group, -46.0, 7.68, -18.5, 0.28, 0.54, 6.9, creamDark);
  box(group, -55.4, 8.45, -19.2, 1.5, 1.4, 1.5, mat(0x777f82));
  cylinderBetween(group, [-67.9, 7.45, -15.1], [-67.9, 0.25, -15.1], 0.1, 0.1, galvanized, 10);
  cylinderBetween(group, [-47.0, 7.4, -15.05], [-47.0, 0.25, -15.05], 0.085, 0.085, galvanized, 10);
  // Back elevation is articulated too, so the shop block reads as a solid building when orbited.
  for (const x of [-68.5, -63.5, -58.5, -53.5, -48.5]) {
    box(group, x, 5.55, -22.06, 2.4, 1.85, 0.08, shadow);
    box(group, x, 5.55, -22.0, 2.12, 1.58, 0.06, glass);
    box(group, x, 5.55, -21.94, 0.07, 1.67, 0.05, galvanized);
  }
}

function buildHeroBillboard(group) {
  const black = mat(0x202426, 0.55, 0.22);
  const frame = mat(0x292d2f, 0.44, 0.72);
  // Four independent tower legs, cross braces and cap frame make the support complete in orbit.
  const x0 = -70.2, x1 = -56.2, y0 = 7.45, y1 = 14.65, zFront = -15.85, zBack = -19.15;
  for (const x of [x0, x1]) for (const z of [zFront, zBack]) {
    cylinderBetween(group, [x, y0, z], [x, y1, z], 0.13, 0.105, frame, 10);
    box(group, x, 7.55, z, 0.58, 0.2, 0.58, concrete);
  }
  for (const y of [8.05, 11.55, 14.48]) {
    cylinderBetween(group, [x0, y, zFront], [x1, y, zFront], 0.08, 0.08, frame, 8);
    cylinderBetween(group, [x0, y, zBack], [x1, y, zBack], 0.08, 0.08, frame, 8);
    for (const x of [x0, x1]) cylinderBetween(group, [x, y, zFront], [x, y, zBack], 0.065, 0.065, frame, 8);
  }
  for (const [xa, xb] of [[x0, -63.2], [-63.2, x1]]) {
    cylinderBetween(group, [xa, 8.08, zFront], [xb, 11.5, zFront], 0.055, 0.055, galvanized, 6);
    cylinderBetween(group, [xb, 8.08, zFront], [xa, 11.5, zFront], 0.055, 0.055, galvanized, 6);
    cylinderBetween(group, [xa, 11.58, zFront], [xb, 14.42, zFront], 0.055, 0.055, galvanized, 6);
    cylinderBetween(group, [xb, 11.58, zFront], [xa, 14.42, zFront], 0.055, 0.055, galvanized, 6);
  }
  // Main sign casing and face, exactly oriented toward the reference viewpoint.
  box(group, -63.2, 11.7, -15.53, 13.3, 3.42, 0.48, black);
  const mainFace = signTexture({ width: 1400, height: 360, background: '#202426', draw(ctx, w, h) {
    ctx.fillStyle = '#ece8df'; ctx.font = '900 166px Arial, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('ZUNON', 70, 177);
    ctx.fillStyle = '#c8372e'; ctx.fillRect(964, 58, 28, 240);
    ctx.strokeStyle = '#e2c34e'; ctx.lineWidth = 9; ctx.strokeRect(22, 18, w - 44, h - 36);
  }});
  addSignFace(group, -63.2, 11.7, -15.265, 13.0, 3.1, mainFace);
  // Bottom-mounted red phone panels and continuous yellow service strip.
  for (let i = 0; i < 2; i++) {
    const x = -67.25 + i * 8.1;
    box(group, x, 9.2, -15.29, 5.9, 1.08, 0.35, mat(0xb42d27));
    const number = i === 0 ? '01729-206816' : '01622-347605';
    const face = signTexture({ width: 960, height: 180, background: '#b42d27', draw(ctx, w, h) {
      ctx.fillStyle = '#fff8ec'; ctx.font = 'bold 94px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(number, w / 2, h / 2 + 2);
    }});
    addSignFace(group, x, 9.2, -15.085, 5.72, 0.94, face);
  }
  box(group, -61.5, 8.38, -15.28, 13.3, 0.62, 0.36, mat(0xf1c62f));
  const strip = signTexture({ width: 1600, height: 120, background: '#f1c62f', draw(ctx, w, h) {
    ctx.fillStyle = '#17191a'; ctx.font = '900 69px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('FOR LIGHT BOX   CALL-01719-687061', w / 2, h / 2);
  }});
  addSignFace(group, -61.5, 8.38, -15.075, 13.0, 0.48, strip);
  // Rear service ladder and maintenance walkway.
  box(group, -63.2, 7.78, -18.6, 14.4, 0.16, 3.8, steel);
  for (let i = 0; i < 18; i++) cylinderBetween(group, [-70.1 + i * 0.82, 7.86, -20.48], [-70.1 + i * 0.82, 7.86, -16.7], 0.024, 0.024, galvanized, 5);
  cylinderBetween(group, [-55.5, 8.0, -19.1], [-55.5, 14.2, -19.1], 0.045, 0.045, galvanized, 6);
  for (let y = 8.25; y < 14.1; y += 0.48) cylinderBetween(group, [-55.5, y, -19.1], [-55.0, y, -19.1], 0.025, 0.025, galvanized, 5);
}

function buildJbsBillboard(group) {
  const x = -50, z = -20.5;
  const support = mat(0x303638, 0.48, 0.66);
  // Tilted rooftop board and A-frame legs. Face leans slightly toward +Z.
  const tilt = -0.12;
  box(group, x, 17.8, z, 8.6, 4.0, 0.42, support, tilt);
  const jbs = signTexture({ width: 1100, height: 500, background: '#f4eee3', draw(ctx, w, h) {
    ctx.fillStyle = '#b52026'; ctx.fillRect(36, 34, w - 72, h - 68);
    ctx.fillStyle = '#fff9ee'; ctx.font = 'italic 900 300px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('JBS', w / 2, h / 2 + 12);
    ctx.fillStyle = '#efc34a'; ctx.fillRect(105, h - 115, w - 210, 14);
  }});
  const face = new THREE.Mesh(new THREE.PlaneGeometry(8.27, 3.67), jbs);
  face.position.set(x, 17.8, z + 1.62); face.rotation.x = -tilt; face.castShadow = false; group.add(face);
  for (const xx of [x - 3.75, x + 3.75]) {
    cylinderBetween(group, [xx, 15.55, z - 1.45], [xx, 19.65, z - 1.45], 0.09, 0.075, support, 8);
    cylinderBetween(group, [xx, 15.55, z + 1.35], [xx, 19.65, z + 1.35], 0.09, 0.075, support, 8);
    cylinderBetween(group, [xx, 15.7, z - 1.4], [xx, 19.5, z + 1.3], 0.045, 0.045, galvanized, 6);
    cylinderBetween(group, [xx, 19.5, z - 1.4], [xx, 15.7, z + 1.3], 0.045, 0.045, galvanized, 6);
  }
  for (let i = 0; i < 8; i++) cylinderBetween(group, [x - 3.8 + i * 1.08, 15.72, z - 1.42], [x - 3.8 + i * 1.08, 15.72, z + 1.3], 0.035, 0.035, support, 5);
  cylinderBetween(group, [x - 4.3, 15.55, z], [x + 4.3, 15.55, z], 0.09, 0.09, support, 8);
}

function buildApartment(group) {
  const x = -35, z = -16, w = 13.8, d = 10.5, floors = 5, floorH = 3.12;
  const totalH = floors * floorH;
  // Solid cream masonry block with front and side returns, flat roof and parapet.
  box(group, x, totalH / 2, z, w, totalH, d, cream);
  box(group, x, totalH + 0.13, z, w + 0.38, 0.26, d + 0.38, creamDark);
  box(group, x, totalH + 0.78, z - d / 2 + 0.14, w + 0.3, 1.05, 0.24, creamDark);
  box(group, x - w / 2 + 0.12, totalH + 0.78, z, 0.24, 1.05, d, creamDark);
  box(group, x + w / 2 - 0.12, totalH + 0.78, z, 0.24, 1.05, d, creamDark);
  // Slightly projecting floor bands and vertical corner pilasters.
  for (let f = 1; f < floors; f++) box(group, x, f * floorH, z - d / 2 - 0.11, w + 0.26, 0.18, 0.28, plaster);
  for (const xx of [x - w / 2 + 0.28, x + w / 2 - 0.28]) box(group, xx, totalH / 2, z - d / 2 - 0.12, 0.32, totalH, 0.3, creamDark);
  const centers = [x - 4.45, x - 0.05, x + 4.35];
  for (let f = 0; f < floors; f++) {
    const base = f * floorH;
    centers.forEach((cx, i) => {
      const balcony = i !== 1 || f % 2 === 0;
      const y = base + 1.78;
      // Door/window recess, glazing, divided sash and deep balcony slab.
      box(group, cx, y, z - d / 2 - 0.045, 2.2, 2.25, 0.1, shadow);
      box(group, cx, y, z - d / 2 - 0.11, 1.92, 1.98, 0.08, glass);
      box(group, cx, y, z - d / 2 - 0.19, 0.08, 2.08, 0.07, creamDark);
      box(group, cx, y, z - d / 2 - 0.19, 1.98, 0.08, 0.07, creamDark);
      for (let q = -1; q <= 1; q++) box(group, cx + q * 0.43, y, z - d / 2 - 0.23, 0.045, 1.98, 0.05, galvanized);
      if (balcony) {
        box(group, cx, base + 0.29, z - d / 2 - 0.72, 3.18, 0.2, 1.35, creamDark);
        box(group, cx, base + 1.0, z - d / 2 - 1.32, 3.05, 0.09, 0.08, galvanized);
        for (let k = 0; k <= 10; k++) box(group, cx - 1.47 + k * 0.294, base + 0.67, z - d / 2 - 1.32, 0.035, 0.72, 0.045, galvanized);
        box(group, cx, base + 1.03, z - d / 2 - 0.68, 3.18, 0.12, 1.3, cream);
      }
    });
    // Paired side windows with grille detail on each level.
    for (const zz of [z - 2.8, z + 2.8]) {
      box(group, x + w / 2 + 0.055, base + 1.72, zz, 0.1, 1.9, 1.8, shadow);
      box(group, x + w / 2 + 0.12, base + 1.72, zz, 0.07, 1.62, 1.55, glass);
      for (let q = -1; q <= 1; q++) box(group, x + w / 2 + 0.18, base + 1.72, zz + q * 0.42, 0.045, 1.7, 0.045, galvanized);
    }
  }
  // Eight wall-mounted condenser units, drain lines and cages.
  for (let f = 0; f < 4; f++) for (const cx of [x - 5.75, x + 5.75]) {
    const yy = f * floorH + 0.85;
    box(group, cx, yy, z - d / 2 - 0.28, 1.0, 0.67, 0.5, mat(0xebe8de));
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.035, 12), galvanized);
    fan.rotation.x = Math.PI / 2; fan.position.set(cx, yy, z - d / 2 - 0.55); group.add(fan);
    cylinderBetween(group, [cx + 0.42, yy - 0.3, z - d / 2 - 0.51], [cx + 0.42, yy - 1.05, z - d / 2 - 0.51], 0.025, 0.025, galvanized, 5);
  }
  // Rooftop service hut, exposed rusting rebar, antenna masts and aerials.
  box(group, x + 1.3, totalH + 1.55, z + 1.25, 4.2, 2.35, 4.1, plaster);
  box(group, x + 1.3, totalH + 2.78, z + 1.25, 4.45, 0.18, 4.35, creamDark);
  for (let k = 0; k < 12; k++) {
    const xx = x - w / 2 + 0.45 + k * 0.62;
    const hh = 0.48 + (k % 4) * 0.16;
    cylinderBetween(group, [xx, totalH + 0.12, z - d / 2 + 0.5], [xx + (k % 2 ? 0.04 : -0.03), totalH + hh, z - d / 2 + 0.5], 0.023, 0.018, rust, 5);
  }
  for (const [xx, zz, height] of [[x - 5.4, z - 3.3, 4.6], [x - 3.0, z + 2.7, 3.4], [x + 4.3, z - 3.1, 5.2]]) {
    cylinderBetween(group, [xx, totalH + 0.2, zz], [xx, totalH + height, zz], 0.035, 0.022, galvanized, 6);
    for (const yy of [totalH + height * 0.45, totalH + height * 0.73]) cylinderBetween(group, [xx - 0.42, yy, zz], [xx + 0.42, yy, zz], 0.018, 0.018, steel, 5);
    for (let q = -2; q <= 2; q++) cylinderBetween(group, [xx + q * 0.16, totalH + height * 0.45, zz], [xx + q * 0.16, totalH + height * 0.73, zz], 0.012, 0.012, galvanized, 4);
  }
  // Rainwater tank and rooftop parapet access ladder.
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.7, 16), mat(0x8d9996));
  tank.position.set(x - 4.7, totalH + 1.0, z + 2.8); tank.castShadow = true; group.add(tank);
  for (const xx of [x + 5.85, x + 6.25]) cylinderBetween(group, [xx, totalH + 0.2, z - 4.7], [xx, totalH + 2.55, z - 4.7], 0.025, 0.025, galvanized, 5);
  for (let yy = totalH + 0.45; yy < totalH + 2.4; yy += 0.34) cylinderBetween(group, [x + 5.85, yy, z - 4.7], [x + 6.25, yy, z - 4.7], 0.018, 0.018, galvanized, 5);
}

function palmLeaf(group, origin, azimuth, length, green, droop = 1.5) {
  const dir = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
  const points = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    points.push([origin[0] + dir.x * length * t, origin[1] + 1.4 * Math.sin(Math.PI * t * 0.72) - droop * t * t, origin[2] + dir.z * length * t]);
  }
  tube(group, points, 0.045, mat(0x90764a), 5);
  // Paired narrow leaflets lie along both sides of the arching frond.
  for (let i = 2; i < 16; i++) {
    const t = i / 17;
    const px = origin[0] + dir.x * length * t;
    const py = origin[1] + 1.4 * Math.sin(Math.PI * t * 0.72) - droop * t * t;
    const pz = origin[2] + dir.z * length * t;
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const l = 0.45 * (1 - t * 0.4);
    for (const sign of [-1, 1]) {
      const end = [px + side.x * l * sign + dir.x * 0.28, py - l * 0.72, pz + side.z * l * sign + dir.z * 0.28];
      cylinderBetween(group, [px, py, pz], end, 0.018, 0.004, green, 4);
    }
  }
}

function buildPalm(group) {
  const x = -77, z = -25;
  const trunk = mat(0x72583e);
  // Gentle leaning segmented trunk with ridged old leaf scars.
  for (let i = 0; i < 11; i++) {
    const y0 = i * 0.72;
    cylinderBetween(group, [x + y0 * 0.018, y0, z], [x + (y0 + 0.72) * 0.018, y0 + 0.72, z], 0.38 - i * 0.019, 0.36 - i * 0.019, trunk, 10);
    if (i > 0) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35 - i * 0.02, 0.035, 5, 10), mat(0x9a7954));
      ring.position.set(x + y0 * 0.018, y0, z); ring.rotation.x = Math.PI / 2; group.add(ring);
    }
  }
  const crown = [x + 0.14, 7.92, z];
  for (let i = 0; i < 13; i++) palmLeaf(group, crown, i * Math.PI * 2 / 13, 4.1 + (i % 3) * 0.35, mat(i % 3 ? 0x35633e : 0x47754a), 1.75 + (i % 2) * 0.3);
  // Compact upright spear leaves at the crown centre.
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    cylinderBetween(group, crown, [crown[0] + Math.cos(a) * 0.7, 10.1 + (i % 2) * 0.24, crown[2] + Math.sin(a) * 0.7], 0.065, 0.008, mat(0x527b48), 5);
  }
}

export function buildView1Zone() {
  const group = new THREE.Group();
  group.name = 'View 1 landmarks — roadside shops, ZUNON tower, JBS and apartments';
  buildShopRow(group);
  buildHeroBillboard(group);
  buildJbsBillboard(group);
  buildApartment(group);
  buildPalm(group);
  return { group };
}

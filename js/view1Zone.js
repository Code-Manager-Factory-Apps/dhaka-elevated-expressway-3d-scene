import * as THREE from 'three';

// View 1 landmarks: single-storey market frontage, compact yellow light-box sign,
// ZUNON & main dark billboard tower, grounded JBS rooftop board, cream apartment block, and palm.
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
  const shopH = 4.35; // Single-storey roadside shop row matching Reference 1

  // Continuous, fully enclosed single-storey masonry shell, plinth, and flat roof slab.
  box(group, (left + right) / 2, shopH / 2, (front + back) / 2, right - left, shopH, front - back, plaster);
  box(group, -58.5, shopH + 0.12, -18.5, 25.8, 0.24, 7.55, concrete);
  box(group, -58.5, 0.18, -18.5, 25.3, 0.36, 7.25, concrete);
  box(group, -58.5, shopH - 0.15, -14.91, 25.3, 0.24, 0.2, creamDark);

  const bays = [-68.5, -63.5, -58.5, -53.5, -48.5];
  bays.forEach((x, i) => {
    // Ground-floor shop openings with recessed jambs and corrugated rolling shutters.
    const openingW = 3.75;
    box(group, x, 1.7, -14.91, openingW, 2.95, 0.08, shadow);
    box(group, x, 1.66, -14.81, openingW - 0.18, 2.62, 0.08, shutterMat);
    for (let k = 0; k < 12; k++) {
      box(group, x, 0.48 + k * 0.20, -14.75, openingW - 0.2, 0.035, 0.035, galvanized);
    }
    box(group, x - openingW / 2 - 0.09, 1.68, -14.76, 0.16, 2.98, 0.2, creamDark);
    box(group, x + openingW / 2 + 0.09, 1.68, -14.76, 0.16, 2.98, 0.2, creamDark);

    // Compact shopfront fascia board and striped projecting awning.
    box(group, x, 3.65, -14.77, 4.55, 0.62, 0.18, i % 2 ? awningGreen : awningRed);
    box(group, x, 3.12, -14.25, 4.55, 0.16, 1.12, i % 2 ? awningGreen : awningRed, -0.035);
    for (let s = 0; s < 5; s++) {
      box(group, x - 1.8 + s * 0.9, 3.105, -14.24, 0.12, 0.17, 1.08, s % 2 ? plaster : (i % 2 ? cream : mat(0xe2a58a)));
    }
  });

  // Low roof parapet, water tank, drain pipes, and articulated back elevation for 360° orbit.
  const parapetY = shopH + 0.45;
  box(group, -58.5, parapetY, -21.85, 25.2, 0.48, 0.26, creamDark);
  box(group, -71.25, parapetY, -18.5, 0.26, 0.48, 6.9, creamDark);
  box(group, -46.0, parapetY, -18.5, 0.26, 0.48, 6.9, creamDark);
  box(group, -58.5, parapetY, -15.12, 25.2, 0.48, 0.24, creamDark);
  box(group, -55.4, shopH + 0.95, -19.2, 1.45, 1.3, 1.45, mat(0x777f82));

  cylinderBetween(group, [-67.9, shopH + 0.15, -15.1], [-67.9, 0.25, -15.1], 0.09, 0.09, galvanized, 8);
  cylinderBetween(group, [-47.0, shopH + 0.15, -15.05], [-47.0, 0.25, -15.05], 0.08, 0.08, galvanized, 8);

  for (const x of bays) {
    box(group, x, 2.25, -22.06, 2.2, 1.65, 0.08, shadow);
    box(group, x, 2.25, -22.0, 1.94, 1.42, 0.06, glass);
    box(group, x, 2.25, -21.94, 0.07, 1.5, 0.05, galvanized);
  }
}

function buildHeroBillboard(group) {
  const black = mat(0x202426, 0.55, 0.22);
  const frame = mat(0x292d2f, 0.44, 0.72);
  const navy = mat(0x1b2840, 0.52, 0.18);

  // Steel support tower anchored directly onto the single-storey shop roof (y = 4.45 .. 13.75).
  const x0 = -70.6, x1 = -53.8, y0 = 4.45, y1 = 13.75, zFront = -15.85, zBack = -19.0;
  const cols = [x0, -66.8, -60.3, x1];
  for (const x of cols) {
    for (const z of [zFront, zBack]) {
      cylinderBetween(group, [x, y0, z], [x, y1, z], 0.125, 0.10, frame, 8);
      box(group, x, y0 + 0.1, z, 0.54, 0.2, 0.54, concrete);
    }
  }
  for (const y of [6.8, 9.8, 13.25]) {
    cylinderBetween(group, [x0, y, zFront], [x1, y, zFront], 0.075, 0.075, frame, 8);
    cylinderBetween(group, [x0, y, zBack], [x1, y, zBack], 0.075, 0.075, frame, 8);
    for (const x of cols) {
      cylinderBetween(group, [x, y, zFront], [x, y, zBack], 0.06, 0.06, frame, 8);
    }
  }
  for (let c = 0; c < cols.length - 1; c++) {
    const xa = cols[c], xb = cols[c + 1];
    cylinderBetween(group, [xa, 6.85, zBack], [xb, 9.75, zBack], 0.048, 0.048, galvanized, 6);
    cylinderBetween(group, [xb, 6.85, zBack], [xa, 9.75, zBack], 0.048, 0.048, galvanized, 6);
    cylinderBetween(group, [xa, 9.85, zBack], [xb, 13.2, zBack], 0.048, 0.048, galvanized, 6);
    cylinderBetween(group, [xb, 9.85, zBack], [xa, 13.2, zBack], 0.048, 0.048, galvanized, 6);
  }

  // 1. Left navy ZUNON sign panel (matching Reference 1 beside the wide dark board).
  const zunonX = -69.1, zunonY = 11.20, zunonW = 3.85, zunonH = 2.95;
  box(group, zunonX, zunonY, -15.54, zunonW, zunonH, 0.42, navy);
  const zunonFace = signTexture({
    width: 640,
    height: 480,
    background: '#1c2b46',
    draw(ctx, w, h) {
      ctx.strokeStyle = 'rgba(180,210,240,0.45)';
      ctx.lineWidth = 8;
      ctx.strokeRect(18, 18, w - 36, h - 36);
      ctx.fillStyle = '#dfe9f4';
      ctx.font = '900 132px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ZUNON', w / 2, h * 0.48, w * 0.86);
    },
  });
  addSignFace(group, zunonX, zunonY, -15.31, zunonW - 0.16, zunonH - 0.16, zunonFace);

  // 2. Main wide dark billboard with two compact red phone boxes in the upper band (matching Reference 1).
  const mainX = -60.35, mainY = 12.22, mainW = 13.3, mainH = 2.95;
  box(group, mainX, mainY, -15.53, mainW, mainH, 0.46, black);
  const mainFace = signTexture({
    width: 1400,
    height: 320,
    background: '#222628',
    draw(ctx, w, h) {
      ctx.strokeStyle = 'rgba(210,206,195,0.22)';
      ctx.lineWidth = 6;
      ctx.strokeRect(16, 14, w - 32, h - 28);
      // Subtle weathered matte sheen
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, 'rgba(255,255,255,0.04)');
      g.addColorStop(1, 'rgba(0,0,0,0.12)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
  });
  addSignFace(group, mainX, mainY, -15.28, mainW - 0.22, mainH - 0.2, mainFace);

  // Two compact red phone-number boxes mounted in the upper portion of the dark billboard.
  const phoneXs = [-63.1, -57.1];
  const phoneNumbers = ['01729-206816', '01622-347605'];
  for (let i = 0; i < 2; i++) {
    const px = phoneXs[i];
    const py = mainY + 0.72;
    box(group, px, py, -15.22, 3.25, 0.88, 0.16, mat(0xb42d27));
    const face = signTexture({
      width: 640,
      height: 180,
      background: '#b42d27',
      draw(ctx, w, h) {
        ctx.fillStyle = '#fff8ec';
        ctx.font = 'bold 78px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(phoneNumbers[i], w / 2, h / 2 + 2, w * 0.92);
      },
    });
    addSignFace(group, px, py, -15.13, 3.12, 0.78, face);
  }

  // 3. Compact two-line yellow light-box sign positioned below the left side of the dark board
  //    and cleanly above the foreground rail sightline from View 1.
  const yellowX = -63.6, yellowY = 9.82, yellowW = 5.8, yellowH = 1.82;
  box(group, yellowX, yellowY, -15.32, yellowW, yellowH, 0.34, mat(0xeec028));
  const yellowFace = signTexture({
    width: 1024,
    height: 360,
    background: '#f1c62f',
    draw(ctx, w, h) {
      ctx.strokeStyle = '#24221a';
      ctx.lineWidth = 10;
      ctx.strokeRect(12, 12, w - 24, h - 24);

      ctx.fillStyle = '#151718';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Exact requested two-line wording with crisp spacing and high legibility
      ctx.font = '900 108px Arial, Helvetica, sans-serif';
      ctx.fillText('FOR LIGHT BOX', w / 2, h * 0.32, w * 0.90);

      // Subtle divider hairline
      ctx.fillStyle = 'rgba(21,23,24,0.28)';
      ctx.fillRect(w * 0.14, h * 0.51, w * 0.72, 4);

      ctx.fillStyle = '#151718';
      ctx.font = '900 94px Arial, Helvetica, sans-serif';
      ctx.fillText('CALL-01719-687061', w / 2, h * 0.73, w * 0.92);
    },
  });
  addSignFace(group, yellowX, yellowY, -15.135, yellowW - 0.12, yellowH - 0.12, yellowFace);

  // Subtle grey/white adjacent shop mezzanine sign panel to the right of the yellow box (as in Reference 1).
  box(group, -57.1, 9.78, -15.36, 6.2, 1.72, 0.28, creamDark);
  box(group, -57.1, 9.78, -15.20, 5.7, 1.18, 0.08, glass);
  for (let k = -2; k <= 2; k++) {
    box(group, -57.1 + k * 1.12, 9.78, -15.14, 0.07, 1.24, 0.06, galvanized);
  }

  // Rear maintenance walkway and service ladder anchored to shop roof.
  box(group, -62.2, 4.78, -18.6, 17.2, 0.16, 3.6, steel);
  cylinderBetween(group, [-53.3, 4.6, -19.0], [-53.3, 13.0, -19.0], 0.045, 0.045, galvanized, 6);
  for (let y = 5.0; y < 12.8; y += 0.52) {
    cylinderBetween(group, [-53.3, y, -19.0], [-52.8, y, -19.0], 0.025, 0.025, galvanized, 5);
  }
}

function buildJbsBillboard(group) {
  const x = -48.8, z = -20.5;
  const support = mat(0x303638, 0.48, 0.66);
  // Tilted rooftop board with full A-frame tower legs grounded down to the shop roof (y = 4.45).
  const tilt = -0.10;
  const boardY = 15.3;
  box(group, x, boardY, z, 8.2, 3.8, 0.42, support, tilt);
  const jbs = signTexture({
    width: 1100,
    height: 500,
    background: '#f4eee3',
    draw(ctx, w, h) {
      ctx.fillStyle = '#b52026';
      ctx.fillRect(36, 34, w - 72, h - 68);
      ctx.fillStyle = '#fff9ee';
      ctx.font = 'italic 900 300px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('JBS', w / 2, h / 2 + 12);
      ctx.fillStyle = '#efc34a';
      ctx.fillRect(105, h - 115, w - 210, 14);
    },
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(7.9, 3.5), jbs);
  face.position.set(x, boardY, z + 0.25);
  face.rotation.z = tilt;
  face.castShadow = false;
  group.add(face);

  // Full grounded tower columns from shop roof (y = 4.45) up to top of board (y = 17.2).
  const baseY = 4.45;
  const topY = 17.2;
  for (const xx of [x - 3.5, x + 3.5]) {
    cylinderBetween(group, [xx, baseY, z - 1.2], [xx, topY, z - 1.2], 0.11, 0.08, support, 8);
    cylinderBetween(group, [xx, baseY, z + 0.9], [xx, topY - 0.2, z + 0.9], 0.11, 0.08, support, 8);
    box(group, xx, baseY + 0.1, z - 1.2, 0.48, 0.2, 0.48, concrete);
    box(group, xx, baseY + 0.1, z + 0.9, 0.48, 0.2, 0.48, concrete);
    for (const [ya, yb] of [[baseY + 0.3, 8.6], [8.6, 12.8], [12.8, topY - 0.3]]) {
      cylinderBetween(group, [xx, ya, z - 1.15], [xx, yb, z + 0.85], 0.045, 0.045, galvanized, 6);
      cylinderBetween(group, [xx, yb, z - 1.15], [xx, ya, z + 0.85], 0.045, 0.045, galvanized, 6);
    }
  }
  for (const yy of [8.6, 12.8]) {
    cylinderBetween(group, [x - 3.5, yy, z - 1.2], [x + 3.5, yy, z - 1.2], 0.075, 0.075, support, 8);
    cylinderBetween(group, [x - 3.5, yy, z + 0.9], [x + 3.5, yy, z + 0.9], 0.075, 0.075, support, 8);
  }
}

function buildApartment(group) {
  const x = -35, z = -16, w = 13.8, d = 10.5, floors = 5, floorH = 3.12;
  const totalH = floors * floorH;
  const frontZ = z + d / 2; // +Z street-facing front elevation visible from View 1

  // Solid cream masonry block with front and side returns, flat roof and parapet.
  box(group, x, totalH / 2, z, w, totalH, d, cream);
  box(group, x, totalH + 0.13, z, w + 0.38, 0.26, d + 0.38, creamDark);
  box(group, x, totalH + 0.78, frontZ - 0.14, w + 0.3, 1.05, 0.24, creamDark);
  box(group, x, totalH + 0.78, z - d / 2 + 0.14, w + 0.3, 1.05, 0.24, creamDark);
  box(group, x - w / 2 + 0.12, totalH + 0.78, z, 0.24, 1.05, d, creamDark);
  box(group, x + w / 2 - 0.12, totalH + 0.78, z, 0.24, 1.05, d, creamDark);

  // Projecting floor bands and vertical corner pilasters on street-facing +Z facade.
  for (let f = 1; f < floors; f++) {
    box(group, x, f * floorH, frontZ + 0.11, w + 0.26, 0.18, 0.28, plaster);
  }
  for (const xx of [x - w / 2 + 0.28, x + w / 2 - 0.28]) {
    box(group, xx, totalH / 2, frontZ + 0.12, 0.32, totalH, 0.3, creamDark);
  }

  const centers = [x - 4.45, x - 0.05, x + 4.35];
  for (let f = 0; f < floors; f++) {
    const base = f * floorH;
    centers.forEach((cx, i) => {
      const balcony = i !== 1 || f % 2 === 0;
      const y = base + 1.78;
      // Door/window recess, glazing, divided sash and projecting balcony on +Z face.
      box(group, cx, y, frontZ + 0.045, 2.2, 2.25, 0.1, shadow);
      box(group, cx, y, frontZ + 0.11, 1.92, 1.98, 0.08, glass);
      box(group, cx, y, frontZ + 0.19, 0.08, 2.08, 0.07, creamDark);
      box(group, cx, y, frontZ + 0.19, 1.98, 0.08, 0.07, creamDark);
      for (let q = -1; q <= 1; q++) {
        box(group, cx + q * 0.43, y, frontZ + 0.23, 0.045, 1.98, 0.05, galvanized);
      }
      if (balcony) {
        box(group, cx, base + 0.29, frontZ + 0.72, 3.18, 0.2, 1.35, creamDark);
        box(group, cx, base + 1.0, frontZ + 1.32, 3.05, 0.09, 0.08, galvanized);
        for (let k = 0; k <= 8; k++) {
          box(group, cx - 1.44 + k * 0.36, base + 0.67, frontZ + 1.32, 0.035, 0.72, 0.045, galvanized);
        }
        box(group, cx, base + 1.03, frontZ + 0.68, 3.18, 0.12, 1.3, cream);
      }
    });

    // Paired side windows on both -X (visible from View 1) and +X elevations.
    for (const side of [-1, 1]) {
      const sx = x + side * (w / 2);
      for (const zz of [z - 2.8, z + 2.8]) {
        box(group, sx + side * 0.055, base + 1.72, zz, 0.1, 1.9, 1.8, shadow);
        box(group, sx + side * 0.12, base + 1.72, zz, 0.07, 1.62, 1.55, glass);
        for (let q = -1; q <= 1; q++) {
          box(group, sx + side * 0.18, base + 1.72, zz + q * 0.42, 0.045, 1.7, 0.045, galvanized);
        }
      }
    }
  }

  // Wall-mounted AC condenser units on front +Z face.
  for (let f = 1; f < 5; f++) {
    for (const cx of [x - 5.75, x + 5.75]) {
      const yy = f * floorH + 0.85;
      box(group, cx, yy, frontZ + 0.28, 1.0, 0.67, 0.5, mat(0xebe8de));
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.035, 10), galvanized);
      fan.rotation.x = Math.PI / 2;
      fan.position.set(cx, yy, frontZ + 0.55);
      group.add(fan);
    }
  }

  // Rooftop service hut, exposed rebar rods, antenna masts, water tank and ladder.
  box(group, x + 1.3, totalH + 1.55, z + 1.25, 4.2, 2.35, 4.1, plaster);
  box(group, x + 1.3, totalH + 2.78, z + 1.25, 4.45, 0.18, 4.35, creamDark);
  for (let k = 0; k < 12; k++) {
    const xx = x - w / 2 + 0.45 + k * 0.62;
    const hh = 0.48 + (k % 4) * 0.16;
    cylinderBetween(group, [xx, totalH + 0.12, frontZ - 0.5], [xx + (k % 2 ? 0.04 : -0.03), totalH + hh, frontZ - 0.5], 0.023, 0.018, rust, 5);
  }
  for (const [xx, zz, height] of [[x - 5.4, z + 3.3, 4.6], [x - 3.0, z - 2.7, 3.4], [x + 4.3, z + 3.1, 5.2]]) {
    cylinderBetween(group, [xx, totalH + 0.2, zz], [xx, totalH + height, zz], 0.035, 0.022, galvanized, 6);
    for (const yy of [totalH + height * 0.45, totalH + height * 0.73]) {
      cylinderBetween(group, [xx - 0.42, yy, zz], [xx + 0.42, yy, zz], 0.018, 0.018, steel, 5);
    }
  }
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.7, 14), mat(0x8d9996));
  tank.position.set(x - 4.7, totalH + 1.0, z - 2.8);
  tank.castShadow = true;
  group.add(tank);
}

function palmLeaf(group, origin, azimuth, length, green, droop = 1.5) {
  const dir = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
  const points = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    points.push([
      origin[0] + dir.x * length * t,
      origin[1] + 1.4 * Math.sin(Math.PI * t * 0.72) - droop * t * t,
      origin[2] + dir.z * length * t,
    ]);
  }
  tube(group, points, 0.045, mat(0x90764a), 5);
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
  for (let i = 0; i < 11; i++) {
    const y0 = i * 0.72;
    cylinderBetween(group, [x + y0 * 0.018, y0, z], [x + (y0 + 0.72) * 0.018, y0 + 0.72, z], 0.38 - i * 0.019, 0.36 - i * 0.019, trunk, 10);
    if (i > 0) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35 - i * 0.02, 0.035, 5, 10), mat(0x9a7954));
      ring.position.set(x + y0 * 0.018, y0, z);
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
    }
  }
  const crown = [x + 0.14, 7.92, z];
  for (let i = 0; i < 13; i++) {
    palmLeaf(group, crown, i * Math.PI * 2 / 13, 4.1 + (i % 3) * 0.35, mat(i % 3 ? 0x35633e : 0x47754a), 1.75 + (i % 2) * 0.3);
  }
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

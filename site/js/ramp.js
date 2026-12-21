import * as THREE from 'three';
import { WORLD, PALETTE, sampleRampFrame } from './config.js';
import {
  createAsphaltTexture,
  createConcreteTexture,
  createHazardBarrierTexture,
  createRoadHatchTexture,
  createTrafficDrumTexture,
} from './textures.js';

const START_X = -220;
const END_X = 210;
const DECK_Y = WORLD.rampDeckY;
const DECK_BOTTOM = DECK_Y - WORLD.rampThick;
const clamp = THREE.MathUtils.clamp;

function makeMaterial(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...options });
}

function framePoint(x, lateral = 0, y = DECK_Y) {
  const f = sampleRampFrame(x);
  return new THREE.Vector3(f.outer[0] + f.inwardNormal[0] * lateral, y,
    f.outer[2] + f.inwardNormal[2] * lateral);
}

function makeStripGeometry(x0, x1, lateral0, lateral1, yTop, yBottom, steps = 430) {
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = THREE.MathUtils.lerp(x0, x1, u);
    for (const [lat, y] of [[lateral0, yTop], [lateral1, yTop], [lateral0, yBottom], [lateral1, yBottom]]) {
      const p = framePoint(x, lat, y);
      positions.push(p.x, p.y, p.z);
      uvs.push(u * (x1 - x0), lat);
    }
    if (i < steps) {
      const a = i * 4;
      // top, bottom, outside edge and inside edge, each split into two triangles
      indices.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
      indices.push(a + 2, a + 6, a + 3, a + 3, a + 6, a + 7);
      indices.push(a, a + 4, a + 2, a + 2, a + 4, a + 6);
      indices.push(a + 1, a + 3, a + 5, a + 3, a + 7, a + 5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function buildDeck(group) {
  const widthAt = x => sampleRampFrame(x).width;
  const sections = 430;
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= sections; i++) {
    const x = THREE.MathUtils.lerp(START_X, END_X, i / sections);
    const f = sampleRampFrame(x);
    for (const [side, y] of [[0, DECK_Y], [1, DECK_Y], [0, DECK_BOTTOM], [1, DECK_BOTTOM]]) {
      const lateral = side ? widthAt(x) : 0;
      positions.push(f.outer[0] + f.inwardNormal[0] * lateral, y,
        f.outer[2] + f.inwardNormal[2] * lateral);
      uvs.push(i, side ? 1 : 0);
    }
    if (i < sections) {
      const a = i * 4;
      indices.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
      indices.push(a + 2, a + 6, a + 3, a + 3, a + 6, a + 7);
      indices.push(a, a + 4, a + 2, a + 2, a + 4, a + 6);
      indices.push(a + 1, a + 3, a + 5, a + 3, a + 7, a + 5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const asphalt = createAsphaltTexture(32, 12);
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.colorSpace = THREE.SRGBColorSpace;
  const deckMat = makeMaterial(PALETTE.asphalt, { map: asphalt, roughness: 0.97 });
  const deck = new THREE.Mesh(g, deckMat);
  deck.name = 'Curved 430m asphalt box deck';
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // Solid closed end faces at both ends of the long box section.
  const concreteMap = createConcreteTexture(12, 3);
  concreteMap.wrapS = concreteMap.wrapT = THREE.RepeatWrapping;
  concreteMap.colorSpace = THREE.SRGBColorSpace;
  const endMat = makeMaterial(PALETTE.concrete, { map: concreteMap });
  for (const x of [START_X, END_X]) {
    const f = sampleRampFrame(x);
    const w = f.width;
    const shape = new THREE.Shape();
    shape.moveTo(0, DECK_BOTTOM);
    shape.lineTo(w, DECK_BOTTOM);
    shape.lineTo(w, DECK_Y);
    shape.lineTo(0, DECK_Y);
    shape.closePath();
    const geom = new THREE.ShapeGeometry(shape);
    const face = new THREE.Mesh(geom, endMat);
    face.position.set(f.outer[0], 0, f.outer[2]);
    face.rotation.y = Math.atan2(-f.inwardNormal[2], f.inwardNormal[0]);
    face.castShadow = face.receiveShadow = true;
    group.add(face);
  }
}

function buildPiers(group) {
  const concrete = createConcreteTexture(2.5, 5);
  concrete.wrapS = concrete.wrapT = THREE.RepeatWrapping;
  concrete.colorSpace = THREE.SRGBColorSpace;
  const mat = makeMaterial(PALETTE.concrete, { map: concrete, roughness: 1 });
  const footMat = makeMaterial(0x85837d, { map: concrete });
  for (let x = -210; x <= 205; x += 24) {
    const f = sampleRampFrame(x);
    const center = framePoint(x, f.width * 0.51, DECK_BOTTOM);
    const h = Math.max(2.1, DECK_BOTTOM - WORLD.groundY);
    // Broad, sloped hammerhead cap makes the support visibly meet the box deck.
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.56, 1.05, 6), mat);
    cap.position.set(center.x, DECK_BOTTOM - 0.52, center.z);
    cap.rotation.y = Math.PI / 6;
    cap.castShadow = cap.receiveShadow = true;
    group.add(cap);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.64, h - 0.9, 6), mat);
    shaft.position.set(center.x, WORLD.groundY + (h - 0.9) / 2, center.z);
    shaft.rotation.y = Math.PI / 6;
    shaft.castShadow = shaft.receiveShadow = true;
    group.add(shaft);
    const footing = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.42, 1.8), footMat);
    footing.position.set(center.x, 0.21, center.z);
    footing.castShadow = footing.receiveShadow = true;
    group.add(footing);
  }
}

function makeSteppedBarrierGeometry() {
  // Cross section from the outer toe, over the sloped Jersey face and crown,
  // down the inner shoulder. It stays one closed, solid piece around the curve.
  const profile = [
    [0.00, 0.00], [0.035, 0.20], [0.105, 0.34], [0.105, 0.72],
    [0.165, 0.95], [0.455, 0.95], [0.485, 0.76], [0.565, 0.47],
    [0.62, 0.32], [0.62, 0.00],
  ];
  const count = 860;
  const vertices = [], uvs = [], indices = [];
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const x = THREE.MathUtils.lerp(START_X, END_X, u);
    for (let j = 0; j < profile.length; j++) {
      const [lat, rise] = profile[j];
      const p = framePoint(x, 0.10 + lat, DECK_Y + rise);
      vertices.push(p.x, p.y, p.z);
      uvs.push(u * 430, rise);
    }
    if (i < count) {
      for (let j = 0; j < profile.length; j++) {
        const k = (j + 1) % profile.length;
        const a = i * profile.length + j;
        const b = i * profile.length + k;
        indices.push(a, b, a + profile.length, b, b + profile.length, a + profile.length);
      }
    }
  }
  // Close the two exposed ends with the Jersey cross section.
  const endBase = (count + 1) * profile.length;
  const startCenter = framePoint(START_X, 0.41, DECK_Y + 0.45);
  const endCenter = framePoint(END_X, 0.41, DECK_Y + 0.45);
  vertices.push(startCenter.x, startCenter.y, startCenter.z, endCenter.x, endCenter.y, endCenter.z);
  uvs.push(0, 0, 430, 0);
  const startIdx = endBase, endIdx = endBase + 1;
  for (let j = 0; j < profile.length; j++) {
    const k = (j + 1) % profile.length;
    indices.push(startIdx, k, j);
    const a = count * profile.length + j;
    const b = count * profile.length + k;
    indices.push(endIdx, a, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function buildBarrier(group) {
  const edgeOffset = 0.10;
  const geo = makeSteppedBarrierGeometry();
  const texture = createHazardBarrierTexture();
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(430 / 2.8, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  const hazard = makeMaterial(PALETTE.hazardYellow, { map: texture, roughness: 1 });
  const barrier = new THREE.Mesh(geo, hazard);
  barrier.name = 'Weathered Jersey hazard barrier';
  barrier.castShadow = barrier.receiveShadow = true;
  group.add(barrier);

  // Segmented diagonal paint overlays ensure the chevrons remain crisp in all views.
  const stripeMat = makeMaterial(PALETTE.hazardBlack, { roughness: 0.95, side: THREE.DoubleSide });
  const yellowWear = makeMaterial(0xe0b634, { roughness: 1, side: THREE.DoubleSide });
  const pitch = 1.05;
  for (let x = START_X - 1; x < END_X; x += pitch) {
    const xa = Math.max(START_X, x);
    const xb = Math.min(END_X, x + 0.47);
    if (xb - xa < 0.1) continue;
    // Both traffic and outside faces carry the same oblique, worn chevrons.
    for (const side of ['outer', 'inner']) {
      const verts = [];
      const y0 = DECK_Y + 0.12;
      const y1 = DECK_Y + WORLD.barrierH - 0.12;
      for (const [xx, yy] of [[xa, y0], [xb, y0], [xb + 0.32, y1], [xa + 0.32, y1]]) {
        const rise = yy - DECK_Y;
        const lateral = side === 'outer' ? edgeOffset + 0.02 + 0.14 * rise : edgeOffset + 0.60 - 0.18 * rise;
        const p = framePoint(clamp(xx, START_X, END_X), lateral, yy);
        verts.push(p.x, p.y, p.z);
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      sg.setIndex([0, 1, 2, 0, 2, 3]);
      sg.computeVertexNormals();
      const stripe = new THREE.Mesh(sg, stripeMat);
      stripe.castShadow = false;
      group.add(stripe);
    }
    // Sparse faded ochre scuffs and chipped paint at the stripe edges.
    if (Math.round((x - START_X) / pitch) % 4 === 1) {
      const p = framePoint(xa + 0.08, za - 0.012, DECK_Y + 0.20);
      const chip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.012), yellowWear);
      chip.position.copy(p);
      group.add(chip);
    }
  }

  // Bare concrete repair patch around x=-73.
  const patchGeom = makeStripGeometry(-75.1, -70.8, edgeOffset + 0.018, edgeOffset + 0.06,
    DECK_Y + 0.90, DECK_Y + 0.05, 8);
  const patchMat = makeMaterial(0x8e8d87, { roughness: 1, map: createConcreteTexture(2, 1) });
  const patch = new THREE.Mesh(patchGeom, patchMat);
  patch.name = 'Bare concrete barrier repair';
  group.add(patch);

  // Expansion joint: dark resilient seal plus thin steel edge plates across the barrier.
  const jointX = 33;
  const jointA = makeStripGeometry(jointX - 0.08, jointX + 0.08, edgeOffset - 0.015,
    edgeOffset + 0.64, DECK_Y + WORLD.barrierH + 0.012, DECK_Y - 0.015, 1);
  const joint = new THREE.Mesh(jointA, makeMaterial(0x262727, { roughness: 0.9 }));
  joint.name = 'Expansion joint at x=33';
  group.add(joint);
  const jointLineGeo = makeStripGeometry(jointX - 0.055, jointX + 0.055, 0.02,
    sampleRampFrame(jointX).width - 0.02, DECK_Y + 0.014, DECK_Y + 0.004, 2);
  const jointLine = new THREE.Mesh(jointLineGeo, makeMaterial(0x1d1e20));
  jointLine.name = 'Full width asphalt expansion seal';
  group.add(jointLine);
}

function makeTubeBetween(a, b, radius, material, group, radial = 8) {
  const delta = new THREE.Vector3().subVectors(b, a);
  const length = delta.length();
  if (length < 0.015) return;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, radial, 1), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  mesh.castShadow = true;
  group.add(mesh);
}

function buildRail(group) {
  const edge = 0.12;
  const red = makeMaterial(PALETTE.railRed, { metalness: 0.12, roughness: 0.62 });
  const white = makeMaterial(PALETTE.railWhite, { metalness: 0.08, roughness: 0.67 });
  const postMat = makeMaterial(0xaaa79f, { metalness: 0.12, roughness: 0.82 });
  const railLevels = [WORLD.railY - 0.28, WORLD.railY];
  const postXs = [];
  for (let x = START_X; x <= END_X + 0.01; x += 2.6) postXs.push(Math.min(x, END_X));
  if (postXs[postXs.length - 1] < END_X - 0.4) postXs.push(END_X);

  for (const x of postXs) {
    const base = framePoint(x, edge + 0.16, DECK_Y + WORLD.barrierH - 0.01);
    const top = framePoint(x, edge + 0.16, WORLD.railY - 0.025);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.11, top.y - base.y, 8), postMat);
    post.position.copy(base).add(top).multiplyScalar(0.5);
    post.castShadow = true;
    group.add(post);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.10, 0.42), postMat);
    foot.position.copy(base);
    foot.position.y -= 0.04;
    group.add(foot);
  }

  // Continuous paired steel tubes, painted in alternating 1.3m red and white bays.
  for (let level = 0; level < railLevels.length; level++) {
    const y = railLevels[level];
    for (let x = START_X; x < END_X - 0.005; x += 0.34) {
      const endX = Math.min(x + 0.34, END_X);
      const color = (Math.floor((x - START_X) / 1.30) % 2 === 0) ? red : white;
      const p0 = framePoint(x, edge + 0.16, y);
      const p1 = framePoint(endX, edge + 0.16, y);
      makeTubeBetween(p0, p1, 0.045, color, group, 8);
    }
  }
}

function addPolygon(group, points, material, name) {
  const geometry = new THREE.BufferGeometry();
  const pos = [];
  for (const p of points) pos.push(p.x, p.y, p.z);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const idx = [];
  for (let i = 1; i < points.length - 1; i++) idx.push(0, i, i + 1);
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function buildGoreHatching(group) {
  const hatchTexture = createRoadHatchTexture();
  hatchTexture.colorSpace = THREE.SRGBColorSpace;
  const white = makeMaterial(0xe3e1d8, { map: hatchTexture, roughness: 1, transparent: true, opacity: 0.84, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  // Worn diagonal gore on the outside lane, in the widened curve from x=18 to x=44.
  const edgeLateral = 0.72;
  const span = 5.2;
  const stripeW = 0.25;
  for (let x = 18.6; x <= 38.2; x += 1.38) {
    const pts = [
      framePoint(x, edgeLateral, DECK_Y + 0.012),
      framePoint(x + stripeW, edgeLateral, DECK_Y + 0.012),
      framePoint(x + span + stripeW, edgeLateral + span, DECK_Y + 0.012),
      framePoint(x + span, edgeLateral + span, DECK_Y + 0.012),
    ];
    const stripe = addPolygon(group, pts, white, 'Worn diagonal gore hatch');
    // Broken ends and thin gaps create the chipped, faded road-paint appearance.
    if (Math.round(x * 10) % 3 === 0) stripe.material = white;
  }
  // Two subtle boundary fragments frame the gore without forming a solid block.
  const faded = makeMaterial(0xc9c8c0, { roughness: 1, transparent: true, opacity: 0.48, side: THREE.DoubleSide });
  for (const lat of [0.55, 6.05]) {
    for (let x = 19; x < 44; x += 5.2) {
      addPolygon(group, [framePoint(x, lat, DECK_Y + 0.014), framePoint(x + 2.1, lat, DECK_Y + 0.014),
        framePoint(x + 2.1, lat + 0.12, DECK_Y + 0.014), framePoint(x, lat + 0.12, DECK_Y + 0.014)], faded,
      'Faded gore boundary paint');
    }
  }
}

function buildTrafficDrum(group) {
  const texture = createTrafficDrumTexture();
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  const mat = makeMaterial(PALETTE.drumOrange, { map: texture, roughness: 0.83 });
  const x = 30.8, z = 2.2;
  const h = 0.92;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, h, 20, 1, false), mat);
  drum.position.set(x, DECK_Y + h / 2 + 0.025, z);
  drum.castShadow = drum.receiveShadow = true;
  drum.name = 'Orange and white striped traffic drum';
  group.add(drum);
  const dark = makeMaterial(0x27292a, { roughness: 0.87 });
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 20), dark);
  foot.position.set(x, DECK_Y + 0.04, z);
  foot.castShadow = true;
  group.add(foot);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.07, 20), makeMaterial(0xe6e1d4));
  top.position.set(x, DECK_Y + h + 0.06, z);
  group.add(top);
  for (const y of [DECK_Y + 0.19, DECK_Y + 0.75]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(y < DECK_Y + 0.4 ? 0.397 : 0.333, 0.035, 6, 24),
      makeMaterial(0xf0eee6, { roughness: 0.84 }));
    band.rotation.x = Math.PI / 2;
    band.position.set(x, y, z);
    band.scale.set(1, 1, 0.97);
    band.castShadow = true;
    group.add(band);
  }
  const reflector = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.045, 16), makeMaterial(0xfff0a8, { emissive: 0x3e2e0a }));
  reflector.rotation.x = Math.PI / 2;
  reflector.position.set(x, DECK_Y + 0.50, z + 0.34);
  group.add(reflector);
}

export function buildRamp() {
  const group = new THREE.Group();
  group.name = 'Curved elevated ramp';
  buildDeck(group);
  buildPiers(group);
  buildBarrier(group);
  buildRail(group);
  buildGoreHatching(group);
  buildTrafficDrum(group);
  return { group, update() {} };
}

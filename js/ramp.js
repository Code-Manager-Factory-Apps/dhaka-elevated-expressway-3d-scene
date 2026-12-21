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

function makeMaterial(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...options });
}

function framePoint(x, lateral = 0, y = DECK_Y) {
  const f = sampleRampFrame(x);
  return new THREE.Vector3(
    f.outer[0] + f.inwardNormal[0] * lateral,
    y,
    f.outer[2] + f.inwardNormal[2] * lateral
  );
}

/** Merges an array of indexed/non-indexed BufferGeometries sharing the same material. */
function mergeSimpleGeometries(geometries) {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geometries) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geometries) {
    const pos = g.attributes.position;
    if (!g.attributes.normal) g.computeVertexNormals();
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const count = pos.count;

    positions.set(pos.array, vOffset * 3);
    normals.set(norm.array, vOffset * 3);
    if (uv) {
      uvs.set(uv.array, vOffset * 2);
    }
    if (g.index) {
      const idx = g.index.array;
      for (let i = 0; i < idx.length; i++) {
        indices[iOffset + i] = idx[i] + vOffset;
      }
      iOffset += idx.length;
    } else {
      for (let i = 0; i < count; i++) {
        indices[iOffset + i] = vOffset + i;
      }
      iOffset += count;
    }
    vOffset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

function makeStripGeometry(x0, x1, lateral0, lateral1, yTop, yBottom, steps = 430, tileMeters = 4.0) {
  const positions = [], uvs = [], indices = [];
  let arcDist = 0;
  let prevRef = null;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = THREE.MathUtils.lerp(x0, x1, u);
    const ref = framePoint(x, lateral0, yTop);
    if (prevRef) arcDist += ref.distanceTo(prevRef);
    prevRef = ref;

    for (const [lat, y] of [[lateral0, yTop], [lateral1, yTop], [lateral0, yBottom], [lateral1, yBottom]]) {
      const p = framePoint(x, lat, y);
      positions.push(p.x, p.y, p.z);
      uvs.push(arcDist / tileMeters, (lat - lateral0 + (yTop - y)) / tileMeters);
    }
    if (i < steps) {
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
  return g;
}

function buildDeck(group) {
  const sections = 240;
  const tileMeters = 8.0; // 1 asphalt texture tile = 8m x 8m in world units
  const positions = [], uvs = [], indices = [];
  let arcDist = 0;
  let prevOuter = null;

  for (let i = 0; i <= sections; i++) {
    const x = THREE.MathUtils.lerp(START_X, END_X, i / sections);
    const f = sampleRampFrame(x);
    const outerVec = new THREE.Vector3(f.outer[0], DECK_Y, f.outer[2]);
    if (prevOuter) arcDist += outerVec.distanceTo(prevOuter);
    prevOuter = outerVec;

    const w = f.width;
    for (const [side, y] of [[0, DECK_Y], [1, DECK_Y], [0, DECK_BOTTOM], [1, DECK_BOTTOM]]) {
      const lateral = side ? w : 0;
      positions.push(
        f.outer[0] + f.inwardNormal[0] * lateral,
        y,
        f.outer[2] + f.inwardNormal[2] * lateral
      );
      uvs.push(arcDist / tileMeters, lateral / tileMeters);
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

  // Normalized world-scale UVs (1 tile = 8m), so texture repeat stays 1x1
  const asphalt = createAsphaltTexture(1, 1);
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.colorSpace = THREE.SRGBColorSpace;
  const deckMat = makeMaterial(PALETTE.asphalt, { map: asphalt, roughness: 0.97 });
  const deck = new THREE.Mesh(g, deckMat);
  deck.name = 'Curved 430m asphalt box deck';
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // Solid closed end faces at both ends of the long box section.
  const concreteMap = createConcreteTexture(2, 1);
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

  const capShaftGeos = [];
  const footGeos = [];
  for (let x = -210; x <= 205; x += 24) {
    const f = sampleRampFrame(x);
    const center = framePoint(x, f.width * 0.51, DECK_BOTTOM);
    const h = Math.max(2.1, DECK_BOTTOM - WORLD.groundY);

    const cap = new THREE.CylinderGeometry(0.82, 0.56, 1.05, 6);
    cap.rotateY(Math.PI / 6);
    cap.translate(center.x, DECK_BOTTOM - 0.52, center.z);
    capShaftGeos.push(cap);

    const shaft = new THREE.CylinderGeometry(0.48, 0.64, h - 0.9, 6);
    shaft.rotateY(Math.PI / 6);
    shaft.translate(center.x, WORLD.groundY + (h - 0.9) / 2, center.z);
    capShaftGeos.push(shaft);

    const footing = new THREE.BoxGeometry(1.8, 0.42, 1.8);
    footing.translate(center.x, 0.21, center.z);
    footGeos.push(footing);
  }

  const pierMesh = new THREE.Mesh(mergeSimpleGeometries(capShaftGeos), mat);
  pierMesh.name = 'Ramp support piers';
  pierMesh.castShadow = pierMesh.receiveShadow = true;
  group.add(pierMesh);

  const footMesh = new THREE.Mesh(mergeSimpleGeometries(footGeos), footMat);
  footMesh.name = 'Ramp pier footings';
  footMesh.castShadow = footMesh.receiveShadow = true;
  group.add(footMesh);
}

function makeSteppedBarrierGeometry() {
  // Cross section from the outer toe, over the sloped Jersey face and crown,
  // down the inner shoulder. Stays one closed, solid piece around the curve.
  const profile = [
    [0.00, 0.00], [0.035, 0.20], [0.105, 0.34], [0.105, 0.72],
    [0.165, 0.95], [0.455, 0.95], [0.485, 0.76], [0.565, 0.47],
    [0.62, 0.32], [0.62, 0.00],
  ];
  const count = 320;
  // Each seamless tile of createHazardBarrierTexture has 4 chevron pairs.
  // 4.2m per tile gives ~1.05m per black/yellow pair along the curve.
  const tileLengthM = 4.2;
  const vertices = [], uvs = [], indices = [];
  let arcDist = 0;
  let prevRef = null;

  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const x = THREE.MathUtils.lerp(START_X, END_X, u);
    const ref = framePoint(x, 0.10, DECK_Y);
    if (prevRef) arcDist += ref.distanceTo(prevRef);
    prevRef = ref;

    const uCoord = arcDist / tileLengthM;
    for (let j = 0; j < profile.length; j++) {
      const [lat, rise] = profile[j];
      const p = framePoint(x, 0.10 + lat, DECK_Y + rise);
      vertices.push(p.x, p.y, p.z);
      uvs.push(uCoord, rise / WORLD.barrierH);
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
  uvs.push(0, 0.5, arcDist / tileLengthM, 0.5);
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
  // UVs are already scaled in world meters (4.2m per tile), so repeat stays 1x1
  const texture = createHazardBarrierTexture(1, 1);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  const hazard = makeMaterial(0xffffff, { map: texture, roughness: 0.96 });
  const barrier = new THREE.Mesh(geo, hazard);
  barrier.name = 'Weathered Jersey hazard barrier';
  barrier.castShadow = barrier.receiveShadow = true;
  group.add(barrier);

  // Bare concrete repair patch around x=-73 (visible in View 1 foreground).
  const patchGeom = makeStripGeometry(
    -75.1, -70.8,
    edgeOffset + 0.012, edgeOffset + 0.632,
    DECK_Y + 0.96, DECK_Y + 0.04,
    8, 3.0
  );
  const patchTex = createConcreteTexture(1, 1);
  patchTex.wrapS = patchTex.wrapT = THREE.RepeatWrapping;
  patchTex.colorSpace = THREE.SRGBColorSpace;
  const patchMat = makeMaterial(0x9a968c, { roughness: 1, map: patchTex });
  const patch = new THREE.Mesh(patchGeom, patchMat);
  patch.name = 'Bare concrete barrier repair';
  patch.castShadow = patch.receiveShadow = true;
  group.add(patch);

  // Expansion joint at x=33: dark resilient seal across the barrier and roadway.
  const jointX = 33;
  const jointA = makeStripGeometry(
    jointX - 0.08, jointX + 0.08,
    edgeOffset - 0.015, edgeOffset + 0.64,
    DECK_Y + WORLD.barrierH + 0.014, DECK_Y - 0.015,
    1, 1.0
  );
  const joint = new THREE.Mesh(jointA, makeMaterial(0x262727, { roughness: 0.9 }));
  joint.name = 'Expansion joint at x=33';
  group.add(joint);

  const jointLineGeo = makeStripGeometry(
    jointX - 0.055, jointX + 0.055,
    0.02, sampleRampFrame(jointX).width - 0.02,
    DECK_Y + 0.016, DECK_Y + 0.004,
    2, 2.0
  );
  const jointLine = new THREE.Mesh(jointLineGeo, makeMaterial(0x1d1e20));
  jointLine.name = 'Full width asphalt expansion seal';
  group.add(jointLine);
}

/** Procedural crisp alternating red/white striped texture for the continuous rail tubes. */
function createRailStripeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  // 1.30m red + 1.30m white = 2.60m period per UV unit
  ctx.fillStyle = `#${PALETTE.railRed.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = `#${PALETTE.railWhite.toString(16).padStart(6, '0')}`;
  ctx.fillRect(128, 0, 128, 32);
  // Subtle weathering along bottom of pipe
  const shade = ctx.createLinearGradient(0, 0, 0, 32);
  shade.addColorStop(0, 'rgba(255,255,255,0.08)');
  shade.addColorStop(0.75, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(30,28,24,0.18)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 256, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Builds one continuous smooth swept tube along the ramp curve with arc-length UVs. */
function makeCurvedRailTubeGeometry(lateral, y, radius, steps = 260, radial = 8, periodMeters = 2.6) {
  const positions = [], normals = [], uvs = [], indices = [];
  let arcDist = 0;
  let prevCenter = null;

  for (let i = 0; i <= steps; i++) {
    const x = THREE.MathUtils.lerp(START_X, END_X, i / steps);
    const f = sampleRampFrame(x);
    const center = new THREE.Vector3(
      f.outer[0] + f.inwardNormal[0] * lateral,
      y,
      f.outer[2] + f.inwardNormal[2] * lateral
    );
    if (prevCenter) arcDist += center.distanceTo(prevCenter);
    prevCenter = center;

    const nx = f.inwardNormal[0];
    const nz = f.inwardNormal[2];
    const uCoord = arcDist / periodMeters;

    for (let j = 0; j <= radial; j++) {
      const theta = (j / radial) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const vx = nx * cos;
      const vy = sin;
      const vz = nz * cos;
      positions.push(center.x + vx * radius, center.y + vy * radius, center.z + vz * radius);
      normals.push(vx, vy, vz);
      uvs.push(uCoord, j / radial);
    }

    if (i < steps) {
      const rowA = i * (radial + 1);
      const rowB = (i + 1) * (radial + 1);
      for (let j = 0; j < radial; j++) {
        indices.push(rowA + j, rowB + j, rowA + j + 1);
        indices.push(rowA + j + 1, rowB + j, rowB + j + 1);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

function buildRail(group) {
  const lateral = 0.12 + 0.16;
  const postMat = makeMaterial(0xaaa79f, { metalness: 0.12, roughness: 0.82 });
  const railLevels = [WORLD.railY - 0.28, WORLD.railY];

  // Batch all 167 rail posts and foot plates into a single merged draw call
  const postXs = [];
  for (let x = START_X; x <= END_X + 0.01; x += 2.6) postXs.push(Math.min(x, END_X));
  if (postXs[postXs.length - 1] < END_X - 0.4) postXs.push(END_X);

  const postGeos = [];
  for (const x of postXs) {
    const f = sampleRampFrame(x);
    const base = framePoint(x, lateral, DECK_Y + WORLD.barrierH - 0.01);
    const topY = WORLD.railY - 0.025;
    const h = topY - base.y;
    const yaw = Math.atan2(-f.tangent[2], f.tangent[0]);

    const post = new THREE.CylinderGeometry(0.052, 0.11, h, 8);
    post.translate(base.x, base.y + h * 0.5, base.z);
    postGeos.push(post);

    const foot = new THREE.BoxGeometry(0.30, 0.10, 0.42);
    foot.rotateY(yaw);
    foot.translate(base.x, base.y - 0.04, base.z);
    postGeos.push(foot);
  }

  const postsMesh = new THREE.Mesh(mergeSimpleGeometries(postGeos), postMat);
  postsMesh.name = 'Batched ramp rail posts';
  postsMesh.castShadow = true;
  postsMesh.receiveShadow = true;
  group.add(postsMesh);

  // Two continuous swept steel rail tubes painted in alternating 1.3m red/white bays
  const railTex = createRailStripeTexture();
  const railMat = makeMaterial(0xffffff, {
    map: railTex,
    metalness: 0.10,
    roughness: 0.64,
  });

  const railGeos = railLevels.map((y) => makeCurvedRailTubeGeometry(lateral, y, 0.045, 260, 8, 2.6));
  const railsMesh = new THREE.Mesh(mergeSimpleGeometries(railGeos), railMat);
  railsMesh.name = 'Continuous alternating red-white steel rails';
  railsMesh.castShadow = true;
  railsMesh.receiveShadow = true;
  group.add(railsMesh);
}

function makeQuadGeometry(points, uvCoords = [0, 0, 1, 0, 1, 1, 0, 1]) {
  const geometry = new THREE.BufferGeometry();
  const pos = [];
  for (const p of points) pos.push(p.x, p.y, p.z);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvCoords, 2));
  const idx = [];
  for (let i = 1; i < points.length - 1; i++) idx.push(0, i, i + 1);
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return geometry;
}

function buildGoreHatching(group) {
  // Continuous curved gore polygon strip with explicit world-scaled UVs
  // so createRoadHatchTexture renders worn diagonal road paint accurately.
  const hatchTexture = createRoadHatchTexture(1, 1);
  hatchTexture.wrapS = THREE.RepeatWrapping;
  hatchTexture.wrapT = THREE.ClampToEdgeWrapping;
  hatchTexture.colorSpace = THREE.SRGBColorSpace;
  const hatchMat = makeMaterial(0xeae8df, {
    map: hatchTexture,
    roughness: 0.96,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const x0 = 18.0;
  const x1 = 42.0;
  const lat0 = 0.72;
  const lat1 = 5.95;
  const steps = 28;
  const tileLengthM = 8.4; // 8 diagonal bars per 8.4m tile => ~1.05m spacing
  const positions = [], uvs = [], indices = [];
  let arcDist = 0;
  let prevP = null;

  for (let i = 0; i <= steps; i++) {
    const x = THREE.MathUtils.lerp(x0, x1, i / steps);
    const pA = framePoint(x, lat0, DECK_Y + 0.015);
    const pB = framePoint(x, lat1, DECK_Y + 0.015);
    if (prevP) arcDist += pA.distanceTo(prevP);
    prevP = pA;

    positions.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
    uvs.push(arcDist / tileLengthM, 0, arcDist / tileLengthM, 1);
    if (i < steps) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const hatchGeo = new THREE.BufferGeometry();
  hatchGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hatchGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hatchGeo.setIndex(indices);
  hatchGeo.computeVertexNormals();

  const hatchMesh = new THREE.Mesh(hatchGeo, hatchMat);
  hatchMesh.name = 'Worn diagonal gore hatching';
  hatchMesh.receiveShadow = true;
  group.add(hatchMesh);

  // Batched faded boundary paint dashes framing the gore with explicit quad UVs.
  const faded = makeMaterial(0xd5d4cc, {
    roughness: 1,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const dashGeos = [];
  for (const lat of [0.58, 6.05]) {
    for (let x = 18.5; x < 43.0; x += 4.6) {
      dashGeos.push(makeQuadGeometry([
        framePoint(x, lat, DECK_Y + 0.016),
        framePoint(x + 2.4, lat, DECK_Y + 0.016),
        framePoint(x + 2.4, lat + 0.14, DECK_Y + 0.016),
        framePoint(x, lat + 0.14, DECK_Y + 0.016),
      ]));
    }
  }
  const boundaryMesh = new THREE.Mesh(mergeSimpleGeometries(dashGeos), faded);
  boundaryMesh.name = 'Faded gore boundary paint';
  boundaryMesh.receiveShadow = true;
  group.add(boundaryMesh);
}

function buildTrafficDrum(group) {
  const texture = createTrafficDrumTexture();
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  const mat = makeMaterial(0xffffff, { map: texture, roughness: 0.83 });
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
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(y < DECK_Y + 0.4 ? 0.397 : 0.333, 0.035, 6, 24),
      makeMaterial(0xf0eee6, { roughness: 0.84 })
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(x, y, z);
    band.scale.set(1, 1, 0.97);
    band.castShadow = true;
    group.add(band);
  }
  const reflector = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.045, 16),
    makeMaterial(0xfff0a8, { emissive: 0x3e2e0a })
  );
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

import * as THREE from 'three';
import { PALETTE, WORLD, rampOuterZ } from './config.js';
import {
  createBillboardTexture,
  createConcreteTexture,
  createFacadeTexture,
} from './textures.js';

/**
 * Deterministic PRNG so the 360-degree Dhaka skyline layout is reproducible.
 */
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Creates a crisp, legible BSRM billboard canvas texture matching Reference 2.
 */
function createBsrmTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  // Weathered warm-silver / light-grey metal panel background
  const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bg.addColorStop(0, '#ceccc4');
  bg.addColorStop(0.55, '#bfbdb4');
  bg.addColorStop(1, '#a9a69d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle vertical panel seams
  ctx.strokeStyle = 'rgba(40, 42, 46, 0.16)';
  ctx.lineWidth = 2;
  for (let x = 128; x < canvas.width; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }

  // Border frame
  ctx.strokeStyle = '#3c3e42';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  // Iconic circular BSRM emblem on the left
  const cx = 185;
  const cy = canvas.height / 2;
  const r = 98;
  ctx.strokeStyle = '#272a2e';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Inner stylized steel-bar / winged arcs
  ctx.fillStyle = '#272a2e';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.68, Math.PI * 0.15, Math.PI * 0.85);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - r * 0.72, cy - 10);
  ctx.lineTo(cx + r * 0.72, cy - 42);
  ctx.lineTo(cx + r * 0.72, cy - 12);
  ctx.lineTo(cx - r * 0.72, cy + 20);
  ctx.closePath();
  ctx.fill();

  // Bold "BSRM" lettering
  ctx.fillStyle = '#1b1d20';
  ctx.font = '900 205px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('BSRM', 325, cy + 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Checks if a building footprint (cx, cz, w, d) stays clear of the elevated
 * ramp, crossing flyover, ground road at x=-82, and View 1 / View 2 hero lots.
 */
function isClearOfCorridors(cx, cz, w, d) {
  const halfW = w * 0.5 + 4.5;
  const halfD = d * 0.5 + 4.5;

  // Crossing flyover corridor: z in [-58, -38], x in [-245, 245]
  if (cx + halfW > -245 && cx - halfW < 245 && cz + halfD > -58 && cz - halfD < -38) {
    return false;
  }

  // Ground North-South road along x = -82, z in [-140, 40]
  if (cx + halfW > -94 && cx - halfW < -70 && cz + halfD > -140 && cz - halfD < 40) {
    return false;
  }

  // Ground East-West arterial road along z = -1.7, x in [-145, 135]
  if (cx + halfW > -148 && cx - halfW < 138 && cz + halfD > -10.5 && cz - halfD < 7.0) {
    return false;
  }

  // View 1 hero zone (shops, billboards, cream building, palm)
  if (cx + halfW > -79 && cx - halfW < -24 && cz + halfD > -30 && cz - halfD < -8) {
    return false;
  }

  // View 2 foreground/excavator lot under/south of flyover
  if (cx + halfW > 18 && cx - halfW < 84 && cz + halfD > -42 && cz - halfD < -20) {
    return false;
  }

  // Curved elevated ramp corridor
  if (cx + halfW > -225 && cx - halfW < 215) {
    const sampleX = Math.max(-220, Math.min(210, cx));
    const oz = rampOuterZ(sampleX);
    // Ramp spans roughly from oz - 3 to oz + 20 depending on curve
    if (cz + halfD > oz - 7 && cz - halfD < oz + 23) {
      return false;
    }
  }

  return true;
}

/**
 * Builds a detailed hero Dhaka mid-rise apartment block with projecting
 * balconies, AC units, rooftop parapet, stairhead room, water tanks, and antennas.
 */
function buildHeroApartment(group, opts) {
  const {
    x,
    z,
    w,
    d,
    floors,
    floorH = 3.2,
    baseColor,
    bandColor,
    cols = 4,
    balcony = true,
    rotY = 0,
    darkMat,
    concreteMat,
    tankMat,
    steelMat,
  } = opts;

  const h = floors * floorH;
  const bGroup = new THREE.Group();
  bGroup.position.set(x, WORLD.groundY, z);
  bGroup.rotation.y = rotY;

  const facadeTex = createFacadeTexture({
    baseColor,
    bandColor,
    rows: floors,
    cols,
    balcony,
    grime: 0.45,
  });
  const facadeMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: 0.86,
    metalness: 0.02,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.88,
    metalness: 0.02,
  });

  // Main solid volume
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    [facadeMat, facadeMat, concreteMat, concreteMat, facadeMat, facadeMat]
  );
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  bGroup.add(body);

  // Projecting concrete floor/balcony ledges on front (+Z) and back (-Z)
  if (balcony) {
    const slabGeo = new THREE.BoxGeometry(w + 0.35, 0.22, d + 0.7);
    const slabMat = new THREE.MeshStandardMaterial({
      color: bandColor ?? baseColor,
      roughness: 0.84,
      metalness: 0.03,
    });
    for (let f = 1; f <= floors; f++) {
      const slab = new THREE.Mesh(slabGeo, slabMat);
      slab.position.y = f * floorH;
      slab.castShadow = true;
      slab.receiveShadow = true;
      bGroup.add(slab);
    }

    // Balcony railing strips on front (+Z)
    const railGeo = new THREE.BoxGeometry(w * 0.82, 0.75, 0.1);
    for (let f = 1; f < floors; f++) {
      const rail = new THREE.Mesh(railGeo, darkMat);
      rail.position.set(0, f * floorH + 0.48, d * 0.5 + 0.28);
      bGroup.add(rail);
    }
  }

  // Rooftop parapet wall
  const parapetH = 0.85;
  const pThick = 0.25;
  const pFront = new THREE.Mesh(new THREE.BoxGeometry(w, parapetH, pThick), wallMat);
  pFront.position.set(0, h + parapetH * 0.5, d * 0.5 - pThick * 0.5);
  bGroup.add(pFront);

  const pBack = new THREE.Mesh(new THREE.BoxGeometry(w, parapetH, pThick), wallMat);
  pBack.position.set(0, h + parapetH * 0.5, -d * 0.5 + pThick * 0.5);
  bGroup.add(pBack);

  const pLeft = new THREE.Mesh(new THREE.BoxGeometry(pThick, parapetH, d), wallMat);
  pLeft.position.set(-w * 0.5 + pThick * 0.5, h + parapetH * 0.5, 0);
  bGroup.add(pLeft);

  const pRight = new THREE.Mesh(new THREE.BoxGeometry(pThick, parapetH, d), wallMat);
  pRight.position.set(w * 0.5 - pThick * 0.5, h + parapetH * 0.5, 0);
  bGroup.add(pRight);

  // Rooftop stairhead (mumty) room
  const mumty = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(3.6, w * 0.36), 2.5, Math.min(3.4, d * 0.36)),
    wallMat
  );
  mumty.position.set(-w * 0.18, h + 1.25, -d * 0.12);
  mumty.castShadow = true;
  bGroup.add(mumty);

  // Rooftop black cylindrical water tanks
  const tankGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.45, 12);
  for (let i = 0; i < 2; i++) {
    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.position.set(w * 0.22 + i * 1.45, h + 0.72, d * 0.15);
    tank.castShadow = true;
    bGroup.add(tank);
  }

  // Rooftop TV/telecom antennas
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 3.6, 6), steelMat);
  mast.position.set(w * 0.3, h + 1.8, -d * 0.25);
  bGroup.add(mast);

  // Exterior AC condenser boxes on front facade
  const acGeo = new THREE.BoxGeometry(0.75, 0.52, 0.36);
  const acMat = new THREE.MeshStandardMaterial({ color: 0xe3e0d8, roughness: 0.65 });
  for (let f = 1; f < floors; f += 2) {
    const ac = new THREE.Mesh(acGeo, acMat);
    ac.position.set(-w * 0.28, f * floorH + 1.4, d * 0.5 + 0.18);
    bGroup.add(ac);
  }

  group.add(bGroup);
  return h;
}

/**
 * Builds the BSRM hero billboard on a steel truss tower above its support building.
 */
function buildBsrmBillboard(group, steelMat, concreteMat) {
  // Support 4-storey building at [34, 0, -68]
  const baseH = 13.4;
  const baseBuilding = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, baseH, 9.0),
    new THREE.MeshStandardMaterial({
      map: createFacadeTexture({
        baseColor: 0xc8c0b4,
        bandColor: 0x6f6c65,
        rows: 4,
        cols: 4,
        balcony: false,
        grime: 0.55,
      }),
      roughness: 0.88,
    })
  );
  baseBuilding.position.set(34, baseH * 0.5, -68);
  baseBuilding.castShadow = true;
  baseBuilding.receiveShadow = true;
  group.add(baseBuilding);

  // Billboard group at [34, 19.8, -68], angled slightly toward View 2 camera [24.5, 8.2, 5.4]
  const bbGroup = new THREE.Group();
  bbGroup.position.set(34, 19.8, -68);
  bbGroup.rotation.y = -0.13;

  const bw = 13.8;
  const bh = 4.5;

  // Front face with BSRM texture
  const bsrmTex = createBsrmTexture();
  const frontFace = new THREE.Mesh(
    new THREE.PlaneGeometry(bw, bh),
    new THREE.MeshStandardMaterial({
      map: bsrmTex,
      roughness: 0.55,
      metalness: 0.12,
    })
  );
  frontFace.position.z = 0.24;
  bbGroup.add(frontFace);

  // Solid backing box so it has true 3D thickness from behind
  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(bw + 0.2, bh + 0.2, 0.44),
    steelMat
  );
  backing.castShadow = true;
  backing.receiveShadow = true;
  bbGroup.add(backing);

  // Steel support columns down to the building roof (y = 13.4 -> local y = -6.4)
  const legH = 6.4;
  const legGeo = new THREE.BoxGeometry(0.32, legH, 0.32);
  for (const lx of [-5.2, -1.8, 1.8, 5.2]) {
    const leg = new THREE.Mesh(legGeo, steelMat);
    leg.position.set(lx, -legH * 0.5 - 0.8, -0.15);
    leg.castShadow = true;
    bbGroup.add(leg);
  }

  // Horizontal & diagonal truss members
  const crossGeo = new THREE.BoxGeometry(11.0, 0.18, 0.18);
  const cross = new THREE.Mesh(crossGeo, steelMat);
  cross.position.set(0, -3.5, -0.15);
  bbGroup.add(cross);

  // Concrete plinths on roof
  const plinthGeo = new THREE.BoxGeometry(0.7, 0.6, 0.7);
  for (const lx of [-5.2, 5.2]) {
    const plinth = new THREE.Mesh(plinthGeo, concreteMat);
    plinth.position.set(lx, -6.2, -0.15);
    bbGroup.add(plinth);
  }

  group.add(bbGroup);
}

/**
 * Builds secondary View 2 skyline billboards (far-left red sign & yellow-topped sign).
 */
function buildSecondaryBillboards(group, steelMat) {
  // Far-left red commercial sign above flyover [18, 17.6, -72]
  const redTex = createBillboardTexture({
    bg: '#b52824',
    lines: [
      { text: 'DHAKA STEEL', size: 84, color: '#ffffff', y: 190 },
      { text: 'BUILT TO LAST', size: 42, color: '#f5d442', y: 310 },
    ],
  });
  const redBoard = new THREE.Group();
  redBoard.position.set(18, 17.6, -72);
  redBoard.rotation.y = -0.08;
  const redPanel = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 3.6, 0.35),
    [
      steelMat,
      steelMat,
      steelMat,
      steelMat,
      new THREE.MeshStandardMaterial({ map: redTex, roughness: 0.6 }),
      steelMat,
    ]
  );
  redPanel.castShadow = true;
  redBoard.add(redPanel);
  for (const lx of [-3.2, 3.2]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.0, 0.24), steelMat);
    leg.position.set(lx, -3.8, 0);
    redBoard.add(leg);
  }
  group.add(redBoard);

  // Yellow-topped rooftop billboard right of BSRM [44.5, 18.2, -74]
  const yelTex = createBillboardTexture({
    bg: '#e8d75a',
    lines: [
      { text: 'TO-LET / AD SPACE', size: 62, color: '#1b1d20', y: 185, shadow: false },
      { text: '01711-000000', size: 54, color: '#9c2c24', y: 295, shadow: false },
    ],
  });
  const yelBoard = new THREE.Group();
  yelBoard.position.set(44.5, 18.2, -74);
  yelBoard.rotation.y = -0.14;
  const yelPanel = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 3.2, 0.3),
    [
      steelMat,
      steelMat,
      steelMat,
      steelMat,
      new THREE.MeshStandardMaterial({ map: yelTex, roughness: 0.65 }),
      steelMat,
    ]
  );
  yelPanel.castShadow = true;
  yelBoard.add(yelPanel);
  for (const lx of [-2.2, 2.2]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.0, 0.2), steelMat);
    leg.position.set(lx, -3.2, 0);
    yelBoard.add(leg);
  }
  group.add(yelBoard);
}

/**
 * Builds the yellow/orange hydraulic excavator at [34, 0, -34] visible under
 * the flyover in View 2.
 */
function buildExcavator(group, steelMat) {
  const ex = new THREE.Group();
  ex.position.set(34, WORLD.groundY, -34);
  ex.rotation.y = 0.65;

  const paintMat = new THREE.MeshStandardMaterial({
    color: 0xd88d1a,
    roughness: 0.48,
    metalness: 0.18,
  });
  const trackMat = new THREE.MeshStandardMaterial({
    color: 0x202224,
    roughness: 0.85,
    metalness: 0.25,
  });
  const cabGlassMat = new THREE.MeshStandardMaterial({
    color: 0x354750,
    roughness: 0.22,
    metalness: 0.4,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd7dde2,
    roughness: 0.2,
    metalness: 0.85,
  });

  // Crawler tracks
  const trackGeo = new THREE.BoxGeometry(3.8, 0.72, 0.68);
  for (const tz of [-0.95, 0.95]) {
    const track = new THREE.Mesh(trackGeo, trackMat);
    track.position.set(0, 0.36, tz);
    track.castShadow = true;
    track.receiveShadow = true;
    ex.add(track);
  }

  // Undercarriage frame
  const under = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.42, 1.8), trackMat);
  under.position.set(0, 0.78, 0);
  ex.add(under);

  // Upper rotating house + counterweight
  const house = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.25, 2.25), paintMat);
  house.position.set(-0.25, 1.62, 0);
  house.castShadow = true;
  ex.add(house);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.15, 2.28), trackMat);
  counter.position.set(-1.5, 1.6, 0);
  ex.add(counter);

  // Operator cab on left (+Z) side
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.35, 0.95), paintMat);
  cab.position.set(0.35, 2.35, 0.62);
  cab.castShadow = true;
  ex.add(cab);

  const cabWin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 0.99), cabGlassMat);
  cabWin.position.set(0.42, 2.42, 0.62);
  ex.add(cabWin);

  // Articulated boom reaching upward (visible above ramp rail in View 2)
  const boomPivot = new THREE.Group();
  boomPivot.position.set(0.85, 1.9, -0.2);
  boomPivot.rotation.z = 0.76; // angled up ~43 deg

  const boom = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.48, 0.42), paintMat);
  boom.position.set(2.3, 0, 0);
  boom.castShadow = true;
  boomPivot.add(boom);

  // Hydraulic cylinder under boom
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 8), chromeMat);
  cyl.rotation.z = Math.PI * 0.5;
  cyl.position.set(1.3, -0.35, 0);
  boomPivot.add(cyl);

  // Stick (dipper arm) angled down/forward from boom tip
  const stickPivot = new THREE.Group();
  stickPivot.position.set(4.5, 0, 0);
  stickPivot.rotation.z = -1.42;

  const stick = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.34, 0.32), paintMat);
  stick.position.set(1.4, 0, 0);
  stick.castShadow = true;
  stickPivot.add(stick);

  // Toothed bucket at stick tip
  const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.78), steelMat);
  bucket.position.set(2.85, -0.15, 0);
  bucket.rotation.z = -0.35;
  bucket.castShadow = true;
  stickPivot.add(bucket);

  boomPivot.add(stickPivot);
  ex.add(boomPivot);
  group.add(ex);
}

/**
 * Builds a grounded Dhaka street tree with trunk and multi-sphere canopy.
 */
function buildTree(group, x, z, scale = 1.0, trunkMat, leafMat) {
  const tree = new THREE.Group();
  tree.position.set(x, WORLD.groundY, z);
  tree.scale.setScalar(scale);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 3.2, 7), trunkMat);
  trunk.position.y = 1.6;
  trunk.castShadow = true;
  tree.add(trunk);

  const puffs = [
    [0, 4.1, 0, 1.75],
    [-1.1, 3.6, 0.6, 1.25],
    [1.0, 3.7, -0.5, 1.3],
    [0.2, 4.8, 0.3, 1.15],
  ];
  for (const [px, py, pz, pr] of puffs) {
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(pr, 1), leafMat);
    canopy.position.set(px, py, pz);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    tree.add(canopy);
  }

  group.add(tree);
}

/**
 * Constructs the View 2 Dhaka mid-rise skyline, BSRM billboard, excavator,
 * ground trees, and the full 360-degree surrounding urban blocks and terrain.
 */
export function buildSkyline() {
  const group = new THREE.Group();
  group.name = 'SkylineAndCity';

  const concreteTex = createConcreteTexture(18, 18);
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x8e8b82,
    map: concreteTex,
    roughness: 0.92,
    metalness: 0.02,
  });

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x2c2f33,
    roughness: 0.78,
    metalness: 0.12,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b3f45,
    roughness: 0.5,
    metalness: 0.65,
  });

  const tankMat = new THREE.MeshStandardMaterial({
    color: 0x1b1d20,
    roughness: 0.55,
    metalness: 0.1,
  });

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3a5e2c, roughness: 0.85 });

  // 1. Continuous 360-degree grounded urban terrain at y = 0
  const groundTex = createConcreteTexture(48, 48);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x6f6d65,
    map: groundTex,
    roughness: 0.95,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), groundMat);
  ground.rotation.x = -Math.PI * 0.5;
  ground.position.y = WORLD.groundY;
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Hero View 2 Skyline (z: -62 .. -78, x: 20 .. 84)
  buildBsrmBillboard(group, steelMat, concreteMat);
  buildSecondaryBillboards(group, steelMat);

  const heroSpecs = [
    // Red-and-white banded apartment [40, 0, -66]
    {
      x: 40,
      z: -66,
      w: 9.2,
      d: 8.6,
      floors: 5,
      floorH: 3.1,
      baseColor: 0xf0ede6,
      bandColor: PALETTE.redBand,
      cols: 4,
      balcony: true,
      rotY: -0.05,
    },
    // Ochre-yellow block [50, 0, -66]
    {
      x: 50,
      z: -66,
      w: 8.8,
      d: 8.2,
      floors: 4,
      floorH: 3.15,
      baseColor: PALETTE.yellowWall,
      bandColor: 0x9c7b24,
      cols: 4,
      balcony: false,
      rotY: 0.03,
    },
    // Cream / off-white mid-rises [60..68, 0, -67]
    {
      x: 60,
      z: -67,
      w: 8.4,
      d: 8.4,
      floors: 5,
      floorH: 3.15,
      baseColor: PALETTE.creamWall,
      bandColor: 0x9b8f82,
      cols: 4,
      balcony: true,
      rotY: -0.04,
    },
    {
      x: 68.5,
      z: -67.5,
      w: 8.0,
      d: 8.2,
      floors: 5,
      floorH: 3.25,
      baseColor: 0xe6e0d6,
      bandColor: 0x828b8f,
      cols: 4,
      balcony: true,
      rotY: 0.02,
    },
    // Tall pale blue-grey block [76, 0, -72]
    {
      x: 76.5,
      z: -72,
      w: 10.5,
      d: 9.5,
      floors: 7,
      floorH: 3.25,
      baseColor: PALETTE.blueBlock,
      bandColor: 0x5c7182,
      cols: 5,
      balcony: true,
      rotY: -0.06,
    },
    // Far-left apartment behind red billboard
    {
      x: 21,
      z: -67,
      w: 9.5,
      d: 8.5,
      floors: 4,
      floorH: 3.1,
      baseColor: 0xd2c4b4,
      bandColor: 0x7c5844,
      cols: 4,
      balcony: true,
      rotY: 0.04,
    },
  ];

  for (const spec of heroSpecs) {
    buildHeroApartment(group, {
      ...spec,
      darkMat,
      concreteMat,
      tankMat,
      steelMat,
    });
  }

  // 3. View 2 Foreground Construction Lot: Excavator, low boundary wall & trees
  buildExcavator(group, steelMat);

  const siteWall = new THREE.Mesh(
    new THREE.BoxGeometry(56, 1.35, 0.3),
    concreteMat
  );
  siteWall.position.set(48, 0.67, -29.5);
  siteWall.castShadow = true;
  siteWall.receiveShadow = true;
  group.add(siteWall);

  const treeSpots = [
    [25, -36, 1.05],
    [29, -39, 0.9],
    [43, -38, 1.15],
    [52, -37, 1.0],
    [61, -39, 1.2],
    [71, -38, 1.05],
    [82, -37, 0.95],
    [-20, -37, 1.1],
    [-10, -39, 1.0],
    [6, -38, 1.15],
  ];
  for (const [tx, tz, ts] of treeSpots) {
    buildTree(group, tx, tz, ts, trunkMat, leafMat);
  }

  // 4. 360-Degree Surrounding Dhaka Urban Blocks
  // Pre-build a diverse palette of Dhaka facade materials for fast instanced/shared rendering
  const facadeConfigs = [
    { baseColor: PALETTE.creamWall, bandColor: 0x8f8377, rows: 5, cols: 4, balcony: true },
    { baseColor: PALETTE.yellowWall, bandColor: 0x9b7922, rows: 4, cols: 4, balcony: false },
    { baseColor: 0xebe6dc, bandColor: PALETTE.redBand, rows: 5, cols: 4, balcony: true },
    { baseColor: PALETTE.blueBlock, bandColor: 0x5c6e7e, rows: 6, cols: 5, balcony: true },
    { baseColor: 0xc9b4a0, bandColor: 0x8d4c3b, rows: 5, cols: 4, balcony: true },
    { baseColor: 0xb7c2b9, bandColor: 0x5f6d63, rows: 4, cols: 4, balcony: false },
    { baseColor: 0xd9d4ca, bandColor: 0x6c6a64, rows: 7, cols: 5, balcony: true },
    { baseColor: 0xc98a70, bandColor: 0x7c4636, rows: 4, cols: 4, balcony: false },
  ];
  const facadeMats = facadeConfigs.map(
    (cfg) =>
      new THREE.MeshStandardMaterial({
        map: createFacadeTexture({ ...cfg, grime: 0.5 }),
        roughness: 0.88,
        metalness: 0.02,
      })
  );

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitTank = new THREE.CylinderGeometry(0.55, 0.55, 1.3, 8);
  const rng = makeRng(20261221);

  const placeUrbanBlock = (cx, cz, w, d, h, matIndex, rotY = 0) => {
    const mat = facadeMats[matIndex % facadeMats.length];
    const mesh = new THREE.Mesh(unitBox, [
      mat,
      mat,
      concreteMat,
      concreteMat,
      mat,
      mat,
    ]);
    mesh.position.set(cx, h * 0.5, cz);
    mesh.scale.set(w, h, d);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Rooftop stairhead & water tank so aerial/360 orbit shows authentic Dhaka roofs
    const mumty = new THREE.Mesh(unitBox, concreteMat);
    mumty.position.set(cx - w * 0.15, h + 1.1, cz - d * 0.1);
    mumty.scale.set(Math.min(3.2, w * 0.32), 2.2, Math.min(3.0, d * 0.32));
    mumty.rotation.y = rotY;
    group.add(mumty);

    const tank = new THREE.Mesh(unitTank, tankMat);
    tank.position.set(cx + w * 0.2, h + 0.65, cz + d * 0.15);
    group.add(tank);
  };

  // Dense urban grid covering [-230..230] x [-230..210], skipping corridors & hero lots
  for (let gx = -220; gx <= 220; gx += 22) {
    for (let gz = -220; gz <= 200; gz += 22) {
      // Skip the immediate View 2 hero skyline rectangle (already built with high-detail blocks)
      if (gx >= 14 && gx <= 86 && gz >= -78 && gz <= -58) continue;

      const jitterX = (rng() - 0.5) * 4.5;
      const jitterZ = (rng() - 0.5) * 4.5;
      const cx = gx + jitterX;
      const cz = gz + jitterZ;
      const w = 10 + rng() * 6.5;
      const d = 9 + rng() * 6.0;

      if (!isClearOfCorridors(cx, cz, w, d)) continue;

      // Taller buildings further back, varied 3..8 storeys
      const dist = Math.hypot(cx, cz);
      const floors = dist > 110 ? 4 + Math.floor(rng() * 5) : 3 + Math.floor(rng() * 4);
      const h = floors * (3.0 + rng() * 0.35);
      const rotY = (rng() - 0.5) * 0.14;
      const matIdx = Math.floor(rng() * facadeMats.length);

      placeUrbanBlock(cx, cz, w, d, h, matIdx, rotY);
    }
  }

  // Outer horizon perimeter ring (250m..360m) so 360-deg orbit never sees open ground edges
  const ringCount = 56;
  for (let i = 0; i < ringCount; i++) {
    const angle = (i / ringCount) * Math.PI * 2;
    const radius = 265 + (i % 3) * 28;
    const cx = Math.cos(angle) * radius;
    const cz = Math.sin(angle) * radius;
    const w = 16 + rng() * 12;
    const d = 14 + rng() * 10;
    const h = 14 + rng() * 18;
    placeUrbanBlock(cx, cz, w, d, h, i, -angle + Math.PI * 0.5);
  }

  return { group };
}

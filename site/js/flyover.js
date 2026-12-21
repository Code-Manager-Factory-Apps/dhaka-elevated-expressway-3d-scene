import * as THREE from 'three';
import { WORLD, PALETTE } from './config.js';
import { createAsphaltTexture, createConcreteTexture } from './textures.js';

/**
 * Builds the 480m crossing main expressway viaduct along z = WORLD.flyoverZ (-48)
 * with top deck at y = WORLD.flyoverY (13.5), chamfered box girder soffit at
 * y = WORLD.flyoverSoffitY (11.4), concrete parapets, 19 flared hammerhead piers
 * grounded at y = 0, and parapet/median streetlamps.
 */
export function buildFlyover() {
  const group = new THREE.Group();
  group.name = 'CrossingFlyover';

  const length = 480; // x: -240 .. 240
  const halfLen = length / 2;
  const zCenter = WORLD.flyoverZ; // -48
  const deckY = WORLD.flyoverY; // 13.5
  const soffitY = WORLD.flyoverSoffitY; // 11.4
  const width = WORLD.flyoverWidth; // 14.0
  const halfW = width / 2; // 7.0

  // Shared materials
  const concreteTex = createConcreteTexture(24, 2);
  const concreteMat = new THREE.MeshStandardMaterial({
    color: PALETTE.concrete,
    map: concreteTex,
    roughness: 0.88,
    metalness: 0.04,
  });

  const darkConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x7c7970,
    map: concreteTex,
    roughness: 0.92,
    metalness: 0.05,
  });

  const asphaltTex = createAsphaltTexture(32, 3);
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: PALETTE.asphalt,
    map: asphaltTex,
    roughness: 0.85,
    metalness: 0.05,
  });

  const markingMat = new THREE.MeshStandardMaterial({
    color: 0xe6e4dc,
    roughness: 0.7,
    metalness: 0.02,
  });

  const yellowLineMat = new THREE.MeshStandardMaterial({
    color: 0xd8a822,
    roughness: 0.7,
    metalness: 0.02,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x45494e,
    roughness: 0.45,
    metalness: 0.65,
  });

  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff6dd,
    emissive: 0xffe4a8,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });

  // 1. Chamfered Box Girder Superstructure (extruded along X)
  // Cross-section in YZ plane (Y up, Z across):
  // Top deck slab: y = 13.50 down to 13.02, full width 14.0 (-7.0 .. +7.0)
  // Cantilever underside tapers to web at y = 12.65, z = +-4.35
  // Web slopes inward down to soffit at y = 11.40, z = +-3.55
  const girderShape = new THREE.Shape();
  girderShape.moveTo(-halfW, deckY);
  girderShape.lineTo(halfW, deckY);
  girderShape.lineTo(halfW, deckY - 0.48);
  girderShape.lineTo(4.35, deckY - 0.85);
  girderShape.lineTo(3.55, soffitY);
  girderShape.lineTo(-3.55, soffitY);
  girderShape.lineTo(-4.35, deckY - 0.85);
  girderShape.lineTo(-halfW, deckY - 0.48);
  girderShape.closePath();

  const girderGeo = new THREE.ExtrudeGeometry(girderShape, {
    depth: length,
    bevelEnabled: false,
    steps: 1,
  });
  // ExtrudeGeometry extrudes along +Z; rotate so extrusion axis aligns with X
  // Rotate +90 deg around Y: local (x, y, z) -> world (z, y, -x)
  // Wait: if we rotate around Y by +PI/2, local X (which holds shape's X=Z_cross) becomes -Z,
  // and local Z (extrusion 0..480) becomes +X.
  girderGeo.rotateY(Math.PI / 2);
  girderGeo.translate(-halfLen, 0, zCenter);

  const girderMesh = new THREE.Mesh(girderGeo, concreteMat);
  girderMesh.castShadow = true;
  girderMesh.receiveShadow = true;
  group.add(girderMesh);

  // Subtle expansion joint bands on the box girder every 24m (over piers)
  const jointGeo = new THREE.BoxGeometry(0.18, deckY - soffitY + 0.04, width + 0.06);
  for (let x = -216; x <= 216; x += WORLD.flyoverPierStep) {
    const joint = new THREE.Mesh(jointGeo, darkConcreteMat);
    joint.position.set(x, (deckY + soffitY) * 0.5, zCenter);
    group.add(joint);
  }

  // 2. Asphalt Roadway Surface & Lane Markings
  const roadWidth = width - 1.1; // between parapets
  const roadGeo = new THREE.BoxGeometry(length, 0.06, roadWidth);
  const roadMesh = new THREE.Mesh(roadGeo, asphaltMat);
  roadMesh.position.set(0, deckY + 0.02, zCenter);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Low central concrete median divider
  const medianGeo = new THREE.BoxGeometry(length, 0.36, 0.45);
  const medianMesh = new THREE.Mesh(medianGeo, darkConcreteMat);
  medianMesh.position.set(0, deckY + 0.2, zCenter);
  medianMesh.castShadow = true;
  medianMesh.receiveShadow = true;
  group.add(medianMesh);

  // Yellow median edge lines
  const edgeLineGeo = new THREE.BoxGeometry(length, 0.02, 0.12);
  for (const dz of [-0.45, 0.45]) {
    const yLine = new THREE.Mesh(edgeLineGeo, yellowLineMat);
    yLine.position.set(0, deckY + 0.055, zCenter + dz);
    group.add(yLine);
  }

  // Dashed white lane dividers (instanced for performance)
  const dashGeo = new THREE.BoxGeometry(3.2, 0.02, 0.12);
  const dashOffsets = [-3.3, 3.3];
  const dashSpacing = 9;
  const dashCountPerLane = Math.floor((length - 12) / dashSpacing);
  const dashInst = new THREE.InstancedMesh(
    dashGeo,
    markingMat,
    dashCountPerLane * dashOffsets.length
  );
  const dummy = new THREE.Object3D();
  let dashIdx = 0;
  for (const dz of dashOffsets) {
    for (let i = 0; i < dashCountPerLane; i++) {
      const x = -halfLen + 6 + i * dashSpacing;
      dummy.position.set(x, deckY + 0.055, zCenter + dz);
      dummy.updateMatrix();
      dashInst.setMatrixAt(dashIdx++, dummy.matrix);
    }
  }
  dashInst.instanceMatrix.needsUpdate = true;
  group.add(dashInst);

  // 3. Concrete Parapets (North & South edges) + Top Steel Coping Rail
  // New-Jersey style chamfered concrete barrier profile
  const parapetShape = new THREE.Shape();
  parapetShape.moveTo(-0.28, 0);
  parapetShape.lineTo(0.28, 0);
  parapetShape.lineTo(0.22, 0.35);
  parapetShape.lineTo(0.16, 0.95);
  parapetShape.lineTo(-0.16, 0.95);
  parapetShape.lineTo(-0.22, 0.35);
  parapetShape.closePath();

  const parapetGeo = new THREE.ExtrudeGeometry(parapetShape, {
    depth: length,
    bevelEnabled: false,
    steps: 1,
  });
  parapetGeo.rotateY(Math.PI / 2);
  parapetGeo.translate(-halfLen, deckY, 0);

  const railGeo = new THREE.CylinderGeometry(0.055, 0.055, length, 8);
  railGeo.rotateZ(Math.PI / 2);

  const railPostGeo = new THREE.BoxGeometry(0.08, 0.22, 0.08);
  const postStep = 4;
  const postCount = Math.floor(length / postStep);

  for (const side of [-1, 1]) {
    const pz = zCenter + side * (halfW - 0.28);

    const parapet = new THREE.Mesh(parapetGeo, concreteMat);
    parapet.position.z = pz;
    parapet.castShadow = true;
    parapet.receiveShadow = true;
    group.add(parapet);

    // Top steel pipe rail on parapet
    const topRail = new THREE.Mesh(railGeo, steelMat);
    topRail.position.set(0, deckY + 1.15, pz);
    group.add(topRail);

    // Rail support posts
    const posts = new THREE.InstancedMesh(railPostGeo, steelMat, postCount);
    for (let i = 0; i < postCount; i++) {
      dummy.position.set(-halfLen + 2 + i * postStep, deckY + 1.04, pz);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
    }
    posts.instanceMatrix.needsUpdate = true;
    group.add(posts);
  }

  // 4. 19 Flared Concrete Hammerhead Piers (x = -216 .. 216 step 24)
  // Grounded at y = 0 up to soffitY = 11.4
  const pierGroup = createHammerheadPiers(
    zCenter,
    soffitY,
    concreteMat,
    darkConcreteMat
  );
  group.add(pierGroup);

  // 5. Flyover Streetlamps along the median and outer parapets
  const lampGroup = createFlyoverLamps(zCenter, deckY, steelMat, lampGlowMat);
  group.add(lampGroup);

  return { group };
}

/**
 * Creates 19 flared hammerhead concrete piers at x = -216 .. 216, step 24,
 * grounded at y = 0 and supporting the box girder soffit at y = 11.4.
 */
function createHammerheadPiers(zCenter, soffitY, concreteMat, darkConcreteMat) {
  const piers = new THREE.Group();
  piers.name = 'FlyoverPiers';

  // Pile cap / plinth at ground level (y = 0 .. 0.6)
  const plinthGeo = new THREE.BoxGeometry(3.2, 0.6, 3.8);

  // Main column shaft (y = 0.55 .. 8.35)
  const shaftGeo = new THREE.BoxGeometry(2.1, 7.8, 2.5);

  // Flared hammerhead cap (extruded along X, thickness 2.15m)
  // Spans Z from -4.3 to +4.3 at top (y = 10.95..11.2), flaring from Z +-1.25 at y = 8.1
  const capShape = new THREE.Shape();
  capShape.moveTo(-1.25, 8.1);
  capShape.lineTo(1.25, 8.1);
  capShape.lineTo(4.25, 10.55);
  capShape.lineTo(4.25, 11.15);
  capShape.lineTo(-4.25, 11.15);
  capShape.lineTo(-4.25, 10.55);
  capShape.closePath();

  const capDepth = 2.15;
  const capGeo = new THREE.ExtrudeGeometry(capShape, {
    depth: capDepth,
    bevelEnabled: false,
    steps: 1,
  });
  capGeo.rotateY(Math.PI / 2);
  capGeo.translate(-capDepth / 2, 0, 0);

  // Bearing pads between pier cap (11.15) and box girder soffit (11.40)
  const bearingGeo = new THREE.BoxGeometry(1.6, 0.28, 1.4);

  for (let x = -216; x <= 216; x += WORLD.flyoverPierStep) {
    const pier = new THREE.Group();
    pier.position.set(x, 0, zCenter);

    const plinth = new THREE.Mesh(plinthGeo, darkConcreteMat);
    plinth.position.y = 0.3;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    pier.add(plinth);

    const shaft = new THREE.Mesh(shaftGeo, concreteMat);
    shaft.position.y = 4.45;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pier.add(shaft);

    const cap = new THREE.Mesh(capGeo, concreteMat);
    cap.castShadow = true;
    cap.receiveShadow = true;
    pier.add(cap);

    // Two elastomeric bearing pads on top of pier cap
    for (const bz of [-2.2, 2.2]) {
      const pad = new THREE.Mesh(bearingGeo, darkConcreteMat);
      pad.position.set(0, soffitY - 0.12, bz);
      pier.add(pad);
    }

    piers.add(pier);
  }

  return piers;
}

/**
 * Creates slender single-arm streetlamps mounted along the flyover parapets/median
 * so their silhouettes appear above the flyover deck in View 1 and View 2.
 */
function createFlyoverLamps(zCenter, deckY, steelMat, lampGlowMat) {
  const lamps = new THREE.Group();
  lamps.name = 'FlyoverLamps';

  const poleH = 7.4;
  const poleGeo = new THREE.CylinderGeometry(0.065, 0.11, poleH, 8);
  const armCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, poleH, 0),
    new THREE.Vector3(0, poleH + 0.55, 0.85),
    new THREE.Vector3(0, poleH + 0.42, 1.95)
  );
  const armGeo = new THREE.TubeGeometry(armCurve, 10, 0.045, 6, false);
  const headGeo = new THREE.BoxGeometry(0.28, 0.1, 0.65);
  const bulbGeo = new THREE.BoxGeometry(0.22, 0.04, 0.52);

  // Place poles every 36m along both north & south parapets (staggered)
  for (let x = -198; x <= 198; x += 36) {
    // South parapet pole (arm reaches inward toward -Z)
    const southLamp = buildSingleLamp(poleGeo, armGeo, headGeo, bulbGeo, poleH, steelMat, lampGlowMat);
    southLamp.position.set(x, deckY + 0.9, zCenter + 6.72);
    southLamp.rotation.y = Math.PI;
    lamps.add(southLamp);

    // North parapet pole (offset by 18m, arm reaches inward toward +Z)
    if (x + 18 <= 210) {
      const northLamp = buildSingleLamp(poleGeo, armGeo, headGeo, bulbGeo, poleH, steelMat, lampGlowMat);
      northLamp.position.set(x + 18, deckY + 0.9, zCenter - 6.72);
      lamps.add(northLamp);
    }
  }

  return lamps;
}

function buildSingleLamp(poleGeo, armGeo, headGeo, bulbGeo, poleH, steelMat, lampGlowMat) {
  const unit = new THREE.Group();

  const pole = new THREE.Mesh(poleGeo, steelMat);
  pole.position.y = poleH * 0.5;
  pole.castShadow = true;
  unit.add(pole);

  const arm = new THREE.Mesh(armGeo, steelMat);
  unit.add(arm);

  const head = new THREE.Mesh(headGeo, steelMat);
  head.position.set(0, poleH + 0.42, 2.15);
  unit.add(head);

  const bulb = new THREE.Mesh(bulbGeo, lampGlowMat);
  bulb.position.set(0, poleH + 0.37, 2.15);
  unit.add(bulb);

  return unit;
}

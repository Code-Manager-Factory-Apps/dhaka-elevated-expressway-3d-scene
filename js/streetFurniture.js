import * as THREE from 'three';
import { WORLD, PALETTE, sampleRampFrame } from './config.js';
import { createAsphaltTexture, createConcreteTexture } from './textures.js';

const V = (p) => (p instanceof THREE.Vector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2]));
const metal = new THREE.MeshStandardMaterial({ color: 0x343b40, metalness: 0.78, roughness: 0.32 });
const galvanized = new THREE.MeshStandardMaterial({ color: 0x858b8e, metalness: 0.72, roughness: 0.38 });
const concreteMount = new THREE.MeshStandardMaterial({ color: 0x8b8981, roughness: 0.92 });
const dark = new THREE.MeshStandardMaterial({ color: 0x202326, roughness: 0.86 });
const white = new THREE.MeshStandardMaterial({ color: 0xe9e6db, roughness: 0.72 });
const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd789, emissiveIntensity: 0.5, roughness: 0.34 });

function addBox(group, x, y, z, w, h, d, material, name, rotY = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  if (name) mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addTube(group, points, radius, material, name, segments = 24) {
  const curve = new THREE.CatmullRomCurve3(points.map(V));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 8, false), material);
  if (name) mesh.name = name;
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

function addCylinderBetween(group, a, b, r1, r2, material, name, radial = 10) {
  const av = V(a), bv = V(b), delta = bv.clone().sub(av);
  if (delta.lengthSq() < 1e-6) return null;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, delta.length(), radial), material);
  mesh.position.copy(av.clone().add(bv).multiplyScalar(0.5));
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  if (name) mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/**
 * Adds a cantilevered concrete & steel corbel bracket firmly anchored into the
 * ramp box deck so every ramp lamp pole has a physical structural support.
 */
function addDeckCantileverBracket(group, f, poleBase, label) {
  const nx = f.inwardNormal[0], nz = f.inwardNormal[2];
  const tx = f.tangent[0], tz = f.tangent[2];
  const yaw = Math.atan2(-tz, tx);

  // Corbel spans from +0.42m inside the deck edge out to -0.44m outside (0.86m deep)
  const midLat = -0.01;
  const deckMidY = WORLD.rampDeckY - 0.36;
  const corbel = addBox(
    group,
    f.outer[0] + nx * midLat,
    deckMidY,
    f.outer[2] + nz * midLat,
    0.72,
    0.76,
    0.88,
    concreteMount,
    `Ramp lamp cantilever corbel ${label}`,
    yaw
  );
  corbel.receiveShadow = true;

  // Steel baseplate bolted onto the top of the corbel
  addBox(
    group,
    poleBase.x,
    WORLD.rampDeckY + 0.04,
    poleBase.z,
    0.56,
    0.08,
    0.56,
    galvanized,
    `Ramp lamp anchor plate ${label}`,
    yaw
  );

  // Twin diagonal steel gusset braces from underside of corbel into lower deck web
  for (const side of [-0.24, 0.24]) {
    const outerPt = [
      poleBase.x + tx * side - nx * 0.14,
      WORLD.rampDeckY - 0.68,
      poleBase.z + tz * side - nz * 0.14,
    ];
    const deckWebPt = [
      f.outer[0] + tx * side + nx * 0.32,
      WORLD.rampDeckY - WORLD.rampThick + 0.05,
      f.outer[2] + tz * side + nz * 0.32,
    ];
    addCylinderBetween(group, outerPt, deckWebPt, 0.05, 0.05, metal, `Lamp bracket gusset ${label}`, 8);
  }
}

/**
 * Mounts a horizontal crossarm with 3 ceramic pin insulators on a pole and returns
 * the exact 3D wire attachment points atop the insulators.
 */
function addInsulatorCrossarm(group, center, armDir, halfSpan, label) {
  const dir = armDir.clone().normalize();
  const a = center.clone().addScaledVector(dir, -halfSpan);
  const b = center.clone().addScaledVector(dir, halfSpan);
  addCylinderBetween(group, a, b, 0.055, 0.055, metal, `Wire crossarm ${label}`, 8);

  // Diagonal brace from pole below crossarm to crossarm midpoint
  const braceStart = center.clone().add(new THREE.Vector3(0, -0.55, 0));
  addCylinderBetween(group, braceStart, center.clone().addScaledVector(dir, halfSpan * 0.55), 0.025, 0.025, galvanized, `Crossarm brace ${label} A`, 6);
  addCylinderBetween(group, braceStart, center.clone().addScaledVector(dir, -halfSpan * 0.55), 0.025, 0.025, galvanized, `Crossarm brace ${label} B`, 6);

  const offsets = [-halfSpan * 0.72, 0, halfSpan * 0.72];
  const attachPts = [];
  for (let i = 0; i < offsets.length; i++) {
    const pos = center.clone().addScaledVector(dir, offsets[i]);
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.20, 8), white);
    ins.position.set(pos.x, pos.y + 0.11, pos.z);
    ins.name = `Ceramic insulator ${label} #${i + 1}`;
    group.add(ins);
    attachPts.push(new THREE.Vector3(pos.x, pos.y + 0.21, pos.z));
  }
  return attachPts;
}

function buildRampLights(group) {
  const wireAttachments = {};

  // Hero tall ramp lamp posts anchored via cantilevered brackets to the outer deck edge.
  for (const [index, x] of [62, 94].entries()) {
    const f = sampleRampFrame(x);
    const nx = f.inwardNormal[0], nz = f.inwardNormal[2];
    const tx = f.tangent[0], tz = f.tangent[2];
    const yaw = Math.atan2(-tz, tx);
    const base = new THREE.Vector3(
      f.outer[0] - nx * 0.18,
      WORLD.rampDeckY + 0.08,
      f.outer[2] - nz * 0.18
    );

    addDeckCantileverBracket(group, f, base, `${x}m`);

    const mastH = 11.1;
    const top = base.clone().add(new THREE.Vector3(0, mastH, 0));
    const armEnd = top.clone().add(new THREE.Vector3(nx * 2.45, 1.15, nz * 2.45));

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.185, mastH, 14, 1), metal);
    mast.position.set(base.x, base.y + mastH * 0.5, base.z);
    mast.name = `Curved ramp lamp pole ${x}m`;
    mast.castShadow = true;
    group.add(mast);

    // Reinforced base collar and service access hatch.
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.25, 0.34, 14), galvanized);
    collar.position.set(base.x, base.y + 0.17, base.z);
    group.add(collar);
    addBox(group, base.x + nx * 0.15, base.y + 0.72, base.z + nz * 0.15, 0.26, 0.46, 0.08, galvanized, `Lamp service door ${x}`, yaw);

    // Swept arm curving inward over the carriageway along inwardNormal.
    const armPts = [
      top,
      top.clone().add(new THREE.Vector3(nx * 0.28, 0.36, nz * 0.28)),
      top.clone().add(new THREE.Vector3(nx * 1.12, 0.78, nz * 1.12)),
      top.clone().add(new THREE.Vector3(nx * 1.92, 0.92, nz * 1.92)),
      armEnd,
    ];
    addTube(group, armPts, 0.082, metal, `Swept curved lamp arm ${x}`, 24);
    addTube(group, [
      top.clone().add(new THREE.Vector3(0, -0.75, 0)),
      top.clone().add(new THREE.Vector3(nx * 0.55, 0.12, nz * 0.55)),
      top.clone().add(new THREE.Vector3(nx * 1.2, 0.65, nz * 1.2)),
    ], 0.042, galvanized, `Lamp arm brace ${x}`, 12);

    const head = new THREE.Group();
    head.position.copy(armEnd);
    head.rotation.y = yaw;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 1.02), metal);
    housing.position.y = -0.08;
    housing.castShadow = true;
    head.add(housing);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.035, 0.78), lampMat);
    diffuser.position.set(0, -0.18, 0);
    head.add(diffuser);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 1.08), galvanized);
    rim.position.y = -0.01;
    head.add(rim);
    head.name = `Ramp luminaire ${index + 1}`;
    group.add(head);

    // Real utility insulator crossarm mounted near top of the hero ramp masts
    // so overhead catenary wires connect to actual hardware fittings.
    const armHeight = x === 62 ? base.y + mastH - 0.55 : base.y + mastH - 0.95;
    const armCenter = new THREE.Vector3(base.x, armHeight, base.z);
    const crossDir = new THREE.Vector3(nx, 0, nz);
    wireAttachments[x] = addInsulatorCrossarm(group, armCenter, crossDir, 0.68, `ramp-${x}`);
  }

  // Secondary matching ramp lights receding along the curve, also anchored on brackets.
  for (const x of [38, 118, 145]) {
    const f = sampleRampFrame(x);
    const nx = f.inwardNormal[0], nz = f.inwardNormal[2];
    const tx = f.tangent[0], tz = f.tangent[2];
    const yaw = Math.atan2(-tz, tx);
    const b = new THREE.Vector3(
      f.outer[0] - nx * 0.18,
      WORLD.rampDeckY + 0.08,
      f.outer[2] - nz * 0.18
    );

    addDeckCantileverBracket(group, f, b, `${x}m`);

    const p0 = b.clone().add(new THREE.Vector3(0, 8.8, 0));
    const pe = p0.clone().add(new THREE.Vector3(nx * 1.9, 0.9, nz * 1.9));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 8.8, 10), metal);
    pole.position.set(b.x, b.y + 4.4, b.z);
    pole.castShadow = true;
    pole.name = `Ramp light pole ${x}m`;
    group.add(pole);

    addTube(group, [
      p0,
      p0.clone().add(new THREE.Vector3(nx * 0.72, 0.62, nz * 0.72)),
      pe,
    ], 0.052, metal, `Ramp light arm ${x}`, 16);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.68), lampMat);
    lamp.position.copy(pe).add(new THREE.Vector3(0, -0.13, 0));
    lamp.rotation.y = yaw;
    group.add(lamp);
  }

  return wireAttachments;
}

function catenaryPoint(a, b, t, sag) {
  const p = new THREE.Vector3().lerpVectors(a, b, t);
  p.y -= 4 * sag * t * (1 - t);
  return p;
}

function buildOverheadWires(group, lampAttachments) {
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x20282d, metalness: 0.42, roughness: 0.48 });

  // Grounded left distribution pole with top/lower crossarms, insulators, footing and service box.
  const poleX = 15, poleZ = -10;
  const poleH = 21.6;
  const utility = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, poleH, 12), galvanized);
  utility.position.set(poleX, poleH * 0.5, poleZ);
  utility.castShadow = true;
  utility.name = 'Grounded utility pole with left vertical drop';
  group.add(utility);

  // Orient top crossarm perpendicular to the first span toward x=62 lamp mast
  const nextCenter = lampAttachments[62] ? lampAttachments[62][1] : new THREE.Vector3(62, 17.2, -19.6);
  const spanDir = new THREE.Vector3(nextCenter.x - poleX, 0, nextCenter.z - poleZ).normalize();
  const poleCrossDir = new THREE.Vector3(-spanDir.z, 0, spanDir.x);

  const poleTopAttach = addInsulatorCrossarm(
    group,
    new THREE.Vector3(poleX, 20.85, poleZ),
    poleCrossDir,
    0.72,
    'utility-top'
  );
  addCylinderBetween(
    group,
    [poleX - poleCrossDir.x * 0.65, 18.7, poleZ - poleCrossDir.z * 0.65],
    [poleX + poleCrossDir.x * 0.65, 18.7, poleZ + poleCrossDir.z * 0.65],
    0.055,
    0.055,
    metal,
    'Utility lower crossarm'
  );

  // Connect all 3 catenary strands directly between real ceramic insulator fittings:
  // utility pole (x=15) -> ramp lamp mast (x=62) -> ramp lamp mast (x=94).
  const supportGroups = [poleTopAttach, lampAttachments[62], lampAttachments[94]].filter(Boolean);
  for (let strand = 0; strand < 3; strand++) {
    for (let span = 0; span < supportGroups.length - 1; span++) {
      const a = supportGroups[span][strand];
      const b = supportGroups[span + 1][strand];
      const points = [];
      const sag = span === 0 ? 1.95 : 0.95;
      for (let i = 0; i <= 28; i++) {
        points.push(catenaryPoint(a, b, i / 28, sag));
      }
      const curve = new THREE.CatmullRomCurve3(points);
      const wire = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 48, strand === 1 ? 0.025 : 0.018, 6, false),
        wireMat
      );
      wire.name = `Catenary utility wire ${strand + 1} span ${span + 1}`;
      group.add(wire);
    }
  }

  // Left vertical drop wire anchored from the center top insulator down into a
  // grounded steel electrical service box mounted on the pole.
  const dropTop = poleTopAttach[1];
  const serviceBoxPos = new THREE.Vector3(poleX + 0.24, 2.2, poleZ);
  addBox(group, serviceBoxPos.x, serviceBoxPos.y, serviceBoxPos.z, 0.36, 0.64, 0.42, galvanized, 'Pole electrical service box');
  addCylinderBetween(group, [serviceBoxPos.x, 1.88, serviceBoxPos.z], [serviceBoxPos.x, 0.35, serviceBoxPos.z], 0.04, 0.04, metal, 'Service box ground conduit', 8);

  addTube(group, [
    dropTop,
    new THREE.Vector3(poleX + 0.32, 16.5, poleZ + 0.04),
    new THREE.Vector3(poleX + 0.38, 11.4, poleZ + 0.06),
    new THREE.Vector3(poleX + 0.30, 6.2, poleZ + 0.03),
    new THREE.Vector3(serviceBoxPos.x, serviceBoxPos.y + 0.32, serviceBoxPos.z),
  ], 0.022, wireMat, 'Left vertical utility drop wire', 24);

  // Pole climbing rungs and concrete footing.
  for (let y = 1.0; y < 8; y += 0.85) {
    addCylinderBetween(group, [poleX - 0.22, y, poleZ], [poleX + 0.22, y, poleZ], 0.025, 0.025, galvanized, `Pole climbing rung ${y.toFixed(1)}`, 6);
  }
  const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 0.65, 12), dark);
  footing.position.set(poleX, 0.325, poleZ);
  group.add(footing);
}

function addSegmentedEWMedian(group, xStart, xEnd, mz, medianW, curbMat) {
  const segLen = xEnd - xStart;
  if (segLen <= 0.5) return;
  const cx = (xStart + xEnd) * 0.5;
  addBox(group, cx, 0.25, mz, segLen, 0.48, medianW, curbMat, 'Ground road raised median core');
  addBox(group, cx, 0.51, mz, segLen, 0.06, medianW + 0.12, white, 'Median pale concrete cap');
  for (let x = xStart; x < xEnd - 0.2; x += 2.7) {
    const w = Math.min(2.7, xEnd - x);
    const material = Math.floor((x - xStart) / 2.7) % 2 ? dark : white;
    addBox(group, x + w * 0.5, 0.26, mz - medianW / 2 - 0.03, w, 0.42, 0.11, material, 'Alternating median kerb face');
    addBox(group, x + w * 0.5, 0.26, mz + medianW / 2 + 0.03, w, 0.42, 0.11, material, 'Alternating median kerb face');
  }
}

function buildGroundRoads(group) {
  // Normalized 8m x 8m asphalt tile scale for both intersecting ground roads.
  const ewAsphaltTex = createAsphaltTexture(35, 1.75);
  ewAsphaltTex.wrapS = ewAsphaltTex.wrapT = THREE.RepeatWrapping;
  ewAsphaltTex.colorSpace = THREE.SRGBColorSpace;
  const ewRoadMat = new THREE.MeshStandardMaterial({ color: PALETTE.asphalt, map: ewAsphaltTex, roughness: 0.97 });

  const nsAsphaltTex = createAsphaltTexture(1.5, 21.25);
  nsAsphaltTex.wrapS = nsAsphaltTex.wrapT = THREE.RepeatWrapping;
  nsAsphaltTex.colorSpace = THREE.SRGBColorSpace;
  const nsRoadMat = new THREE.MeshStandardMaterial({ color: PALETTE.asphalt, map: nsAsphaltTex, roughness: 0.97 });

  const concreteTex = createConcreteTexture(12, 2);
  concreteTex.wrapS = concreteTex.wrapT = THREE.RepeatWrapping;
  concreteTex.colorSpace = THREE.SRGBColorSpace;
  const curbMat = new THREE.MeshStandardMaterial({ color: PALETTE.concrete, map: concreteTex, roughness: 0.9 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd8d7ce, roughness: 0.8 });

  // 1. East-West Ground Arterial Road (x: -145..135, z center = -1.7, width = 14m)
  const ewMinX = -145, ewMaxX = 135;
  const ewLen = ewMaxX - ewMinX;
  const centerZ = -1.7, roadW = 14.0, medianW = 1.45;
  const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(ewLen, roadW), ewRoadMat);
  ewRoad.rotation.x = -Math.PI / 2;
  ewRoad.position.set((ewMinX + ewMaxX) * 0.5, 0.015, centerZ);
  ewRoad.name = 'Ground East-West arterial asphalt road';
  ewRoad.receiveShadow = true;
  group.add(ewRoad);

  // 2. Intersecting North-South Ground Road (x = -82, width = 12m, z: -135..35)
  const nsCenterX = -82.0, nsRoadW = 12.0;
  const nsMinZ = -135, nsMaxZ = 35;
  const nsLen = nsMaxZ - nsMinZ;
  const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(nsRoadW, nsLen), nsRoadMat);
  nsRoad.rotation.x = -Math.PI / 2;
  nsRoad.position.set(nsCenterX, 0.019, (nsMinZ + nsMaxZ) * 0.5);
  nsRoad.name = 'Ground North-South arterial asphalt road';
  nsRoad.receiveShadow = true;
  group.add(nsRoad);

  // Junction box bounds where the two paved roads intersect cleanly
  const juncMinX = nsCenterX - nsRoadW * 0.5; // -88
  const juncMaxX = nsCenterX + nsRoadW * 0.5; // -76
  const juncMinZ = centerZ - roadW * 0.5;     // -8.7
  const juncMaxZ = centerZ + roadW * 0.5;     // +5.3

  // Open the E-W raised median across the North-South junction so traffic crosses cleanly
  const medianGapMinX = juncMinX - 1.8; // -89.8
  const medianGapMaxX = juncMaxX + 1.8; // -74.2
  addSegmentedEWMedian(group, ewMinX, medianGapMinX, centerZ, medianW, curbMat);
  addSegmentedEWMedian(group, medianGapMaxX, ewMaxX, centerZ, medianW, curbMat);

  // Segmented E-W edge curbs (broken across the N-S road)
  for (const z of [juncMinZ - 0.18, juncMaxZ + 0.18]) {
    const leftLen = juncMinX - ewMinX;
    addBox(group, ewMinX + leftLen * 0.5, 0.15, z, leftLen, 0.3, 0.36, curbMat, 'Ground EW edge curb west');
    const rightLen = ewMaxX - juncMaxX;
    addBox(group, juncMaxX + rightLen * 0.5, 0.15, z, rightLen, 0.3, 0.36, curbMat, 'Ground EW edge curb east');
  }

  // Segmented N-S edge curbs (broken across the E-W road)
  for (const x of [juncMinX - 0.18, juncMaxX + 0.18]) {
    const northLen = juncMinZ - nsMinZ;
    addBox(group, x, 0.15, nsMinZ + northLen * 0.5, 0.36, 0.3, northLen, curbMat, 'Ground NS edge curb north');
    const southLen = nsMaxZ - juncMaxZ;
    addBox(group, x, 0.15, juncMaxZ + southLen * 0.5, 0.36, 0.3, southLen, curbMat, 'Ground NS edge curb south');
  }

  // E-W lane dashes (skipping the junction box)
  for (let x = ewMinX + 2; x < ewMaxX - 2; x += 9) {
    if (x > juncMinX - 3 && x < juncMaxX + 3) continue;
    for (const z of [centerZ - 4.4, centerZ + 4.4]) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.018, 0.13), stripeMat);
      dash.position.set(x, 0.035, z);
      group.add(dash);
    }
  }

  // N-S centerline dashes (skipping the junction box)
  for (let z = nsMinZ + 3; z < nsMaxZ - 3; z += 8.5) {
    if (z > juncMinZ - 3.5 && z < juncMaxZ + 3.5) continue;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 4.0), stripeMat);
    dash.position.set(nsCenterX, 0.036, z);
    group.add(dash);
  }

  // Junction zebra crosswalk bars on all 4 approaches
  for (let k = -4; k <= 4; k++) {
    // North & South approaches across N-S road
    for (const cz of [juncMinZ - 1.5, juncMaxZ + 1.5]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.018, 2.1), stripeMat);
      bar.position.set(nsCenterX + k * 1.15, 0.036, cz);
      group.add(bar);
    }
    // West & East approaches across E-W road
    for (const cx of [juncMinX - 1.5, juncMaxX + 1.5]) {
      if (Math.abs(k) === 0) continue; // clear of median axis
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.018, 0.55), stripeMat);
      bar.position.set(cx, 0.036, centerZ + k * 1.35);
      group.add(bar);
    }
  }

  // Twin-arm median lamps positioned cleanly on the median segments (clear of junction [-89.8..-74.2] and View 1 sign sightlines).
  for (const x of [-116, -93, -73.6, -48, -18, 12, 42, 72, 102]) {
    const z = centerZ;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.2, 9.1, 12), metal);
    shaft.position.set(x, 4.7, z);
    shaft.castShadow = true;
    shaft.name = `Ground median lamp mast ${x}`;
    group.add(shaft);
    const mastTop = new THREE.Vector3(x, 9.25, z);
    for (const side of [-1, 1]) {
      const end = new THREE.Vector3(x + side * 2.7, 9.85, z);
      addTube(group, [
        mastTop,
        mastTop.clone().add(new THREE.Vector3(side * 0.5, 0.42, 0)),
        mastTop.clone().add(new THREE.Vector3(side * 1.55, 0.72, 0)),
        end,
      ], 0.055, galvanized, `Twin median lamp arm ${x} ${side}`, 16);
      const head = new THREE.Group();
      head.position.copy(end);
      const shell = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.33), metal);
      shell.position.y = -0.06;
      head.add(shell);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.025, 0.22), lampMat);
      glass.position.y = -0.15;
      head.add(glass);
      head.name = `Median lamp luminaire ${x} ${side}`;
      group.add(head);
    }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.35, 0.5, 10), galvanized);
    base.position.set(x, 0.29, z);
    group.add(base);
  }

  buildSignGantry(group, centerZ, roadW);
}

function buildSignGantry(group, roadZ, roadW) {
  const x = -30, z0 = roadZ - roadW / 2 - 0.75, z1 = roadZ + roadW / 2 + 0.75;
  const steel = new THREE.MeshStandardMaterial({ color: 0x596168, metalness: 0.72, roughness: 0.4 });
  const footMat = new THREE.MeshStandardMaterial({ color: 0x76746d, roughness: 0.9 });
  for (const z of [z0, z1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 8.3, 12), steel);
    leg.position.set(x, 4.15, z);
    leg.castShadow = true;
    leg.name = 'Expressway sign gantry column';
    group.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 0.8), footMat);
    foot.position.set(x, 0.2, z);
    group.add(foot);
    addCylinderBetween(group, [x, 7.7, z], [x, 8.15, z], 0.22, 0.22, dark, 'Gantry column cap');
  }
  addCylinderBetween(group, [x, 8.15, z0], [x, 8.15, z1], 0.16, 0.16, steel, 'Full span sign gantry crossbeam');
  for (const z of [roadZ - 3.4, roadZ + 3.4]) {
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 1.8, 4.6),
      new THREE.MeshStandardMaterial({ color: 0x17603a, roughness: 0.7 })
    );
    panel.position.set(x + 0.03, 7.05, z);
    panel.name = 'Green expressway direction sign';
    panel.castShadow = true;
    group.add(panel);
    const signWhite = new THREE.MeshStandardMaterial({ color: 0xf0f0df, emissive: 0x101810, roughness: 0.75 });
    for (const [yy, ww] of [[7.52, 1.65], [7.13, 0.95], [6.75, 1.35]]) {
      const stroke = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.055, ww), signWhite);
      stroke.position.set(x + 0.115, yy, z);
      group.add(stroke);
    }
    for (const dz of [-1.25, 1.25]) {
      const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), galvanized);
      bolt.position.set(x + 0.13, 7.05, z + dz);
      group.add(bolt);
    }
  }
  for (const z of [z0 + 1.2, z1 - 1.2]) {
    addCylinderBetween(group, [x, 8.1, z], [x, 8.85, z], 0.035, 0.035, galvanized, 'Gantry sign hanger', 8);
  }
}

export function buildStreetFurniture() {
  const group = new THREE.Group();
  group.name = 'StreetFurnitureAndGroundRoads';
  const lampAttachments = buildRampLights(group);
  buildOverheadWires(group, lampAttachments);
  buildGroundRoads(group);
  return { group };
}

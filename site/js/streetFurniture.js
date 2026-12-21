import * as THREE from 'three';
import { WORLD, PALETTE, sampleRampFrame } from './config.js';
import { createAsphaltTexture, createConcreteTexture } from './textures.js';

const V = (p) => new THREE.Vector3(p[0], p[1], p[2]);
const metal = new THREE.MeshStandardMaterial({ color: 0x343b40, metalness: 0.78, roughness: 0.32 });
const galvanized = new THREE.MeshStandardMaterial({ color: 0x858b8e, metalness: 0.72, roughness: 0.38 });
const dark = new THREE.MeshStandardMaterial({ color: 0x202326, roughness: 0.86 });
const white = new THREE.MeshStandardMaterial({ color: 0xe9e6db, roughness: 0.72 });
const yellow = new THREE.MeshStandardMaterial({ color: 0xe0b72c, roughness: 0.72 });
const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd789, emissiveIntensity: 0.5, roughness: 0.34 });

function addBox(group, x, y, z, w, h, d, material, name) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  if (name) mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function addTube(group, points, radius, material, name, segments = 32) {
  const curve = new THREE.CatmullRomCurve3(points.map(V));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 8, false), material);
  if (name) mesh.name = name;
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

function addCylinderBetween(group, a, b, r1, r2, material, name, radial = 12) {
  const av = V(a), bv = V(b), delta = bv.clone().sub(av);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, delta.length(), radial), material);
  mesh.position.copy(av.add(bv).multiplyScalar(0.5));
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function buildRampLights(group) {
  // The posts sit just beyond the outer barrier and their swept arms reach over the carriageway.
  for (const [index, x] of [62, 94].entries()) {
    const f = sampleRampFrame(x);
    const nx = f.inwardNormal[0], nz = f.inwardNormal[2];
    const base = new THREE.Vector3(f.outer[0] - nx * 0.95, WORLD.rampDeckY + 0.08, f.outer[2] - nz * 0.95);
    const sign = Math.sign(nx || 1);
    const top = base.clone().add(new THREE.Vector3(0, 11.15, 0));
    const armEnd = top.clone().add(new THREE.Vector3(sign * 2.4, 1.18, 0));
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.19, 11.1, 16, 1), metal);
    mast.position.set(base.x, base.y + 5.55, base.z);
    mast.name = `Curved ramp lamp pole ${x}m`;
    mast.castShadow = true;
    group.add(mast);
    // Reinforced base collar and access hatch details.
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.32, 16), galvanized);
    collar.position.set(base.x, base.y + 0.2, base.z);
    group.add(collar);
    addBox(group, base.x + sign * 0.15, base.y + 0.72, base.z, 0.08, 0.46, 0.28, galvanized, `Lamp service door ${x}`);
    const armPts = [top, top.clone().add(new THREE.Vector3(sign * 0.25, 0.35, 0)),
      top.clone().add(new THREE.Vector3(sign * 1.1, 0.78, 0)),
      top.clone().add(new THREE.Vector3(sign * 1.9, 0.9, 0)), armEnd];
    addTube(group, armPts, 0.085, metal, `Swept curved lamp arm ${x}`, 28);
    // Short diagonal gusset makes the arm read as a fabricated steel fitting.
    addTube(group, [top.clone().add(new THREE.Vector3(0, -0.75, 0)),
      top.clone().add(new THREE.Vector3(sign * 0.55, 0.12, 0)),
      top.clone().add(new THREE.Vector3(sign * 1.2, 0.65, 0))], 0.045, galvanized, `Lamp arm brace ${x}`, 14);
    const head = new THREE.Group();
    head.position.copy(armEnd);
    head.rotation.z = sign * -0.08;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.16, 0.38), metal);
    housing.position.y = -0.08;
    housing.castShadow = true;
    head.add(housing);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.035, 0.27), lampMat);
    diffuser.position.set(0, -0.18, 0);
    head.add(diffuser);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.05, 0.42), galvanized);
    rim.position.y = -0.01;
    head.add(rim);
    head.name = `Ramp luminaire ${index + 1}`;
    group.add(head);
  }
  // Smaller matching fittings recede along the curve for a continuous road rhythm.
  for (const x of [38, 118, 145]) {
    const f = sampleRampFrame(x), nx = f.inwardNormal[0], nz = f.inwardNormal[2];
    const b = new THREE.Vector3(f.outer[0] - nx * 0.82, WORLD.rampDeckY + 0.05, f.outer[2] - nz * 0.82);
    const s = Math.sign(nx || 1);
    const p0 = b.clone().add(new THREE.Vector3(0, 8.8, 0));
    const pe = p0.clone().add(new THREE.Vector3(s * 1.9, 0.9, 0));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 8.8, 12));
    pole.material = metal; pole.position.set(b.x, b.y + 4.4, b.z); pole.castShadow = true; group.add(pole);
    addTube(group, [p0, p0.clone().add(new THREE.Vector3(s * 0.7, 0.62, 0)), pe], 0.055, metal, `Ramp light arm ${x}`, 18);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.28), lampMat);
    lamp.position.copy(pe).add(new THREE.Vector3(0, -0.13, 0)); group.add(lamp);
  }
}

function catenaryPoint(a, b, t, sag) {
  const p = new THREE.Vector3().lerpVectors(a, b, t);
  p.y -= 4 * sag * t * (1 - t);
  return p;
}

function buildOverheadWires(group) {
  // Main three-span utility line, deliberately silhouetted against the open View 2 sky.
  const supports = [new THREE.Vector3(15, 22, -10), new THREE.Vector3(62, 18.8, -18.5), new THREE.Vector3(96, 17.5, -23.5)];
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x20282d, metalness: 0.42, roughness: 0.48 });
  for (let strand = 0; strand < 3; strand++) {
    const offset = (strand - 1) * 0.28;
    for (let span = 0; span < supports.length - 1; span++) {
      const a = supports[span].clone().add(new THREE.Vector3(0, 0, offset));
      const b = supports[span + 1].clone().add(new THREE.Vector3(0, 0, offset));
      const points = [];
      for (let i = 0; i <= 36; i++) points.push(catenaryPoint(a, b, i / 36, span === 0 ? 2.25 : 1.1));
      const curve = new THREE.CatmullRomCurve3(points);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, strand === 1 ? 0.026 : 0.019, 6, false), wireMat);
      wire.name = `Catenary utility wire ${strand + 1} span ${span + 1}`;
      group.add(wire);
    }
  }
  // Left grounded distribution pole, crossarms, ceramic insulators, and the specified drop.
  const poleX = 15, poleZ = -10;
  const utility = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 21.3, 14));
  utility.position.set(poleX, 10.65, poleZ); utility.material = galvanized; utility.castShadow = true;
  utility.name = 'Grounded utility pole with left vertical drop'; group.add(utility);
  addCylinderBetween(group, [poleX, 20.7, poleZ - 1.05], [poleX, 20.7, poleZ + 1.05], 0.075, 0.075, metal, 'Utility top crossarm');
  addCylinderBetween(group, [poleX, 18.7, poleZ - 0.86], [poleX, 18.7, poleZ + 0.86], 0.06, 0.06, metal, 'Utility lower crossarm');
  for (const zoff of [-0.8, 0, 0.8]) {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.22, 10), white);
    ins.position.set(poleX, 20.91, poleZ + zoff); ins.rotation.x = Math.PI / 2; group.add(ins);
  }
  addTube(group, [[15.05, 20.9, -10], [15.05, 17.2, -10], [15.05, 13.6, -10], [15.05, 10.2, -10]], 0.022, wireMat, 'Left vertical utility drop wire', 28);
  // Small climbing steps and a grounded concrete footing complete the pole silhouette.
  for (let y = 1.0; y < 8; y += 0.85) addCylinderBetween(group, [14.78, y, poleZ], [15.22, y, poleZ], 0.025, 0.025, galvanized, `Pole climbing rung ${y.toFixed(1)}`, 8);
  const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 0.65, 12));
  footing.position.set(poleX, 0.325, poleZ); footing.material = dark; group.add(footing);
}

function buildGroundRoads(group) {
  const asphaltTex = createAsphaltTexture(24, 6);
  asphaltTex.wrapS = asphaltTex.wrapT = THREE.RepeatWrapping;
  asphaltTex.colorSpace = THREE.SRGBColorSpace;
  const roadMat = new THREE.MeshStandardMaterial({ color: PALETTE.asphalt, map: asphaltTex, roughness: 0.97 });
  const concreteTex = createConcreteTexture(12, 2);
  concreteTex.wrapS = concreteTex.wrapT = THREE.RepeatWrapping;
  concreteTex.colorSpace = THREE.SRGBColorSpace;
  const curbMat = new THREE.MeshStandardMaterial({ color: PALETTE.concrete, map: concreteTex, roughness: 0.9 });
  const roadXs = [-145, 135], length = roadXs[1] - roadXs[0];
  const centerZ = -1.7, roadW = 14.0, medianW = 1.45;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(length, roadW), roadMat);
  road.rotation.x = -Math.PI / 2; road.position.set((roadXs[0] + roadXs[1]) / 2, 0.015, centerZ);
  road.name = 'Ground arterial asphalt road'; road.receiveShadow = true; group.add(road);
  // Raised median with alternating black and white concrete faces and cap.
  const mz = centerZ;
  addBox(group, (roadXs[0] + roadXs[1]) / 2, 0.25, mz, length, 0.48, medianW, curbMat, 'Ground road raised median core');
  addBox(group, (roadXs[0] + roadXs[1]) / 2, 0.51, mz, length, 0.06, medianW + 0.12, white, 'Median pale concrete cap');
  for (let x = roadXs[0]; x < roadXs[1]; x += 2.7) {
    const material = Math.floor((x - roadXs[0]) / 2.7) % 2 ? dark : white;
    addBox(group, x + 1.35, 0.26, mz - medianW / 2 - 0.03, 2.7, 0.42, 0.11, material, 'Alternating median kerb face');
    addBox(group, x + 1.35, 0.26, mz + medianW / 2 + 0.03, 2.7, 0.42, 0.11, material, 'Alternating median kerb face');
  }
  // Low kerbs edge both carriageways; lane dashes and center guides provide legible scale.
  for (const z of [centerZ - roadW / 2 - 0.18, centerZ + roadW / 2 + 0.18]) {
    addBox(group, (roadXs[0] + roadXs[1]) / 2, 0.15, z, length, 0.3, 0.36, curbMat, 'Ground arterial edge curb');
  }
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd8d7ce, roughness: 0.8 });
  for (let x = roadXs[0] + 1; x < roadXs[1]; x += 9) {
    for (const z of [centerZ - 4.9, centerZ + 4.9]) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.018, 0.13), stripeMat);
      dash.position.set(x, 0.035, z); group.add(dash);
    }
  }
  // Twin-arm median lamps: tapered shaft, twin curved outreach arms, reflector heads.
  for (const x of [-108, -78, -48, -18, 12, 42, 72, 102]) {
    const z = mz;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.2, 9.1, 14));
    shaft.position.set(x, 4.7, z); shaft.material = metal; shaft.castShadow = true; shaft.name = `Ground median lamp mast ${x}`; group.add(shaft);
    const mastTop = new THREE.Vector3(x, 9.25, z);
    for (const side of [-1, 1]) {
      const end = new THREE.Vector3(x + side * 2.7, 9.85, z);
      addTube(group, [mastTop, mastTop.clone().add(new THREE.Vector3(side * 0.5, 0.42, 0)), mastTop.clone().add(new THREE.Vector3(side * 1.55, 0.72, 0)), end], 0.055, galvanized, `Twin median lamp arm ${x} ${side}`, 20);
      const head = new THREE.Group(); head.position.copy(end);
      const shell = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.33), metal); shell.position.y = -0.06; head.add(shell);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.025, 0.22), lampMat); glass.position.y = -0.15; head.add(glass);
      head.name = `Median lamp luminaire ${x} ${side}`; group.add(head);
    }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.35, 0.5, 12)); base.position.set(x, 0.29, z); base.material = galvanized; group.add(base);
  }
  buildSignGantry(group, roadXs, centerZ, roadW);
}

function buildSignGantry(group, roadXs, roadZ, roadW) {
  const x = -30, z0 = roadZ - roadW / 2 - 0.75, z1 = roadZ + roadW / 2 + 0.75;
  const steel = new THREE.MeshStandardMaterial({ color: 0x596168, metalness: 0.72, roughness: 0.4 });
  for (const z of [z0, z1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 8.3, 12));
    leg.position.set(x, 4.15, z); leg.material = steel; leg.castShadow = true; leg.name = 'Expressway sign gantry column'; group.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 0.8)); foot.position.set(x, 0.2, z); foot.material = curbMatGantry(); group.add(foot);
    addCylinderBetween(group, [x, 7.7, z], [x, 8.15, z], 0.22, 0.22, dark, 'Gantry column cap');
  }
  addCylinderBetween(group, [x, 8.15, z0], [x, 8.15, z1], 0.16, 0.16, steel, 'Full span sign gantry crossbeam');
  for (const z of [roadZ - 3.4, roadZ + 3.4]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 4.6), new THREE.MeshStandardMaterial({ color: 0x17603a, roughness: 0.7 }));
    panel.position.set(x + 0.03, 7.05, z); panel.name = 'Green expressway direction sign'; panel.castShadow = true; group.add(panel);
    // Legible high contrast route text is built as thin geometric strokes, suitable at scene scale.
    const signWhite = new THREE.MeshStandardMaterial({ color: 0xf0f0df, emissive: 0x101810, roughness: 0.75 });
    for (const [yy, ww] of [[7.52, 1.65], [7.13, 0.95], [6.75, 1.35]]) {
      const stroke = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.055, ww), signWhite);
      stroke.position.set(x + 0.115, yy, z); group.add(stroke);
    }
    for (const dz of [-1.25, 1.25]) {
      const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6)); bolt.position.set(x + 0.13, 7.05, z + dz); bolt.material = galvanized; group.add(bolt);
    }
  }
  // Hanging braces and ladder service rail.
  for (const z of [z0 + 1.2, z1 - 1.2]) addCylinderBetween(group, [x, 8.1, z], [x, 8.85, z], 0.035, 0.035, galvanized, 'Gantry sign hanger', 8);
}

function curbMatGantry() { return new THREE.MeshStandardMaterial({ color: 0x76746d, roughness: 0.9 }); }

export function buildStreetFurniture() {
  const group = new THREE.Group();
  group.name = 'StreetFurnitureAndGroundRoads';
  buildRampLights(group);
  buildOverheadWires(group);
  buildGroundRoads(group);
  return { group };
}

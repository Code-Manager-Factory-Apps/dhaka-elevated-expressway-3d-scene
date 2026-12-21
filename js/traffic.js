import * as THREE from 'three';
import { WORLD } from './config.js';

/**
 * Builds animated 3D Dhaka traffic (buses, sedans, SUVs, CNG auto-rickshaws)
 * on the crossing flyover (y = 13.5, z = -48) and the ground road (x = -82),
 * plus the hero parked white SUV at [-42, 0, -2].
 */
export function buildTraffic() {
  const group = new THREE.Group();
  group.name = 'DhakaTraffic';

  const mats = createSharedMaterials();
  const animated = [];

  // 1. Hero Parked White SUV parked on the paved north carriageway curbside lane
  //    of the East-West road (z in [-8.7, -2.425], well clear of the raised median at z = -1.7)
  const heroSUV = createSUV(0xf0f1ee, mats);
  heroSUV.group.position.set(-42, WORLD.groundY + 0.02, -7.1);
  heroSUV.group.rotation.y = Math.PI / 2;
  group.add(heroSUV.group);

  // 2. Flyover Traffic (y = 13.5, z = -48, x: -230 .. 230)
  const flyY = WORLD.flyoverY;
  const flyZ = WORLD.flyoverZ;

  const flyoverSpawns = [
    // Eastbound (+X, south half of flyover)
    { type: 'bus', color: 0x9e2a24, stripe: 0xe6e4de, x: -165, z: flyZ + 2.3, dir: 1, speed: 12.5 },
    { type: 'sedan', color: 0xd8dce0, x: -112, z: flyZ + 4.4, dir: 1, speed: 16.0 },
    { type: 'suv', color: 0x2a313a, x: -62, z: flyZ + 2.3, dir: 1, speed: 14.5 },
    { type: 'bus', color: 0x276b45, stripe: 0xd8b448, x: 18, z: flyZ + 2.3, dir: 1, speed: 12.0 },
    { type: 'sedan', color: 0x355a8a, x: 64, z: flyZ + 4.4, dir: 1, speed: 17.0 },
    { type: 'cng', x: 112, z: flyZ + 4.5, dir: 1, speed: 11.0 },
    { type: 'suv', color: 0xe8e6e0, x: 168, z: flyZ + 2.3, dir: 1, speed: 15.0 },

    // Westbound (-X, north half of flyover)
    { type: 'bus', color: 0x234c78, stripe: 0xe6e4de, x: -135, z: flyZ - 2.3, dir: -1, speed: 13.0 },
    { type: 'cng', x: -94, z: flyZ - 4.5, dir: -1, speed: 10.5 },
    { type: 'sedan', color: 0x8c2d2a, x: -45, z: flyZ - 4.4, dir: -1, speed: 16.5 },
    { type: 'suv', color: 0x7a8086, x: 8, z: flyZ - 2.3, dir: -1, speed: 15.0 },
    { type: 'bus', color: 0xa63329, stripe: 0xd8a822, x: 52, z: flyZ - 2.3, dir: -1, speed: 12.5 },
    { type: 'sedan', color: 0xe5e6e2, x: 96, z: flyZ - 4.4, dir: -1, speed: 16.0 },
    { type: 'suv', color: 0x1e2226, x: 155, z: flyZ - 2.3, dir: -1, speed: 14.5 },
  ];

  for (const spec of flyoverSpawns) {
    const vehicle = spawnVehicle(spec, mats);
    vehicle.group.position.set(spec.x, flyY, spec.z);
    vehicle.group.rotation.y = spec.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(vehicle.group);

    animated.push({
      group: vehicle.group,
      wheels: vehicle.wheels,
      wheelRadius: vehicle.wheelRadius,
      axis: 'x',
      dir: spec.dir,
      speed: spec.speed,
      min: -232,
      max: 232,
    });
  }

  // 3. Ground Road Traffic aligned with the paved North-South road at x = -82
  //    (paved width x in [-88, -76], z in [-135, +35], crossing open junction at z = -1.7)
  const groundSpawns = [
    // Southbound (+Z) centered in west paved lane (x = -84.6)
    { type: 'sedan', color: 0x26292e, x: -84.6, z: -92, dir: 1, speed: 9.5 },
    { type: 'cng', x: -84.6, z: -56, dir: 1, speed: 8.0 },
    { type: 'suv', color: 0xdcded8, x: -84.6, z: -26, dir: 1, speed: 10.0 },
    { type: 'sedan', color: 0x6f767d, x: -84.6, z: 2, dir: 1, speed: 9.5 },

    // Northbound (-Z) centered in east paved lane (x = -79.4)
    { type: 'cng', x: -79.4, z: -12, dir: -1, speed: 8.2 },
    { type: 'sedan', color: 0xe6e5e0, x: -79.4, z: -38, dir: -1, speed: 10.5 },
    { type: 'bus', color: 0x276b45, stripe: 0xe6e4de, x: -79.4, z: -74, dir: -1, speed: 8.5 },
    { type: 'suv', color: 0x2d435a, x: -79.4, z: -108, dir: -1, speed: 10.0 },
  ];

  for (const spec of groundSpawns) {
    const vehicle = spawnVehicle(spec, mats);
    vehicle.group.position.set(spec.x, WORLD.groundY + 0.02, spec.z);
    vehicle.group.rotation.y = spec.dir > 0 ? 0 : Math.PI;
    group.add(vehicle.group);

    animated.push({
      group: vehicle.group,
      wheels: vehicle.wheels,
      wheelRadius: vehicle.wheelRadius,
      axis: 'z',
      dir: spec.dir,
      speed: spec.speed,
      min: -124,
      max: 24,
    });
  }

  function update(dt) {
    const step = Math.min(Math.max(dt || 0, 0), 0.1);
    if (step === 0) return;

    for (const v of animated) {
      const delta = v.dir * v.speed * step;
      if (v.axis === 'x') {
        v.group.position.x += delta;
        if (v.group.position.x > v.max) v.group.position.x = v.min;
        else if (v.group.position.x < v.min) v.group.position.x = v.max;
      } else {
        v.group.position.z += delta;
        if (v.group.position.z > v.max) v.group.position.z = v.min;
        else if (v.group.position.z < v.min) v.group.position.z = v.max;
      }

      const spin = (v.speed * step) / v.wheelRadius;
      for (const w of v.wheels) {
        w.rotation.x += spin;
      }
    }
  }

  return { group, update };
}

function createSharedMaterials() {
  return {
    tire: new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.88, metalness: 0.05 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xbac0c6, roughness: 0.35, metalness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x1d2936, roughness: 0.15, metalness: 0.45 }),
    bumper: new THREE.MeshStandardMaterial({ color: 0x26282a, roughness: 0.7, metalness: 0.15 }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xfff8e2,
      emissive: 0xffe9b0,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    }),
    taillight: new THREE.MeshStandardMaterial({
      color: 0xc82420,
      emissive: 0x991410,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }),
    cngGreen: new THREE.MeshStandardMaterial({ color: 0x1f6e3a, roughness: 0.45, metalness: 0.18 }),
    cngRoof: new THREE.MeshStandardMaterial({ color: 0xd4a626, roughness: 0.65, metalness: 0.05 }),
    roofPod: new THREE.MeshStandardMaterial({ color: 0xd8dad6, roughness: 0.55, metalness: 0.1 }),
  };
}

function spawnVehicle(spec, mats) {
  if (spec.type === 'bus') return createBus(spec.color, spec.stripe || 0xe6e4de, mats);
  if (spec.type === 'suv') return createSUV(spec.color, mats);
  if (spec.type === 'cng') return createCNG(mats);
  return createSedan(spec.color, mats);
}

function createWheel(radius, width, mats) {
  const wheel = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, mats.tire);
  tire.castShadow = true;
  wheel.add(tire);

  const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, mats.rim);
  wheel.add(rim);

  return wheel;
}

/**
 * Solid 3D Dhaka city bus (facing +Z, wheels grounded at y = 0).
 */
function createBus(bodyColor, stripeColor, mats) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.45, metalness: 0.15 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.5, metalness: 0.1 });

  const wheelRadius = 0.48;
  const w = 2.45;
  const len = 9.2;

  // Lower body chassis
  const lower = new THREE.Mesh(new THREE.BoxGeometry(w, 1.25, len), bodyMat);
  lower.position.y = 1.05;
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);

  // Decorative side livery stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.24, len - 0.1), stripeMat);
  stripe.position.y = 1.22;
  group.add(stripe);

  // Upper window band (recessed dark glass)
  const glassBand = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 1.05, len - 0.18), mats.glass);
  glassBand.position.y = 2.18;
  group.add(glassBand);

  // Roof cap
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, len - 0.08), bodyMat);
  roof.position.y = 2.84;
  roof.castShadow = true;
  group.add(roof);

  // Roof AC unit & vents
  const ac = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.24, 2.2), mats.roofPod);
  ac.position.set(0, 3.08, 0.4);
  group.add(ac);

  // Front & rear bumpers
  for (const bz of [len / 2 + 0.02, -len / 2 - 0.02]) {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.28, 0.18), mats.bumper);
    bumper.position.set(0, 0.56, bz);
    group.add(bumper);
  }

  // Headlights & taillights
  for (const sx of [-0.85, 0.85]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.06), mats.headlight);
    hl.position.set(sx, 0.85, len / 2 + 0.02);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.06), mats.taillight);
    tl.position.set(sx, 0.92, -len / 2 - 0.02);
    group.add(tl);
  }

  // 4 wheels
  const wheels = [];
  for (const wx of [-w / 2 + 0.1, w / 2 - 0.1]) {
    for (const wz of [-2.85, 2.95]) {
      const wheel = createWheel(wheelRadius, 0.3, mats);
      wheel.position.set(wx, wheelRadius, wz);
      group.add(wheel);
      wheels.push(wheel);
    }
  }

  return { group, wheels, wheelRadius };
}

/**
 * Solid 3D SUV (used for hero parked white SUV and moving traffic, facing +Z).
 */
function createSUV(bodyColor, mats) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.38, metalness: 0.22 });

  const wheelRadius = 0.36;
  const w = 1.88;
  const len = 4.6;

  // Lower body
  const lower = new THREE.Mesh(new THREE.BoxGeometry(w, 0.68, len), bodyMat);
  lower.position.y = 0.66;
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);

  // Cabin greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.62, 2.65), bodyMat);
  cabin.position.set(0, 1.3, -0.35);
  cabin.castShadow = true;
  group.add(cabin);

  // Tinted window wrap
  const windows = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.46, 2.48), mats.glass);
  windows.position.set(0, 1.28, -0.35);
  group.add(windows);

  // Roof rails
  for (const rx of [-0.68, 0.68]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 2.1), mats.bumper);
    rail.position.set(rx, 1.64, -0.35);
    group.add(rail);
  }

  // Front grille & bumpers
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.28, 0.06), mats.bumper);
  grille.position.set(0, 0.72, len / 2 + 0.02);
  group.add(grille);

  for (const bz of [len / 2 + 0.03, -len / 2 - 0.03]) {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.2, 0.14), mats.bumper);
    bumper.position.set(0, 0.42, bz);
    group.add(bumper);
  }

  // Lights
  for (const sx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), mats.headlight);
    hl.position.set(sx, 0.74, len / 2 + 0.02);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), mats.taillight);
    tl.position.set(sx, 0.78, -len / 2 - 0.02);
    group.add(tl);
  }

  // 4 wheels
  const wheels = [];
  for (const wx of [-w / 2 + 0.08, w / 2 - 0.08]) {
    for (const wz of [-1.42, 1.42]) {
      const wheel = createWheel(wheelRadius, 0.24, mats);
      wheel.position.set(wx, wheelRadius, wz);
      group.add(wheel);
      wheels.push(wheel);
    }
  }

  return { group, wheels, wheelRadius };
}

/**
 * Solid 3D 3-box sedan (facing +Z, grounded at y = 0).
 */
function createSedan(bodyColor, mats) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.36, metalness: 0.25 });

  const wheelRadius = 0.31;
  const w = 1.76;
  const len = 4.3;

  // Lower body
  const lower = new THREE.Mesh(new THREE.BoxGeometry(w, 0.56, len), bodyMat);
  lower.position.y = 0.55;
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);

  // Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.52, 2.05), bodyMat);
  cabin.position.set(0, 1.08, -0.18);
  cabin.castShadow = true;
  group.add(cabin);

  // Windows
  const windows = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.4, 1.9), mats.glass);
  windows.position.set(0, 1.06, -0.18);
  group.add(windows);

  // Bumpers
  for (const bz of [len / 2 + 0.02, -len / 2 - 0.02]) {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.12), mats.bumper);
    bumper.position.set(0, 0.36, bz);
    group.add(bumper);
  }

  // Headlights & taillights
  for (const sx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.05), mats.headlight);
    hl.position.set(sx, 0.6, len / 2 + 0.02);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.05), mats.taillight);
    tl.position.set(sx, 0.64, -len / 2 - 0.02);
    group.add(tl);
  }

  const wheels = [];
  for (const wx of [-w / 2 + 0.08, w / 2 - 0.08]) {
    for (const wz of [-1.32, 1.32]) {
      const wheel = createWheel(wheelRadius, 0.2, mats);
      wheel.position.set(wx, wheelRadius, wz);
      group.add(wheel);
      wheels.push(wheel);
    }
  }

  return { group, wheels, wheelRadius };
}

/**
 * Solid 3D Dhaka green & yellow 3-wheeled CNG auto-rickshaw (facing +Z).
 */
function createCNG(mats) {
  const group = new THREE.Group();
  const wheelRadius = 0.23;
  const w = 1.3;

  // Rear passenger tub (green)
  const tub = new THREE.Mesh(new THREE.BoxGeometry(w, 0.62, 1.55), mats.cngGreen);
  tub.position.set(0, 0.54, -0.32);
  tub.castShadow = true;
  group.add(tub);

  // Front cowl/nose (green)
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.85), mats.cngGreen);
  nose.position.set(0, 0.58, 0.72);
  nose.castShadow = true;
  group.add(nose);

  // Windshield frame
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.08), mats.glass);
  windshield.position.set(0, 1.18, 0.52);
  windshield.rotation.x = -0.22;
  group.add(windshield);

  // Yellow canvas canopy roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.14, 1.85), mats.cngRoof);
  roof.position.set(0, 1.56, -0.18);
  roof.castShadow = true;
  group.add(roof);

  // Rear canopy back panel (yellow)
  const backCurtain = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.65, 0.1), mats.cngRoof);
  backCurtain.position.set(0, 1.18, -1.04);
  group.add(backCurtain);

  // Roof support pillars
  const pillarGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6);
  for (const px of [-w / 2 + 0.08, w / 2 - 0.08]) {
    for (const pz of [-1.02, 0.32]) {
      const p = new THREE.Mesh(pillarGeo, mats.bumper);
      p.position.set(px, 1.18, pz);
      group.add(p);
    }
  }

  // Single front headlight + rear taillights
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), mats.headlight);
  hl.rotation.x = Math.PI / 2;
  hl.position.set(0, 0.68, 1.16);
  group.add(hl);

  for (const sx of [-0.46, 0.46]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.05), mats.taillight);
    tl.position.set(sx, 0.58, -1.11);
    group.add(tl);
  }

  // 3 wheels (1 front center, 2 rear)
  const wheels = [];
  const frontWheel = createWheel(wheelRadius, 0.14, mats);
  frontWheel.position.set(0, wheelRadius, 0.92);
  group.add(frontWheel);
  wheels.push(frontWheel);

  for (const wx of [-w / 2 + 0.1, w / 2 - 0.1]) {
    const rearWheel = createWheel(wheelRadius, 0.16, mats);
    rearWheel.position.set(wx, wheelRadius, -0.78);
    group.add(rearWheel);
    wheels.push(rearWheel);
  }

  return { group, wheels, wheelRadius };
}

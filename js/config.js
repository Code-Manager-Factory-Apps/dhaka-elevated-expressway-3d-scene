export const WORLD = {
  groundY: 0,
  rampDeckY: 6.5,
  rampThick: 1.1,
  rampWidth: 14.0,
  barrierH: 0.95,
  railY: 7.95,
  flyoverZ: -48,
  flyoverY: 13.5,
  flyoverSoffitY: 11.4,
  flyoverWidth: 14.0,
  flyoverPierStep: 24
};

export const SUN_DIR = [0.71, 0.44, -0.55];

export const PALETTE = {
  skyTop: 0x2b62b0,
  skyHorizon: 0xc9def2,
  haze: 0xc8d9ea,
  asphalt: 0x3c3e42,
  concrete: 0x9b988e,
  hazardYellow: 0xd8a822,
  hazardBlack: 0x1b1c1e,
  railRed: 0x9c2c24,
  railWhite: 0xe6e4de,
  drumOrange: 0xd9561e,
  creamWall: 0xd8cdc4,
  yellowWall: 0xd8b448,
  redBand: 0xa82e2a,
  blueBlock: 0x8fa3b4
};

export function rampOuterZ(x) {
  return x <= -20
    ? 10
    : x < 15
      ? (() => { const u = (x + 20) / 35; return 10 - 20.3 * (u * u * u - 0.5 * u * u * u * u); })()
      : (() => { const t = x - 15; return -0.15 - 0.58 * t + 0.0036 * t * t; })();
}

export function rampOuterDzDx(x) {
  return x <= -20
    ? 0
    : x < 15
      ? (() => { const u = (x + 20) / 35; return -0.58 * (3 * u * u - 2 * u * u * u); })()
      : -0.58 + 0.0072 * (x - 15);
}

export function sampleRampFrame(x) {
  const oz = rampOuterZ(x);
  const slope = rampOuterDzDx(x);
  const len = Math.hypot(1, slope);
  const tx = 1 / len;
  const tz = slope / len;
  const nx = -tz;
  const nz = tx;
  const w = x >= 14 && x <= 38 ? 16.5 : WORLD.rampWidth;
  return {
    outer: [x, WORLD.rampDeckY, oz],
    inner: [x + nx * w, WORLD.rampDeckY, oz + nz * w],
    center: [x + nx * w * 0.5, WORLD.rampDeckY, oz + nz * w * 0.5],
    tangent: [tx, 0, tz],
    inwardNormal: [nx, 0, nz],
    width: w
  };
}

export const CAMERA_PRESETS = [
  { id: 'view1', label: 'View 1 — Ramp Side', pos: [-76, 7.90, 12.6], target: [-56, 10.6, -24], fov: 48, ref: './assets/ref1.jpg' },
  { id: 'view2', label: 'View 2 — Curved Ramp', pos: [24.5, 8.20, 5.4], target: [60, 10.6, -42], fov: 48, ref: './assets/ref2.jpg' },
  { id: 'aerial', label: 'Aerial Overview', pos: [-12, 74, 112], target: [6, 8, -30], fov: 46, ref: null },
  { id: 'street', label: 'Ground Street', pos: [-82, 2.4, 6], target: [-62, 9.5, -30], fov: 50, ref: null }
];

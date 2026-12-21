import * as THREE from 'three';
import { SUN_DIR, PALETTE } from './config.js';
import { createSunGlareTexture } from './textures.js';

const SKY_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldDir;

void main() {
  vWorldDir = normalize(position);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uHazeColor;
uniform float uTime;

varying vec3 vWorldDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amp * noise2D(p);
    p = rot * p * 2.05;
    amp *= 0.5;
  }
  return value;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float y = clamp(dir.y, 0.0, 1.0);

  // Rayleigh vertical sky gradient
  float gradT = pow(y, 0.58);
  vec3 sky = mix(uSkyHorizon, uSkyTop, gradT);

  // Below-horizon ground haze blend
  if (dir.y < 0.0) {
    float belowT = clamp(-dir.y * 4.0, 0.0, 1.0);
    sky = mix(uHazeColor, uHazeColor * 0.84, belowT);
  }

  // Dhaka urban horizon haze band
  float horizonBand = pow(1.0 - y, 7.0);
  sky = mix(sky, uHazeColor, horizonBand * 0.62);

  // Mie forward solar scattering
  float sunDot = max(dot(dir, uSunDir), 0.0);
  float mieBroad = pow(sunDot, 4.5) * 0.36;
  float mieMid = pow(sunDot, 24.0) * 0.45;
  float mieTight = pow(sunDot, 140.0) * 0.85;
  float sunDisc = smoothstep(0.9986, 0.9997, sunDot) * 1.5;

  vec3 mieWarm = vec3(1.0, 0.96, 0.88);
  vec3 sunWhite = vec3(1.0, 0.99, 0.95);
  sky += mieWarm * mieBroad;
  sky += mieWarm * mieMid;
  sky += sunWhite * (mieTight + sunDisc);

  // Subtle high-altitude wispy cirrus clouds
  if (dir.y > 0.03) {
    vec2 cloudUV = dir.xz / (dir.y + 0.18);
    cloudUV = vec2(cloudUV.x * 0.75 + cloudUV.y * 0.45, cloudUV.y * 1.35 - cloudUV.x * 0.3);
    cloudUV += vec2(uTime * 0.0025, uTime * 0.0012);
    float n = fbm(cloudUV * 1.15);
    float wisp = smoothstep(0.53, 0.82, n);
    float altMask = smoothstep(0.03, 0.22, dir.y) * smoothstep(0.95, 0.35, dir.y);
    vec3 cloudColor = mix(vec3(0.94, 0.96, 0.99), vec3(1.0, 0.98, 0.94), pow(sunDot, 3.0));
    sky = mix(sky, cloudColor, wisp * altMask * 0.22);
  }

  gl_FragColor = vec4(sky, 1.0);
}
`;

/**
 * Builds the physical GLSL sky dome, directional sunlight with PCF soft shadows,
 * warm hemisphere bounce lighting, exponential Dhaka haze, and additive sun glare sprites.
 *
 * @param {THREE.Scene} scene
 * @param {THREE.WebGLRenderer} [renderer]
 * @returns {{ group: THREE.Group, sunLight: THREE.DirectionalLight, update: (dt: number, elapsed: number, camera: THREE.Camera) => void }}
 */
export function buildAtmosphere(scene, renderer) {
  const group = new THREE.Group();
  group.name = 'atmosphere';

  const sunDir = new THREE.Vector3(SUN_DIR[0], SUN_DIR[1], SUN_DIR[2]).normalize();

  if (renderer) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  // Exponential urban Dhaka haze
  scene.background = new THREE.Color(PALETTE.skyHorizon);
  scene.fog = new THREE.FogExp2(PALETTE.haze, 0.0019);

  // Physical GLSL gradient sky dome with Mie scattering and wispy cirrus clouds
  const skyGeo = new THREE.SphereGeometry(620, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    uniforms: {
      uSunDir: { value: sunDir.clone() },
      uSkyTop: { value: new THREE.Color(PALETTE.skyTop) },
      uSkyHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
      uHazeColor: { value: new THREE.Color(PALETTE.haze) },
      uTime: { value: 0 },
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'skyDome';
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -10;
  skyDome.userData.exportSkip = true;
  group.add(skyDome);

  // Crisp directional sunlight with PCF soft shadows
  const sunLight = new THREE.DirectionalLight(0xfff4df, 2.75);
  sunLight.name = 'sunLight';
  sunLight.position.copy(sunDir).multiplyScalar(180).add(new THREE.Vector3(10, 6, -20));
  sunLight.target.position.set(10, 6, -20);
  sunLight.castShadow = true;
  const isCompactViewport = typeof window !== 'undefined' && window.innerWidth <= 768;
  const shadowSize = isCompactViewport ? 1024 : 2048;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.left = -125;
  sunLight.shadow.camera.right = 125;
  sunLight.shadow.camera.top = 110;
  sunLight.shadow.camera.bottom = -110;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 420;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.03;
  group.add(sunLight);
  group.add(sunLight.target);

  // Warm hemisphere bounce lighting (sky blue-white above, warm concrete/earth below)
  const hemiLight = new THREE.HemisphereLight(0x9bc4f0, 0x8a7d6b, 0.95);
  hemiLight.name = 'hemiBounceLight';
  group.add(hemiLight);

  // Subtle cool-sky fill from opposite azimuth so backlit faces stay legible
  const fillLight = new THREE.DirectionalLight(0xb8d0ea, 0.32);
  fillLight.name = 'skyFillLight';
  fillLight.position.set(-100, 55, 110);
  group.add(fillLight);

  // Camera-facing additive sun glare / bloom sprites positioned at SUN_DIR
  const glareTex = createSunGlareTexture();
  const glareAnchor = new THREE.Group();
  glareAnchor.name = 'sunGlareGroup';
  glareAnchor.userData.exportSkip = true;

  const coreMat = new THREE.SpriteMaterial({
    map: glareTex,
    color: 0xfff8e6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    transparent: true,
    opacity: 0.92,
    fog: false,
  });
  const coreSprite = new THREE.Sprite(coreMat);
  coreSprite.scale.set(190, 190, 1);
  coreSprite.userData.exportSkip = true;
  glareAnchor.add(coreSprite);

  const haloMat = new THREE.SpriteMaterial({
    map: glareTex,
    color: 0xffeed0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    transparent: true,
    opacity: 0.42,
    fog: false,
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.scale.set(420, 420, 1);
  haloSprite.userData.exportSkip = true;
  glareAnchor.add(haloSprite);

  const streakMat = new THREE.SpriteMaterial({
    map: glareTex,
    color: 0xffe4b5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    transparent: true,
    opacity: 0.22,
    fog: false,
  });
  const streakSprite = new THREE.Sprite(streakMat);
  streakSprite.scale.set(540, 130, 1);
  streakSprite.userData.exportSkip = true;
  glareAnchor.add(streakSprite);

  group.add(glareAnchor);

  const glareOffset = sunDir.clone().multiplyScalar(480);

  function update(_dt, elapsed, camera) {
    skyMat.uniforms.uTime.value = elapsed;

    if (camera) {
      skyDome.position.copy(camera.position);
      glareAnchor.position.copy(camera.position).add(glareOffset);
    }

    const pulse = 1.0 + 0.03 * Math.sin(elapsed * 1.4);
    haloSprite.scale.set(420 * pulse, 420 * pulse, 1);
    haloMat.opacity = 0.42 * (0.96 + 0.04 * Math.sin(elapsed * 1.9));
  }

  return { group, sunLight, update };
}

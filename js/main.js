import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CAMERA_PRESETS } from './config.js';
import { buildAtmosphere } from './atmosphere.js';
import { buildRamp } from './ramp.js';
import { buildFlyover } from './flyover.js';
import { buildTraffic } from './traffic.js';
import { buildView1Zone } from './view1Zone.js';
import { buildSkyline } from './skyline.js';
import { buildStreetFurniture } from './streetFurniture.js';
import { exportSceneToGLB } from './exporter.js';

const REF_ASSETS = {
  ref1: {
    src: './assets/ref1.jpg',
    alt: 'Reference photo 1 — Ramp Side'
  },
  ref2: {
    src: './assets/ref2.jpg',
    alt: 'Reference photo 2 — Curved Ramp'
  }
};

const REF_ASPECT = 1.38;

function computeResponsiveFov(baseFov, aspect) {
  if (!aspect || aspect >= REF_ASPECT) return baseFov;
  const halfRad = THREE.MathUtils.degToRad(baseFov * 0.5);
  const targetHalfTanH = Math.tan(halfRad) * REF_ASPECT;
  const vHalfRad = Math.atan(targetHalfTanH / Math.max(aspect, 0.35));
  return THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vHalfRad * 2), baseFov, 108);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function init() {
  const canvas = document.getElementById('scene-canvas');
  if (!canvas) return;

  const isCompactViewport = window.innerWidth <= 768 || (navigator.maxTouchPoints > 0 && window.innerWidth <= 900);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompactViewport ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const worldGroup = new THREE.Group();
  worldGroup.name = 'DhakaElevatedExpressway';
  scene.add(worldGroup);

  const initialPreset = CAMERA_PRESETS[0];
  let activeBaseFov = initialPreset.fov;
  const initialAspect = window.innerWidth / window.innerHeight;
  const camera = new THREE.PerspectiveCamera(
    computeResponsiveFov(activeBaseFov, initialAspect),
    initialAspect,
    0.3,
    1500
  );
  camera.position.set(...initialPreset.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  // Allow upward sightlines (view1 ~93.7°, view2 ~92.3°, street ~99.8°) while preventing inverted zenith flips
  controls.maxPolarAngle = Math.PI * 0.65;
  controls.minDistance = 2;
  controls.maxDistance = 320;
  controls.target.set(...initialPreset.target);
  controls.update();

  // Build scene modules
  const atmosphere = buildAtmosphere(scene, renderer);
  if (atmosphere?.group) worldGroup.add(atmosphere.group);

  const ramp = buildRamp();
  if (ramp?.group) worldGroup.add(ramp.group);

  const flyover = buildFlyover();
  if (flyover?.group) worldGroup.add(flyover.group);

  const traffic = buildTraffic();
  if (traffic?.group) worldGroup.add(traffic.group);

  const view1Zone = buildView1Zone();
  if (view1Zone?.group) worldGroup.add(view1Zone.group);

  const skyline = buildSkyline();
  if (skyline?.group) worldGroup.add(skyline.group);

  const streetFurniture = buildStreetFurniture();
  if (streetFurniture?.group) worldGroup.add(streetFurniture.group);

  // Camera transition state
  let transition = null;
  controls.addEventListener('start', () => {
    transition = null;
  });

  // UI Elements
  const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));
  const btnInfoToggle = document.getElementById('btn-info-toggle');
  const btnInfoClose = document.getElementById('btn-info-close');
  const infoCard = document.getElementById('info-card');

  const btnRefToggle = document.getElementById('btn-ref-toggle');
  const btnRefClose = document.getElementById('btn-ref-close');
  const refPanel = document.getElementById('ref-panel');
  const refPreviewImg = document.getElementById('ref-preview-img');
  const refTabs = Array.from(document.querySelectorAll('.ref-tab'));
  const btnRefOverlay = document.getElementById('btn-ref-overlay');
  const refOpacityInput = document.getElementById('ref-opacity');
  const refOverlayLayer = document.getElementById('ref-overlay-layer');
  const refOverlayImg = document.getElementById('ref-overlay-img');

  const btnExportGlb = document.getElementById('btn-export-glb');
  const exportBtnLabel = document.getElementById('export-btn-label');
  const statusToast = document.getElementById('status-toast');

  let toastTimer = null;
  function showToast(message, durationMs = 2600) {
    if (!statusToast) return;
    statusToast.textContent = message;
    statusToast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      statusToast.classList.add('hidden');
    }, durationMs);
  }

  let activeRefKey = 'ref1';
  let isOverlayActive = false;

  function setActiveRef(refKey) {
    if (!REF_ASSETS[refKey]) return;
    activeRefKey = refKey;
    const asset = REF_ASSETS[refKey];
    if (refPreviewImg) {
      refPreviewImg.src = asset.src;
      refPreviewImg.alt = asset.alt;
    }
    if (refOverlayImg) {
      refOverlayImg.src = asset.src;
    }
    refTabs.forEach((tab) => {
      const match = tab.dataset.ref === refKey;
      tab.classList.toggle('active', match);
      tab.setAttribute('aria-selected', match ? 'true' : 'false');
    });
  }

  function setRefPanelOpen(open) {
    if (!refPanel || !btnRefToggle) return;
    refPanel.classList.toggle('hidden', !open);
    btnRefToggle.setAttribute('aria-pressed', open ? 'true' : 'false');
    if (!open && isOverlayActive) {
      setOverlayActive(false);
    }
  }

  function setOverlayActive(active) {
    isOverlayActive = active;
    if (btnRefOverlay) {
      btnRefOverlay.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (refOverlayLayer) {
      refOverlayLayer.classList.toggle('hidden', !active);
    }
  }

  function setInfoOpen(open) {
    if (!infoCard || !btnInfoToggle) return;
    infoCard.classList.toggle('hidden', !open);
    btnInfoToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function selectPreset(presetId, instant = false) {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    activeBaseFov = preset.fov;
    const targetFov = computeResponsiveFov(activeBaseFov, camera.aspect);

    presetBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.preset === preset.id);
    });

    if (preset.ref) {
      const refKey = preset.ref.includes('ref2') ? 'ref2' : 'ref1';
      setActiveRef(refKey);
    }

    if (instant) {
      transition = null;
      camera.position.set(...preset.pos);
      controls.target.set(...preset.target);
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
      controls.update();
      return;
    }

    transition = {
      elapsed: 0,
      duration: 0.85,
      fromPos: camera.position.clone(),
      toPos: new THREE.Vector3(...preset.pos),
      fromTarget: controls.target.clone(),
      toTarget: new THREE.Vector3(...preset.target),
      fromFov: camera.fov,
      toFov: targetFov
    };
  }

  // Event listeners
  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectPreset(btn.dataset.preset);
    });
  });

  if (btnInfoToggle) {
    btnInfoToggle.addEventListener('click', () => {
      const isOpen = !infoCard.classList.contains('hidden');
      setInfoOpen(!isOpen);
    });
  }

  if (btnInfoClose) {
    btnInfoClose.addEventListener('click', () => setInfoOpen(false));
  }

  if (btnRefToggle) {
    btnRefToggle.addEventListener('click', () => {
      const isOpen = !refPanel.classList.contains('hidden');
      setRefPanelOpen(!isOpen);
    });
  }

  if (btnRefClose) {
    btnRefClose.addEventListener('click', () => setRefPanelOpen(false));
  }

  refTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      setActiveRef(tab.dataset.ref);
    });
  });

  if (btnRefOverlay) {
    btnRefOverlay.addEventListener('click', () => {
      setOverlayActive(!isOverlayActive);
    });
  }

  if (refOpacityInput && refOverlayImg) {
    const updateOpacity = () => {
      refOverlayImg.style.opacity = String(Number(refOpacityInput.value) / 100);
    };
    refOpacityInput.addEventListener('input', updateOpacity);
    updateOpacity();
  }

  if (btnExportGlb) {
    btnExportGlb.addEventListener('click', async () => {
      btnExportGlb.disabled = true;
      if (exportBtnLabel) exportBtnLabel.textContent = 'Exporting…';
      showToast('Generating binary .glb model…', 4000);

      try {
        const result = await exportSceneToGLB(worldGroup, 'dhaka-elevated-expressway.glb');
        const mb = (result.byteLength / (1024 * 1024)).toFixed(2);
        showToast(`Downloaded ${result.filename} (${mb} MB)`);
      } catch (err) {
        console.error('GLB export failed:', err);
        showToast('GLB export failed — see console');
      } finally {
        btnExportGlb.disabled = false;
        if (exportBtnLabel) exportBtnLabel.textContent = 'Download .GLB';
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.key >= '1' && e.key <= '4') {
      const idx = Number(e.key) - 1;
      if (CAMERA_PRESETS[idx]) {
        selectPreset(CAMERA_PRESETS[idx].id);
      }
    } else if (e.key === 'r' || e.key === 'R') {
      const isOpen = !refPanel.classList.contains('hidden');
      setRefPanelOpen(!isOpen);
    } else if (e.key === 'i' || e.key === 'I') {
      const isOpen = !infoCard.classList.contains('hidden');
      setInfoOpen(!isOpen);
    }
  });

  window.addEventListener('resize', () => {
    const compact = window.innerWidth <= 768 || (navigator.maxTouchPoints > 0 && window.innerWidth <= 900);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2));
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.fov = computeResponsiveFov(activeBaseFov, camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Render loop
  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.1);
    const elapsed = clock.elapsedTime;

    if (transition) {
      transition.elapsed += dt;
      const rawT = Math.min(transition.elapsed / transition.duration, 1);
      const t = easeInOutCubic(rawT);

      camera.position.lerpVectors(transition.fromPos, transition.toPos, t);
      controls.target.lerpVectors(transition.fromTarget, transition.toTarget, t);
      const nextFov = THREE.MathUtils.lerp(transition.fromFov, transition.toFov, t);
      if (Math.abs(camera.fov - nextFov) > 0.01) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }

      if (rawT >= 1) {
        transition = null;
      }
    }

    controls.update();
    if (camera.position.y < 0.6) {
      camera.position.y = 0.6;
    }

    if (atmosphere?.update) atmosphere.update(dt, elapsed, camera);
    if (ramp?.update) ramp.update(dt, elapsed);
    if (traffic?.update) traffic.update(dt, elapsed);

    renderer.render(scene, camera);
  }

  // Ensure initial UI state matches View 1
  setActiveRef('ref1');
  animate();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

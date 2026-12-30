/**
 * Ultra-Low-Resource Render-on-Demand 3D Carton Viewer
 *
 * Resource Guarantees:
 * - Lazy-loads Three.js & OrbitControls ONLY when 3D mode is activated.
 * - Zero continuous requestAnimationFrame loop when idle (0% CPU/GPU while static).
 * - Disposes all BufferGeometries & Materials immediately upon rebuild.
 * - Capped pixelRatio (<= 1.75) and low-power WebGL context preference.
 */

import { createCartonAssembly } from './rig-builder.js';
import { getFoldRig, supports3DFold } from './rigs-index.js';

let THREE = null;
let OrbitControls = null;
let loadPromise = null;

let renderer = null;
let scene = null;
let camera = null;
let controls = null;
let gridHelper = null;
let cartonHolder = null;
let activeAssembly = null;
let hostEl = null;
let resizeObserver = null;

let isSuspended = true;
let renderPending = false;
let dampingRaf = null;
let playRaf = null;
let isPlaying = false;
let playDirection = 1;
let currentProgress = 0.85;
let lastBoxId = null;

let onStateCallback = null;

async function ensureThreeLoaded() {
  if (THREE && OrbitControls) return;
  if (!loadPromise) {
    loadPromise = Promise.all([
      import('three'),
      import('three/addons/controls/OrbitControls.js')
    ]).then(([threeMod, orbitMod]) => {
      THREE = threeMod;
      OrbitControls = orbitMod.OrbitControls;
    });
  }
  await loadPromise;
}

function requestRender() {
  if (isSuspended || !renderer || !scene || !camera) return;
  if (renderPending) return;
  renderPending = true;
  requestAnimationFrame(() => {
    renderPending = false;
    if (isSuspended || !renderer) return;
    if (controls && controls.enableDamping) {
      const changed = controls.update();
      renderer.render(scene, camera);
      if (changed && !dampingRaf) {
        dampingRaf = requestAnimationFrame(() => {
          dampingRaf = null;
          requestRender();
        });
      }
    } else {
      renderer.render(scene, camera);
    }
  });
}

function syncSceneTheme() {
  if (!THREE || !scene || !gridHelper) return;
  const root = document.documentElement;
  const isDark = root.getAttribute('data-theme') === 'dark' ||
    (!root.getAttribute('data-theme') && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);

  gridHelper.material.color.set(isDark ? 0x4a463f : 0xc8c2b8);
  gridHelper.material.opacity = isDark ? 0.35 : 0.45;
  requestRender();
}

export async function mountViewer3D(containerEl, onStateChange = null) {
  onStateCallback = onStateChange;
  await ensureThreeLoaded();

  if (!renderer) {
    hostEl = containerEl;
    scene = new THREE.Scene();

    camera = new THREE.PerspectiveCamera(38, 1, 1, 15000);
    camera.position.set(280, 220, 320);

    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'low-power'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = 'three-canvas';
    hostEl.appendChild(renderer.domElement);

    // Clean, shadow-free three-point studio lighting for crisp crease visibility
    const hemiLight = new THREE.HemisphereLight(0xfffdf9, 0x8d8478, 1.05);
    hemiLight.position.set(0, 600, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.95);
    keyLight.position.set(320, 520, 380);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf4f1ea, 0.42);
    fillLight.position.set(-360, 220, -280);
    scene.add(fillLight);

    gridHelper = new THREE.GridHelper(900, 18, 0x888888, 0x888888);
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.4;
    gridHelper.position.y = -1.5;
    scene.add(gridHelper);

    cartonHolder = new THREE.Group();
    scene.add(cartonHolder);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.12;
    controls.rotateSpeed = 0.75;
    controls.zoomSpeed = 0.9;
    controls.panSpeed = 0.75;
    controls.maxDistance = 5000;
    controls.minDistance = 40;
    controls.addEventListener('change', requestRender);

    resizeObserver = new ResizeObserver(() => resizeViewer3D());
    resizeObserver.observe(hostEl);
  }

  isSuspended = false;
  resizeViewer3D();
  syncSceneTheme();
}

export function resizeViewer3D() {
  if (!renderer || !camera || !hostEl) return;
  const w = Math.max(100, hostEl.clientWidth);
  const h = Math.max(100, hostEl.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  requestRender();
}

export function fitCameraToCarton() {
  if (!THREE || !camera || !controls || !cartonHolder) return;
  const box = new THREE.Box3().setFromObject(cartonHolder);
  if (box.isEmpty()) return;

  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 60);

  const fovRad = (camera.fov * Math.PI) / 180;
  const dist = (maxDim / (2 * Math.tan(fovRad / 2))) * 1.42;

  controls.target.copy(center);
  camera.position.set(
    center.x + dist * 0.72,
    center.y + dist * 0.62,
    center.z + dist * 0.82
  );
  camera.near = Math.max(1, dist / 100);
  camera.far = Math.max(5000, dist * 12);
  camera.updateProjectionMatrix();

  if (gridHelper) {
    const gridSpan = Math.max(500, Math.ceil((maxDim * 2.4) / 100) * 100);
    gridHelper.scale.setScalar(gridSpan / 900);
    gridHelper.position.set(center.x, box.min.y - 1.2, center.z);
  }

  controls.update();
  requestRender();
}

export function updateCarton3DFromRig(rig, options = {}) {
  if (!THREE || !cartonHolder) return null;
  stopFoldAnimation();

  if (activeAssembly) {
    cartonHolder.remove(activeAssembly.rootWrapper);
    activeAssembly.dispose();
    activeAssembly = null;
  }

  if (!rig || !rig.root) {
    lastBoxId = null;
    requestRender();
    return { supported: false };
  }

  activeAssembly = createCartonAssembly(THREE, rig, {
    caliper: options.caliper,
    fillColor: options.fillColor,
    customCutouts: options.customCutouts
  });
  cartonHolder.add(activeAssembly.rootWrapper);

  if (typeof options.foldProgress === 'number') {
    currentProgress = options.foldProgress;
  }
  const clash = activeAssembly.setFoldProgress(currentProgress);

  const box = new THREE.Box3().setFromObject(activeAssembly.rootWrapper);
  if (!box.isEmpty()) {
    const center = box.getCenter(new THREE.Vector3());
    activeAssembly.rootWrapper.position.x -= center.x;
    activeAssembly.rootWrapper.position.z -= center.z;
    activeAssembly.rootWrapper.position.y -= box.min.y;
  }

  const rigKey = options.rigKey || '__custom_rig__';
  if (rigKey !== lastBoxId || options.forceFit) {
    lastBoxId = rigKey;
    fitCameraToCarton();
  } else if (gridHelper) {
    gridHelper.position.y = -1.2;
  }

  requestRender();
  const statePayload = {
    supported: true,
    progress: currentProgress,
    isPlaying,
    clash,
    diagnostics: rig.diagnostics || null
  };
  if (onStateCallback) onStateCallback(statePayload);
  return statePayload;
}

export function updateCarton3D(boxId, values, options = {}) {
  if (!THREE || !cartonHolder) return null;
  if (!supports3DFold(boxId)) {
    stopFoldAnimation();
    if (activeAssembly) {
      cartonHolder.remove(activeAssembly.rootWrapper);
      activeAssembly.dispose();
      activeAssembly = null;
    }
    lastBoxId = null;
    requestRender();
    return { supported: false };
  }

  const rig = getFoldRig(boxId, values, options.caliper, options);
  return updateCarton3DFromRig(rig, { ...options, rigKey: boxId });
}

export function setFoldProgress3D(progress01) {
  currentProgress = Math.max(0, Math.min(1, Number(progress01) || 0));
  if (!activeAssembly) return null;

  activeAssembly.rootWrapper.position.set(0, 0, 0);
  const clash = activeAssembly.setFoldProgress(currentProgress);
  const box = new THREE.Box3().setFromObject(activeAssembly.rootWrapper);
  if (!box.isEmpty()) {
    const center = box.getCenter(new THREE.Vector3());
    activeAssembly.rootWrapper.position.x -= center.x;
    activeAssembly.rootWrapper.position.z -= center.z;
    activeAssembly.rootWrapper.position.y -= box.min.y;
  }

  requestRender();
  const payload = { supported: true, progress: currentProgress, isPlaying, clash };
  if (onStateCallback) onStateCallback(payload);
  return payload;
}

export function updateBoardColor3D(hexStock) {
  if (!activeAssembly) return;
  activeAssembly.updateBoardColor(hexStock);
  requestRender();
}

export function notifyThemeChanged3D() {
  syncSceneTheme();
}

export function stopFoldAnimation() {
  isPlaying = false;
  if (playRaf) {
    cancelAnimationFrame(playRaf);
    playRaf = null;
  }
}

export function toggleFoldAnimation(onTickProgress) {
  if (!activeAssembly) return false;
  if (isPlaying) {
    stopFoldAnimation();
    if (onStateCallback) {
      onStateCallback({ supported: true, progress: currentProgress, isPlaying: false });
    }
    return false;
  }

  isPlaying = true;
  if (currentProgress >= 0.99) playDirection = -1;
  else if (currentProgress <= 0.01) playDirection = 1;

  let lastTs = performance.now();
  const durationMs = 1800;

  const step = (now) => {
    if (!isPlaying || isSuspended) return;
    const dt = Math.min(64, now - lastTs);
    lastTs = now;
    let nextP = currentProgress + (playDirection * dt) / durationMs;

    if (nextP >= 1) {
      nextP = 1;
      isPlaying = false;
    } else if (nextP <= 0) {
      nextP = 0;
      isPlaying = false;
    }

    if (onTickProgress) onTickProgress(nextP);
    setFoldProgress3D(nextP);

    if (isPlaying) {
      playRaf = requestAnimationFrame(step);
    } else {
      playRaf = null;
    }
  };

  playRaf = requestAnimationFrame(step);
  return true;
}

export function suspendViewer3D() {
  stopFoldAnimation();
  isSuspended = true;
  if (dampingRaf) {
    cancelAnimationFrame(dampingRaf);
    dampingRaf = null;
  }
}

export { supports3DFold };

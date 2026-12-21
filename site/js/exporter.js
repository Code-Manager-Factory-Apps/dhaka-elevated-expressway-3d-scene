import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/GLTFExporter.js';

/**
 * Exports a Three.js Group/Scene to a binary .glb file and triggers a browser download.
 * Objects marked with `userData.exportSkip === true` (e.g. sky dome, sun glare sprites)
 * are temporarily hidden so they are excluded via `onlyVisible: true`.
 *
 * @param {THREE.Object3D} worldGroup
 * @param {string} [filename='dhaka-elevated-expressway.glb']
 * @returns {Promise<{ blob: Blob, filename: string, byteLength: number }>}
 */
export async function exportSceneToGLB(worldGroup, filename = 'dhaka-elevated-expressway.glb') {
  if (!worldGroup) {
    throw new Error('exportSceneToGLB: worldGroup is required');
  }

  const skipped = [];
  worldGroup.traverse((obj) => {
    if (obj.userData && obj.userData.exportSkip === true && obj.visible) {
      skipped.push({ obj, visible: obj.visible });
      obj.visible = false;
    }
  });

  const exporter = new GLTFExporter();

  try {
    const buffer = await exporter.parseAsync(worldGroup, {
      binary: true,
      onlyVisible: true,
      includeCustomExtensions: false
    });

    const blob = new Blob([buffer], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    // Revoke after a short delay to ensure the download starts cleanly in all browsers
    setTimeout(() => URL.revokeObjectURL(url), 4000);

    return {
      blob,
      filename,
      byteLength: blob.size
    };
  } finally {
    for (let i = 0; i < skipped.length; i++) {
      skipped[i].obj.visible = skipped[i].visible;
    }
  }
}

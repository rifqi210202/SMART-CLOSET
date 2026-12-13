import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import type { GlbExportOptions, GlbExportResult } from '../types/smartCloset';
import type { SmartClosetRig } from './buildSmartClosetModel';

/**
 * Generates standard glTF-compatible THREE.AnimationClip keyframes for the Smart Closet rig:
 * - Lid_AutoOpen: smooth 0° -> 96° -> 0° automatic lid actuation
 * - Seat_Lift: ergonomic smart seat lift 0° -> 88° -> 0°
 * - Bidet_NozzleCycle: dust flap opening + dual stainless-steel nozzle extension & massage stroke
 * - RotaryDial_Spin: side rotary dial cycling through all 5 positions
 */
export function buildSmartClosetAnimationClips(): THREE.AnimationClip[] {
  const qClosed = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0));
  const qLidOpen = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.66, 0, 0));
  const qSeatOpen = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.52, 0, 0));

  const lidClip = new THREE.AnimationClip('Lid_AutoOpen', 3.0, [
    new THREE.QuaternionKeyframeTrack(
      'SmartLidPivot.quaternion',
      [0, 1.1, 2.0, 3.0],
      [
        qClosed.x, qClosed.y, qClosed.z, qClosed.w,
        qLidOpen.x, qLidOpen.y, qLidOpen.z, qLidOpen.w,
        qLidOpen.x, qLidOpen.y, qLidOpen.z, qLidOpen.w,
        qClosed.x, qClosed.y, qClosed.z, qClosed.w,
      ],
    ),
  ]);

  const seatClip = new THREE.AnimationClip('Seat_Lift', 3.0, [
    new THREE.QuaternionKeyframeTrack(
      'SmartLidPivot.quaternion',
      [0, 0.8, 2.2, 3.0],
      [
        qClosed.x, qClosed.y, qClosed.z, qClosed.w,
        qLidOpen.x, qLidOpen.y, qLidOpen.z, qLidOpen.w,
        qLidOpen.x, qLidOpen.y, qLidOpen.z, qLidOpen.w,
        qClosed.x, qClosed.y, qClosed.z, qClosed.w,
      ],
    ),
    new THREE.QuaternionKeyframeTrack(
      'SmartSeatPivot.quaternion',
      [0, 0.5, 1.3, 2.1, 3.0],
      [
        qClosed.x, qClosed.y, qClosed.z, qClosed.w,
        qClosed.x, qClosed.y, qClosed.z, qClosed.w,
        qSeatOpen.x, qSeatOpen.y, qSeatOpen.z, qSeatOpen.w,
        qSeatOpen.x, qSeatOpen.y, qSeatOpen.z, qSeatOpen.w,
        qClosed.x, qClosed.y, qClosed.z, qClosed.w,
      ],
    ),
  ]);

  const qFlapClosed = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0));
  const qFlapOpen = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.01, 0, 0));
  const cosA = Math.cos(0.56);
  const sinA = Math.sin(0.56);
  const wandPt = (x: number, ext: number) => [x, -0.001 - ext * sinA, -0.004 + ext * cosA];

  const bidetClip = new THREE.AnimationClip('Bidet_NozzleCycle', 3.6, [
    new THREE.QuaternionKeyframeTrack(
      'BidetDustFlapPivot.quaternion',
      [0, 0.35, 3.25, 3.6],
      [
        qFlapClosed.x, qFlapClosed.y, qFlapClosed.z, qFlapClosed.w,
        qFlapOpen.x, qFlapOpen.y, qFlapOpen.z, qFlapOpen.w,
        qFlapOpen.x, qFlapOpen.y, qFlapOpen.z, qFlapOpen.w,
        qFlapClosed.x, qFlapClosed.y, qFlapClosed.z, qFlapClosed.w,
      ],
    ),
    new THREE.VectorKeyframeTrack(
      'RearBidetNozzle.position',
      [0, 0.8, 1.5, 2.2, 2.8, 3.2, 3.6],
      [
        ...wandPt(-0.010, 0),
        ...wandPt(-0.010, 0.112),
        ...wandPt(-0.010, 0.124),
        ...wandPt(-0.010, 0.100),
        ...wandPt(-0.010, 0.112),
        ...wandPt(-0.010, 0),
        ...wandPt(-0.010, 0),
      ],
    ),
    new THREE.VectorKeyframeTrack(
      'FeminineBidetNozzle.position',
      [0, 0.8, 1.5, 2.2, 2.8, 3.2, 3.6],
      [
        ...wandPt(0.010, 0),
        ...wandPt(0.010, 0.103),
        ...wandPt(0.010, 0.103),
        ...wandPt(0.010, 0.103),
        ...wandPt(0.010, 0.103),
        ...wandPt(0.010, 0),
        ...wandPt(0.010, 0),
      ],
    ),
  ]);

  const qDial0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -2.2));
  const qDial1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -1.1));
  const qDial2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0));
  const qDial3 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 1.1));
  const qDial4 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 2.2));

  const knobClip = new THREE.AnimationClip('RotaryDial_Spin', 2.4, [
    new THREE.QuaternionKeyframeTrack(
      'RotaryKnobSpinner.quaternion',
      [0, 0.6, 1.2, 1.8, 2.4],
      [
        qDial0.x, qDial0.y, qDial0.z, qDial0.w,
        qDial1.x, qDial1.y, qDial1.z, qDial1.w,
        qDial2.x, qDial2.y, qDial2.z, qDial2.w,
        qDial3.x, qDial3.y, qDial3.z, qDial3.w,
        qDial4.x, qDial4.y, qDial4.z, qDial4.w,
      ],
    ),
  ]);

  return [lidClip, seatClip, bidetClip, knobClip];
}

/**
 * Validates that an ArrayBuffer starts with the binary glTF 2.0 magic header ("glTF" = 0x46546C67).
 */
export function isValidGlbHeader(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  const declaredLength = view.getUint32(8, true);
  return magic === 0x46546c67 && version === 2 && declaredLength === buffer.byteLength;
}

/**
 * Exports the full 3D Smart Closet rig (optionally including Wall Remote & baked AnimationClips)
 * into a downloadable binary `.glb` (or JSON `.gltf`) file.
 */
export async function exportSmartClosetToGlb(
  rig: SmartClosetRig,
  options: GlbExportOptions,
): Promise<GlbExportResult> {
  const exporter = new GLTFExporter();
  const exportRoot = new THREE.Group();
  exportRoot.name = 'SmartCloset_Complete_3D';

  // Clone toilet unit cleanly (excluding runtime transient particle instanced meshes)
  const toiletClone = rig.toiletGroup.clone(true);
  const toRemove: THREE.Object3D[] = [];
  toiletClone.traverse((obj) => {
    if (
      obj.name === 'BidetWaterSprayParticles' ||
      obj.name === 'WarmAirDryerStream' ||
      obj.name === 'CycloneFlushVortex' ||
      obj instanceof THREE.PointLight
    ) {
      toRemove.push(obj);
    }
  });
  for (const obj of toRemove) {
    obj.parent?.remove(obj);
  }
  // Reset animated parts to clean resting pose inside the exported GLB
  const lid = toiletClone.getObjectByName('SmartLidPivot');
  if (lid) lid.rotation.set(0, 0, 0);
  const seat = toiletClone.getObjectByName('SmartSeatPivot');
  if (seat) seat.rotation.set(0, 0, 0);
  const flap = toiletClone.getObjectByName('BidetDustFlapPivot');
  if (flap) flap.rotation.set(0, 0, 0);
  const rearWand = toiletClone.getObjectByName('RearBidetNozzle');
  if (rearWand) rearWand.position.set(-0.010, -0.001, -0.004);
  const femWand = toiletClone.getObjectByName('FeminineBidetNozzle');
  if (femWand) femWand.position.set(0.010, -0.001, -0.004);

  exportRoot.add(toiletClone);

  if (options.includeWallRemote) {
    const remoteClone = rig.wallRemoteGroup.clone(true);
    exportRoot.add(remoteClone);
  }

  let meshCount = 0;
  exportRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh) meshCount += 1;
  });

  const clips = options.includeAnimations ? buildSmartClosetAnimationClips() : [];

  const result = await new Promise<ArrayBuffer | Record<string, unknown>>((resolve, reject) => {
    exporter.parse(
      exportRoot,
      (output) => resolve(output),
      (err) => reject(err),
      {
        binary: options.binary,
        animations: clips,
        onlyVisible: false,
      },
    );
  });

  const fileName = options.binary
    ? 'smart-closet-gb-3d-complete.glb'
    : 'smart-closet-gb-3d-complete.gltf';

  let blob: Blob;
  let byteLength: number;

  if (options.binary && result instanceof ArrayBuffer) {
    if (!isValidGlbHeader(result)) {
      throw new Error('Header biner GLB tidak valid.');
    }
    byteLength = result.byteLength;
    blob = new Blob([result], { type: 'model/gltf-binary' });
  } else {
    const jsonString = JSON.stringify(result, null, 2);
    byteLength = new TextEncoder().encode(jsonString).byteLength;
    blob = new Blob([jsonString], { type: 'model/gltf+json' });
  }

  // Trigger browser download safely (no window.open)
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return {
    fileName,
    byteLength,
    meshCount,
    animationNames: clips.map((c) => c.name),
  };
}

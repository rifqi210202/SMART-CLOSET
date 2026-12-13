import * as THREE from 'three';
import {
  createBraidedHoseTexture,
  createBrushedNozzleMetalTexture,
  createGbLogoTexture,
  createKnurledBumpTexture,
  createLedDisplayBundle,
  createRemoteButtonTexture,
  createRemoteFaceplateTexture,
  createRotaryIconsTexture,
  createSpunMetalTexture,
  type LedDisplayCanvasBundle,
} from './proceduralTextures';
import type { WallRemoteButtonId } from '../types/smartCloset';

export interface SmartClosetRig {
  root: THREE.Group;
  toiletGroup: THREE.Group;
  wallRemoteGroup: THREE.Group;
  lidPivot: THREE.Group;
  seatPivot: THREE.Group;
  nozzleFlapPivot: THREE.Group;
  rearNozzleGroup: THREE.Group;
  feminineNozzleGroup: THREE.Group;
  rotaryKnobSpinner: THREE.Group;
  rotaryHaloMat: THREE.MeshStandardMaterial;
  rotaryBarMat: THREE.MeshStandardMaterial;
  seatHeatOverlayMat: THREE.MeshStandardMaterial;
  dryerGlowMat: THREE.MeshStandardMaterial;
  footSensorLensMat: THREE.MeshStandardMaterial;
  footSensorRingMesh: THREE.Mesh;
  footSensorRingMat: THREE.MeshBasicMaterial;
  bowlWaterMesh: THREE.Mesh;
  bowlVortexMesh: THREE.Mesh;
  bowlVortexMat: THREE.MeshStandardMaterial;
  bowlNightLight: THREE.PointLight;
  bowlNightLightMeshMat: THREE.MeshStandardMaterial;
  waterSprayMesh: THREE.InstancedMesh;
  dryerAirMesh: THREE.InstancedMesh;
  remoteButtonMeshes: Record<WallRemoteButtonId, THREE.Mesh>;
  ledDisplay: LedDisplayCanvasBundle;
  interactables: THREE.Object3D[];
  dispose: () => void;
}

/**
 * Evaluates a smooth closed contour matching the reference smart closet:
 * - Elongated ergonomic oval at the front (+Z)
 * - Softly squared rounded-rectangle at the rear (-Z)
 */
function sampleToiletOutline(
  angle: number,
  halfWidth: number,
  frontLen: number,
  rearLen: number,
): [number, number] {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  if (c >= 0) {
    // Smooth oval front half
    const x = s * halfWidth;
    const z = c * frontLen;
    return [x, z];
  }
  // Soft superellipse rear half (exponent 3.4 gives sleek rounded corners)
  const p = 3.4;
  const absS = Math.abs(s);
  const absC = Math.abs(c);
  const denom = Math.pow(Math.pow(absS, p) + Math.pow(absC, p), 1 / p) || 1;
  const x = (s / denom) * halfWidth;
  const z = (c / denom) * rearLen;
  return [x, z];
}

/**
 * Builds the sculpted one-piece porcelain toilet body with:
 * - Smooth tapered front & side walls
 * - Sculpted rear undercut matching Left/Right Side Views
 * - Recessed hollow inner bowl with rimless lip & deep water trap funnel
 */
function buildPorcelainBodyGeometry(): THREE.BufferGeometry {
  const segU = 72;
  const outerRings = [
    // [y, halfW, frontZ, rearZ]
    { y: 0.0, w: 0.162, f: 0.228, r: 0.268 },
    { y: 0.035, w: 0.172, f: 0.258, r: 0.272 },
    { y: 0.09, w: 0.18, f: 0.285, r: 0.278 },
    { y: 0.17, w: 0.188, f: 0.308, r: 0.295 },
    { y: 0.26, w: 0.193, f: 0.324, r: 0.322 },
    { y: 0.34, w: 0.196, f: 0.335, r: 0.336 },
    { y: 0.388, w: 0.196, f: 0.339, r: 0.338 },
    { y: 0.402, w: 0.192, f: 0.336, r: 0.336 },
  ];

  // Inner bowl rings descending from rim into deep trap basin
  const innerRings = [
    // [y, halfW, frontZ, rearZ, zShift]
    { y: 0.402, w: 0.164, f: 0.306, r: 0.172, shift: 0.028 },
    { y: 0.382, w: 0.158, f: 0.296, r: 0.162, shift: 0.028 },
    { y: 0.335, w: 0.146, f: 0.272, r: 0.148, shift: 0.024 },
    { y: 0.275, w: 0.124, f: 0.232, r: 0.132, shift: 0.014 },
    { y: 0.215, w: 0.095, f: 0.175, r: 0.112, shift: 0.0 },
    { y: 0.162, w: 0.068, f: 0.112, r: 0.088, shift: -0.015 },
    { y: 0.125, w: 0.044, f: 0.068, r: 0.062, shift: -0.025 },
  ];

  const allRings: Array<Array<[number, number, number]>> = [];

  for (const ring of outerRings) {
    const pts: Array<[number, number, number]> = [];
    // Smoothly carve recessed technical cavity on the rear face matching Tampak Belakang photo
    const yCavityFactor =
      ring.y >= 0.032 && ring.y <= 0.365
        ? Math.sin(((ring.y - 0.032) / (0.365 - 0.032)) * Math.PI) ** 0.32
        : 0;
    for (let i = 0; i <= segU; i++) {
      const a = (i / segU) * Math.PI * 2;
      let [x, z] = sampleToiletOutline(a, ring.w, ring.f, ring.r);
      const cosA = Math.cos(a);
      if (cosA < -0.58 && yCavityFactor > 0.01) {
        const rearEdgeMask = 1 - THREE.MathUtils.smoothstep(Math.abs(x), 0.108, 0.148);
        const indentDepth = 0.112 * yCavityFactor * rearEdgeMask;
        z += indentDepth;
      }
      pts.push([x, ring.y, z]);
    }
    allRings.push(pts);
  }

  // Transition deck at rear behind the bowl opening (smooth flat rim deck at y=0.402)
  for (const ring of innerRings) {
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i <= segU; i++) {
      const a = (i / segU) * Math.PI * 2;
      const [x, zRaw] = sampleToiletOutline(a, ring.w, ring.f, ring.r);
      pts.push([x, ring.y, zRaw + ring.shift]);
    }
    allRings.push(pts);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ringCount = allRings.length;
  for (let r = 0; r < ringCount; r++) {
    const v = r / (ringCount - 1);
    for (let i = 0; i <= segU; i++) {
      const [x, y, z] = allRings[r][i];
      positions.push(x, y, z);
      uvs.push(i / segU, v);
    }
  }

  const stride = segU + 1;
  for (let r = 0; r < ringCount - 1; r++) {
    for (let i = 0; i < segU; i++) {
      const a = r * stride + i;
      const b = a + 1;
      const c = (r + 1) * stride + i;
      const d = c + 1;
      // Winding facing outward on outer shell & inward into bowl
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  // Cap bottom of floor footprint (y = 0)
  const bottomCenterIdx = positions.length / 3;
  positions.push(0, 0, 0);
  uvs.push(0.5, 0.5);
  for (let i = 0; i < segU; i++) {
    indices.push(bottomCenterIdx, i + 1, i);
  }

  // Cap bottom of inner water trap well (y = 0.125)
  const trapRingStart = (ringCount - 1) * stride;
  const trapCenterIdx = positions.length / 3;
  positions.push(0, 0.122, -0.025);
  uvs.push(0.5, 0.5);
  for (let i = 0; i < segU; i++) {
    indices.push(trapCenterIdx, trapRingStart + i, trapRingStart + i + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the ergonomic contoured Smart Seat ring (with elongated oval opening).
 */
function buildSeatGeometry(): THREE.BufferGeometry {
  const outer = new THREE.Shape();
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const [x, z] = sampleToiletOutline(a, 0.184, 0.324, 0.155);
    // Shape uses (x, y) where shape Y maps to -Z after rotateX(-PI/2)
    if (i === 0) outer.moveTo(x, -z);
    else outer.lineTo(x, -z);
  }

  const hole = new THREE.Path();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const x = Math.sin(a) * 0.114;
    const z = Math.cos(a) * 0.168 + 0.055;
    if (i === 0) hole.moveTo(x, -z);
    else hole.lineTo(x, -z);
  }
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.008,
    bevelSegments: 4,
    curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the sleek sloping Smart Lid matching the exact wedge profile from the reference views.
 */
function buildLidGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const steps = 64;
  // Lid extends from hinge seam (z = -0.142) forward to nose (z = +0.342)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.cos(a);
    let x: number;
    let z: number;
    if (c >= 0) {
      x = s * 0.193;
      z = c * 0.34;
    } else {
      // Straight rear hinge edge with soft corners
      const p = 5.0;
      const denom = Math.pow(Math.pow(Math.abs(s), p) + Math.pow(Math.abs(c), p), 1 / p) || 1;
      x = (s / denom) * 0.193;
      z = (c / denom) * 0.144;
    }
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.011,
    bevelSize: 0.008,
    bevelSegments: 4,
    curveSegments: 28,
  });
  geo.rotateX(-Math.PI / 2);

  // Sculpt graceful forward taper & subtle ergonomic crown matching Left/Right Side Views
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    // Normalize z from rear hinge (-0.144) to nose (+0.34)
    const zn = THREE.MathUtils.clamp((z + 0.144) / 0.484, 0, 1);
    const slopeOffset = (1 - zn) * 0.056;
    const crown = Math.max(0, 1 - (x / 0.195) ** 2) * 0.009;
    if (y > 0.008) {
      y += slopeOffset + crown;
    } else {
      // Keep bottom rim close to bowl lip while sloping gently at rear bevel
      y += Math.max(0, (0.12 - zn) * 0.08);
    }
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the rear smart control deck housing (behind the lid hinge, holding the LED display & rotary dial).
 */
function buildRearControlDeckGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const w = 0.194;
  const rCorner = 0.058;
  // From z = -0.342 (back) to z = -0.146 (front seam)
  const zBack = -0.338;
  const zFront = -0.148;

  // Map (x, -z) for rotateX(-PI/2)
  shape.moveTo(-w, -zFront);
  shape.lineTo(w, -zFront);
  shape.lineTo(w, -(zBack + rCorner));
  shape.quadraticCurveTo(w, -zBack, w - rCorner, -zBack);
  shape.lineTo(-(w - rCorner), -zBack);
  shape.quadraticCurveTo(-w, -zBack, -w, -(zBack + rCorner));
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.082,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 4,
    curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);

  // Subtle diagonal chamfer on front face matching the Left/Right Side Views
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > -0.175) {
      const yn = THREE.MathUtils.clamp(y / 0.094, 0, 1);
      z += (1 - yn) * 0.022;
      pos.setZ(i, z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the complete ultra-detailed 3D Smart Closet + Rear Plumbing + Bidet Array + Rotary Dial +
 * Foot Kick Sensor + Wall Remote Control assembly.
 */
export function buildSmartClosetModel(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): SmartClosetRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const root = new THREE.Group();
  root.name = 'SmartClosetStudioRoot';

  const toiletGroup = new THREE.Group();
  toiletGroup.name = 'SmartClosetUnit';
  root.add(toiletGroup);

  const interactables: THREE.Object3D[] = [];

  // ---------------------------------------------------------------------------
  // 1. CALIBRATED PBR MATERIALS (distinct roughness & metalness contrast)
  // ---------------------------------------------------------------------------
  const porcelainMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfafbfc,
      roughness: 0.12,
      metalness: 0.02,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      reflectivity: 0.9,
      envMapIntensity: 0.95,
    }),
  );

  const absWhiteMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4f6f8,
      roughness: 0.24,
      metalness: 0.02,
      clearcoat: 0.55,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.85,
    }),
  );

  const matteWhiteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xeef1f5,
      roughness: 0.48,
      metalness: 0.02,
      envMapIntensity: 0.7,
    }),
  );

  const darkRecessMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdce1e8,
      roughness: 0.32,
      metalness: 0.03,
      envMapIntensity: 0.65,
    }),
  );

  const chromeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      roughness: 0.12,
      metalness: 0.96,
      clearcoat: 0.45,
      envMapIntensity: 1.25,
    }),
  );

  const brushedSteelMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x8e99a8,
      roughness: 0.25,
      metalness: 0.92,
      anisotropy: 0.7,
      envMapIntensity: 1.15,
    }),
  );

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb88f46,
      roughness: 0.28,
      metalness: 0.88,
      envMapIntensity: 1.2,
    }),
  );

  const darkRubberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.82,
      metalness: 0.05,
    }),
  );

  const whiteCordMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.55,
      metalness: 0.02,
    }),
  );

  // ---------------------------------------------------------------------------
  // 2. MAIN PORCELAIN BOWL & SKIRT BODY
  // ---------------------------------------------------------------------------
  const bodyGeo = track(buildPorcelainBodyGeometry());
  const bodyMesh = new THREE.Mesh(bodyGeo, porcelainMat);
  bodyMesh.name = 'PorcelainMainBody';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  toiletGroup.add(bodyMesh);

  // Right-side lower rear service access panel flush with side contour (visible in Right Side View)
  const rightCoverGeo = track(new THREE.BoxGeometry(0.012, 0.15, 0.064));
  const rightCover = new THREE.Mesh(rightCoverGeo, absWhiteMat);
  rightCover.name = 'RightSideAccessCover';
  rightCover.position.set(0.168, 0.11, -0.238);
  rightCover.rotation.y = 0.08;
  rightCover.rotation.z = 0.06;
  rightCover.castShadow = true;
  toiletGroup.add(rightCover);

  // ---------------------------------------------------------------------------
  // 3. REAR TECHNICAL CAVITY & PLUMBING (matching Tampak Belakang photo!)
  // ---------------------------------------------------------------------------
  const rearTechGroup = new THREE.Group();
  rearTechGroup.name = 'RearTechnicalAssembly';
  toiletGroup.add(rearTechGroup);

  // Subtle shadowed rear cavity inner liner tucked cleanly inside the sculpted ceramic bay
  const cavityBackGeo = track(new THREE.PlaneGeometry(0.245, 0.305));
  const cavityBack = new THREE.Mesh(cavityBackGeo, darkRecessMat);
  cavityBack.rotation.y = Math.PI;
  cavityBack.position.set(0, 0.196, -0.228);
  cavityBack.receiveShadow = true;
  rearTechGroup.add(cavityBack);

  // Central sculpted ceramic S-trap siphon column bulging smoothly inside the rear cavity
  const siphonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.335, -0.232),
    new THREE.Vector3(0, 0.24, -0.258),
    new THREE.Vector3(0, 0.145, -0.268),
    new THREE.Vector3(0, 0.048, -0.254),
  ]);
  const siphonGeo = track(new THREE.TubeGeometry(siphonCurve, 24, 0.042, 20, false));
  const siphonMesh = new THREE.Mesh(siphonGeo, porcelainMat);
  siphonMesh.name = 'CentralCeramicSiphonTrap';
  siphonMesh.castShadow = true;
  rearTechGroup.add(siphonMesh);

  // Upper rear technical backplate with ventilation louvers & 2 Phillips screws
  const upperRearPlateGeo = track(new THREE.BoxGeometry(0.325, 0.078, 0.016));
  const upperRearPlate = new THREE.Mesh(upperRearPlateGeo, absWhiteMat);
  upperRearPlate.position.set(0, 0.448, -0.34);
  rearTechGroup.add(upperRearPlate);

  // Ventilation louver slots (2 columns x 6 dark slits on viewer-left of rear = +X)
  const ventSlotGeo = track(new THREE.BoxGeometry(0.024, 0.004, 0.006));
  for (let col = 0; col < 2; col++) {
    for (let row = 0; row < 6; row++) {
      const slot = new THREE.Mesh(ventSlotGeo, darkRubberMat);
      slot.position.set(0.052 + col * 0.03, 0.428 + row * 0.0082, -0.349);
      rearTechGroup.add(slot);
    }
  }

  // Two tiny stainless Phillips screws on top corners of upper rear panel
  const screwGeo = track(new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 12));
  screwGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.142, 0.142]) {
    const screw = new THREE.Mesh(screwGeo, brushedSteelMat);
    screw.position.set(sx, 0.474, -0.349);
    rearTechGroup.add(screw);
  }

  // Power Cord + Strain Relief Grommet + Type-F European/Indonesian 2-pin Schuko Plug (+X side)
  const grommetGeo = track(new THREE.BoxGeometry(0.022, 0.03, 0.016));
  const grommet = new THREE.Mesh(grommetGeo, matteWhiteMat);
  grommet.position.set(0.112, 0.422, -0.344);
  rearTechGroup.add(grommet);

  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.112, 0.42, -0.345),
    new THREE.Vector3(0.108, 0.34, -0.332),
    new THREE.Vector3(0.102, 0.24, -0.305),
    new THREE.Vector3(0.098, 0.155, -0.298),
  ]);
  const cordGeo = track(new THREE.TubeGeometry(cordCurve, 24, 0.0052, 10, false));
  const cordMesh = new THREE.Mesh(cordGeo, whiteCordMat);
  cordMesh.name = 'PowerCord';
  rearTechGroup.add(cordMesh);

  // Molded 2-pin Schuko power plug at end of cord
  const plugGroup = new THREE.Group();
  plugGroup.name = 'PowerPlugSchuko';
  plugGroup.position.set(0.098, 0.132, -0.298);
  const plugBodyGeo = track(new THREE.CylinderGeometry(0.016, 0.014, 0.036, 16));
  const plugBody = new THREE.Mesh(plugBodyGeo, whiteCordMat);
  plugGroup.add(plugBody);
  const prongGeo = track(new THREE.CylinderGeometry(0.0022, 0.0022, 0.019, 10));
  for (const px of [-0.007, 0.007]) {
    const prong = new THREE.Mesh(prongGeo, brushedSteelMat);
    prong.position.set(px, -0.025, 0);
    plugGroup.add(prong);
  }
  rearTechGroup.add(plugGroup);

  // Grounding terminal screw (brass ring + thin white earth wire on +X upper cavity)
  const groundScrew = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0075, 0.0075, 0.01, 14)).rotateX(Math.PI / 2),
    brassMat,
  );
  groundScrew.position.set(0.06, 0.328, -0.246);
  rearTechGroup.add(groundScrew);

  const groundWireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.06, 0.324, -0.248),
    new THREE.Vector3(0.064, 0.252, -0.262),
    new THREE.Vector3(0.084, 0.19, -0.275),
    new THREE.Vector3(0.10, 0.205, -0.296),
  ]);
  const groundWire = new THREE.Mesh(
    track(new THREE.TubeGeometry(groundWireCurve, 18, 0.0024, 8, false)),
    whiteCordMat,
  );
  rearTechGroup.add(groundWire);

  // Secondary grey drain/overflow port (lower-left in Rear View = +X)
  const greyPortOuter = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.021, 0.021, 0.022, 18)).rotateX(Math.PI / 2),
    track(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.15 })),
  );
  greyPortOuter.position.set(0.066, 0.178, -0.244);
  rearTechGroup.add(greyPortOuter);

  const greyPortHole = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.012, 0.012, 0.025, 14)).rotateX(Math.PI / 2),
    darkRubberMat,
  );
  greyPortHole.position.set(0.066, 0.178, -0.246);
  rearTechGroup.add(greyPortHole);

  // Brass 90° Elbow + Braided Stainless Steel Water Supply Hose + Chrome Wall Angle Valve (-X side in Rear View)
  const valvePanelGeo = track(new THREE.BoxGeometry(0.095, 0.068, 0.014));
  const valvePanel = new THREE.Mesh(valvePanelGeo, absWhiteMat);
  valvePanel.position.set(-0.078, 0.33, -0.244);
  rearTechGroup.add(valvePanel);

  const brassElbow = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.012, 0.012, 0.028, 16)),
    brassMat,
  );
  brassElbow.position.set(-0.066, 0.322, -0.262);
  rearTechGroup.add(brassElbow);

  const brassNutTop = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 6)),
    brassMat,
  );
  brassNutTop.position.set(-0.066, 0.30, -0.262);
  rearTechGroup.add(brassNutTop);

  const braidedTex = track(createBraidedHoseTexture(maxAnisotropy));
  const braidedHoseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      map: braidedTex,
      roughness: 0.34,
      metalness: 0.82,
    }),
  );

  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.066, 0.298, -0.262),
    new THREE.Vector3(-0.062, 0.235, -0.278),
    new THREE.Vector3(-0.088, 0.165, -0.28),
    new THREE.Vector3(-0.088, 0.098, -0.265),
  ]);
  const braidedHose = new THREE.Mesh(
    track(new THREE.TubeGeometry(hoseCurve, 28, 0.0076, 12, false)),
    braidedHoseMat,
  );
  braidedHose.name = 'BraidedWaterSupplyHose';
  rearTechGroup.add(braidedHose);

  // Lower brass/chrome angle shutoff valve
  const angleValveBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 20)).rotateX(Math.PI / 2),
    chromeMat,
  );
  angleValveBase.position.set(-0.088, 0.088, -0.244);
  rearTechGroup.add(angleValveBase);

  const angleValveStem = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.012, 0.012, 0.032, 14)),
    brassMat,
  );
  angleValveStem.position.set(-0.088, 0.098, -0.262);
  rearTechGroup.add(angleValveStem);

  // Dual recessed wall-mounting bolt brackets inside cavity
  for (const bx of [-0.104, 0.104]) {
    const boltBoss = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0085, 0.0085, 0.022, 12)).rotateX(Math.PI / 2),
      brushedSteelMat,
    );
    boltBoss.position.set(bx, 0.245, -0.245);
    rearTechGroup.add(boltBoss);
  }

  // ---------------------------------------------------------------------------
  // 4. REAR TOP SMART CONTROL DECK & DIGITAL LED DISPLAY
  // ---------------------------------------------------------------------------
  const rearDeckGeo = track(buildRearControlDeckGeometry());
  const rearDeckMesh = new THREE.Mesh(rearDeckGeo, absWhiteMat);
  rearDeckMesh.name = 'RearControlDeck';
  rearDeckMesh.position.set(0, 0.402, 0);
  rearDeckMesh.castShadow = true;
  rearDeckMesh.receiveShadow = true;
  toiletGroup.add(rearDeckMesh);

  // Dynamic Digital LED Display flush on top deck
  const ledDisplay = createLedDisplayBundle(maxAnisotropy);
  track(ledDisplay.texture);

  const ledScreenMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ledDisplay.texture,
      emissive: 0xffffff,
      emissiveMap: ledDisplay.texture,
      emissiveIntensity: 0.42,
      roughness: 0.15,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const ledScreenGeo = track(new THREE.PlaneGeometry(0.145, 0.072));
  const ledScreenMesh = new THREE.Mesh(ledScreenGeo, ledScreenMat);
  ledScreenMesh.name = 'DigitalLedDisplay';
  ledScreenMesh.rotation.x = -Math.PI / 2;
  ledScreenMesh.position.set(0, 0.4968, -0.218);
  toiletGroup.add(ledScreenMesh);

  // ---------------------------------------------------------------------------
  // 5. HINGED HEATED SMART SEAT
  // ---------------------------------------------------------------------------
  const seatPivot = new THREE.Group();
  seatPivot.name = 'SmartSeatPivot';
  seatPivot.position.set(0, 0.405, -0.152);
  toiletGroup.add(seatPivot);

  const seatGeo = track(buildSeatGeometry());
  const seatMesh = new THREE.Mesh(seatGeo, porcelainMat);
  seatMesh.name = 'HeatedSmartSeat';
  seatMesh.position.set(0, 0.004, 0.152);
  seatMesh.castShadow = true;
  seatMesh.receiveShadow = true;
  seatPivot.add(seatMesh);

  // Subtle thermal glow layer across top of seat (illuminates softly when heated seat is on)
  const seatHeatOverlayMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xfb923c,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.0,
      roughness: 0.25,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const seatHeatGeo = track(buildSeatGeometry());
  seatHeatGeo.scale(0.985, 0.15, 0.985);
  const seatHeatMesh = new THREE.Mesh(seatHeatGeo, seatHeatOverlayMat);
  seatHeatMesh.name = 'SeatThermalOverlay';
  seatHeatMesh.position.set(0, 0.027, 0.152);
  seatPivot.add(seatHeatMesh);

  // Seat underside rubber bumpers
  const bumperGeo = track(new THREE.CylinderGeometry(0.011, 0.011, 0.007, 12));
  const bumperCoords: Array<[number, number]> = [
    [-0.145, 0.12],
    [0.145, 0.12],
    [-0.128, 0.295],
    [0.128, 0.295],
  ];
  for (const [bx, bz] of bumperCoords) {
    const bumper = new THREE.Mesh(bumperGeo, matteWhiteMat);
    bumper.position.set(bx, -0.002, bz);
    seatPivot.add(bumper);
  }

  // ---------------------------------------------------------------------------
  // 6. HINGED SMART LID + EMBOSSED GB LOGO
  // ---------------------------------------------------------------------------
  const lidPivot = new THREE.Group();
  lidPivot.name = 'SmartLidPivot';
  lidPivot.position.set(0, 0.436, -0.156);
  toiletGroup.add(lidPivot);

  const lidGeo = track(buildLidGeometry());
  const lidMesh = new THREE.Mesh(lidGeo, porcelainMat);
  lidMesh.name = 'SmartAutoLid';
  lidMesh.position.set(0, -0.014, 0.156);
  lidMesh.castShadow = true;
  lidMesh.receiveShadow = true;
  lidMesh.userData = { interactive: 'lid', label: 'Smart Lid (Klik untuk Buka/Tutup)' };
  lidPivot.add(lidMesh);
  interactables.push(lidMesh);

  // Embossed GB monogram decal near the rear center of the lid
  const gbLogoTex = track(createGbLogoTexture(maxAnisotropy));
  const gbLogoMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gbLogoTex,
      transparent: true,
      roughness: 0.25,
      metalness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const gbLogoMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.032, 0.032)), gbLogoMat);
  gbLogoMesh.name = 'GBBrandEmblem';
  gbLogoMesh.rotation.x = -Math.PI / 2 + 0.115;
  gbLogoMesh.position.set(0, 0.0725, 0.048);
  lidPivot.add(gbLogoMesh);

  // ---------------------------------------------------------------------------
  // 7. INNER BOWL: BIDET NOZZLE ARRAY, DRYER VENT, SENSOR & WATER VORTEX
  // ---------------------------------------------------------------------------
  const nozzleBayGroup = new THREE.Group();
  nozzleBayGroup.name = 'BidetNozzleAndSensorArray';
  nozzleBayGroup.position.set(0, 0.365, -0.132);
  toiletGroup.add(nozzleBayGroup);

  // Helper to create rounded-rectangle 2D shape for sensor window & sloped nozzle hood
  const createRoundedRectShape = (w: number, h: number, r: number): THREE.Shape => {
    const hw = w / 2;
    const hh = h / 2;
    const rad = Math.min(r, hw, hh);
    const s = new THREE.Shape();
    s.moveTo(-hw + rad, -hh);
    s.lineTo(hw - rad, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
    s.lineTo(hw, hh - rad);
    s.quadraticCurveTo(hw, hh, hw - rad, hh);
    s.lineTo(-hw + rad, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
    s.lineTo(-hw, -hh + rad);
    s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
    return s;
  };

  // Curved recessed white inner mounting plate hugging the rear inner bowl curvature
  const bayHalfW = 0.082;
  const bayPlateShape = new THREE.Shape();
  const arcSegs = 20;
  for (let i = 0; i <= arcSegs; i++) {
    const t = -1 + (2 * i) / arcSegs;
    const x = t * bayHalfW;
    const zFront = 0.002 + 0.017 * t * t;
    if (i === 0) bayPlateShape.moveTo(x, zFront);
    else bayPlateShape.lineTo(x, zFront);
  }
  for (let i = arcSegs; i >= 0; i--) {
    const t = -1 + (2 * i) / arcSegs;
    const x = t * bayHalfW;
    const zBack = -0.016 + 0.012 * t * t;
    bayPlateShape.lineTo(x, zBack);
  }
  bayPlateShape.closePath();

  const bayPlateGeo = track(
    new THREE.ExtrudeGeometry(bayPlateShape, {
      depth: 0.044,
      bevelEnabled: true,
      bevelThickness: 0.0014,
      bevelSize: 0.0012,
      bevelSegments: 2,
    }),
  );
  // ExtrudeGeometry extrudes along +Z; rotate +90° around X so shape's Y maps to +Z and depth maps to -Y
  bayPlateGeo.rotateX(Math.PI / 2);
  bayPlateGeo.translate(0, 0.022, 0);
  const bayPlate = new THREE.Mesh(bayPlateGeo, absWhiteMat);
  bayPlate.name = 'NozzleBayCurvedPanel';
  bayPlate.receiveShadow = true;
  nozzleBayGroup.add(bayPlate);

  // Subtle vertical recess seam lines on left and right borders of the mounting plate
  const baySeamMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc2cbd6,
      roughness: 0.55,
      metalness: 0.04,
    }),
  );
  for (const side of [-1, 1]) {
    const seamLine = new THREE.Mesh(track(new THREE.BoxGeometry(0.0016, 0.042, 0.003)), baySeamMat);
    seamLine.position.set(side * 0.0805, 0, 0.0185);
    nozzleBayGroup.add(seamLine);
  }

  // Left deeply recessed dark circular IR occupancy / UV-C sensor lens (matching reference close-up)
  const leftSensorGroup = new THREE.Group();
  leftSensorGroup.name = 'InnerIRSensorUnit';
  leftSensorGroup.position.set(-0.053, 0.004, 0.0095);
  leftSensorGroup.rotation.y = 0.28;
  nozzleBayGroup.add(leftSensorGroup);

  const innerIrSurround = new THREE.Mesh(
    track(new THREE.RingGeometry(0.0048, 0.0068, 24)),
    baySeamMat,
  );
  innerIrSurround.position.z = 0.0012;
  leftSensorGroup.add(innerIrSurround);

  const innerIrWell = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0049, 0.0049, 0.0035, 22)).rotateX(Math.PI / 2),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.45,
        metalness: 0.15,
      }),
    ),
  );
  innerIrWell.position.z = 0.0002;
  leftSensorGroup.add(innerIrWell);

  const innerIrLens = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0038, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)).rotateX(Math.PI / 2),
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0x090d16,
        roughness: 0.08,
        metalness: 0.25,
        clearcoat: 0.9,
      }),
    ),
  );
  innerIrLens.position.z = -0.0004;
  leftSensorGroup.add(innerIrLens);

  // Right frosted translucent rounded-rectangle sensor / Warm Air Dryer window
  const rightSensorGroup = new THREE.Group();
  rightSensorGroup.name = 'RightSensorAndDryerWindow';
  rightSensorGroup.position.set(0.052, 0.004, 0.0092);
  rightSensorGroup.rotation.y = -0.27;
  nozzleBayGroup.add(rightSensorGroup);

  const dryerFrameGeo = track(
    new THREE.ExtrudeGeometry(createRoundedRectShape(0.037, 0.0205, 0.0048), {
      depth: 0.0022,
      bevelEnabled: false,
    }),
  );
  const dryerFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9aa4b2,
      roughness: 0.5,
      metalness: 0.08,
    }),
  );
  const dryerFrame = new THREE.Mesh(dryerFrameGeo, dryerFrameMat);
  dryerFrame.position.z = -0.0004;
  rightSensorGroup.add(dryerFrame);

  // Internal warm-air ceramic heater glow surface behind the frosted pane
  const dryerGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd2dc,
      emissive: 0xf97316,
      emissiveIntensity: 0.0,
      roughness: 0.38,
    }),
  );
  const dryerInnerGeo = track(
    new THREE.ExtrudeGeometry(createRoundedRectShape(0.0338, 0.0174, 0.0038), {
      depth: 0.0018,
      bevelEnabled: false,
    }),
  );
  const dryerVentMesh = new THREE.Mesh(dryerInnerGeo, dryerGlowMat);
  dryerVentMesh.name = 'WarmAirDryerVent';
  dryerVentMesh.position.z = 0.0006;
  rightSensorGroup.add(dryerVentMesh);

  // Subtle dark internal IR photodiode eye visible through the right side of the frosted window
  const internalEyeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.48,
      transparent: true,
      opacity: 0.72,
    }),
  );
  const internalEye = new THREE.Mesh(track(new THREE.CircleGeometry(0.0043, 22)), internalEyeMat);
  internalEye.position.set(0.0068, 0.0004, 0.0026);
  rightSensorGroup.add(internalEye);

  // Frosted semi-translucent outer rounded glass diffuser matching reference photo
  const frostedWindowMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd5dbe4,
      roughness: 0.34,
      metalness: 0.06,
      transparent: true,
      opacity: 0.52,
      clearcoat: 0.4,
      depthWrite: false,
    }),
  );
  const frostedPane = new THREE.Mesh(
    track(new THREE.ShapeGeometry(createRoundedRectShape(0.0338, 0.0174, 0.0038))),
    frostedWindowMat,
  );
  frostedPane.position.z = 0.0031;
  rightSensorGroup.add(frostedPane);

  // Center white U-shaped nozzle housing collar + recessed dark pocket + sloped rounded white hood
  const nozzlePocketMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x181c24,
      roughness: 0.88,
      metalness: 0.06,
    }),
  );
  // Dark recessed inner pocket behind where the twin wands emerge
  const pocketBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.044, 0.029, 0.012)), nozzlePocketMat);
  pocketBack.position.set(0, -0.004, 0.002);
  nozzleBayGroup.add(pocketBack);

  // Sleek white left & right side cheeks framing the nozzle housing (forming U-arch silhouette)
  const cheekShape = new THREE.Shape();
  cheekShape.moveTo(0, -0.018);
  cheekShape.lineTo(0.011, -0.018);
  cheekShape.quadraticCurveTo(0.014, -0.018, 0.014, -0.014);
  cheekShape.lineTo(0.014, 0.009);
  cheekShape.quadraticCurveTo(0.014, 0.015, 0.008, 0.015);
  cheekShape.lineTo(0, 0.015);
  cheekShape.closePath();
  const cheekGeo = track(
    new THREE.ExtrudeGeometry(cheekShape, {
      depth: 0.0042,
      bevelEnabled: true,
      bevelThickness: 0.0009,
      bevelSize: 0.0009,
      bevelSegments: 2,
    }),
  );
  cheekGeo.rotateY(-Math.PI / 2);
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, absWhiteMat);
    cheek.position.set(side * 0.0242 + 0.0021, -0.001, 0.001);
    cheek.castShadow = true;
    nozzleBayGroup.add(cheek);
  }

  // Subtle white top header bridge connecting the side cheeks cleanly to the curved panel
  const housingBridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.049, 0.007, 0.014)), absWhiteMat);
  housingBridge.position.set(0, 0.013, 0.004);
  nozzleBayGroup.add(housingBridge);

  // Hinged sloped rounded-corner white hood/cover (`rotation.x = 0` is closed vertically over pocket;
  // when active rotates to `-1.01 rad` to form the exact sloped white rounded hood hugging over both tubes)
  const nozzleFlapPivot = new THREE.Group();
  nozzleFlapPivot.name = 'BidetDustFlapPivot';
  nozzleFlapPivot.position.set(0, 0.0088, 0.0065);
  nozzleBayGroup.add(nozzleFlapPivot);

  const hoodShape = createRoundedRectShape(0.0445, 0.0335, 0.0042);
  const hoodGeo = track(
    new THREE.ExtrudeGeometry(hoodShape, {
      depth: 0.0052,
      bevelEnabled: true,
      bevelThickness: 0.0016,
      bevelSize: 0.0014,
      bevelSegments: 4,
    }),
  );
  const flapMesh = new THREE.Mesh(hoodGeo, absWhiteMat);
  flapMesh.name = 'BidetSlopedWhiteHood';
  flapMesh.position.set(0, -0.0172, 0.0012);
  flapMesh.castShadow = true;
  flapMesh.receiveShadow = true;
  nozzleFlapPivot.add(flapMesh);

  // Crisp subtle underside shadow liner on the hood so its overhanging front rim reads clearly
  const hoodUndersideShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.041, 0.030)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x3b414c,
        roughness: 0.9,
        metalness: 0.05,
        side: THREE.DoubleSide,
      }),
    ),
  );
  hoodUndersideShadow.position.set(0, -0.0172, -0.0005);
  nozzleFlapPivot.add(hoodUndersideShadow);

  // Realistic neutral warm-silver CNC brushed stainless-steel materials for twin parallel bidet wands
  const brushedNozzleTex = track(createBrushedNozzleMetalTexture(maxAnisotropy));
  const nozzleStainlessMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8e7e3,
      map: brushedNozzleTex,
      roughness: 0.28,
      metalness: 0.72,
      envMapIntensity: 1.05,
    }),
  );
  const nozzleEndCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x73726e,
      roughness: 0.38,
      metalness: 0.72,
      envMapIntensity: 0.9,
    }),
  );
  const nozzleSeamMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1c1d20,
      roughness: 0.6,
      metalness: 0.3,
    }),
  );
  const orificeRimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd6d5d0,
      roughness: 0.24,
      metalness: 0.82,
    }),
  );
  const orificeBoreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b0c0e,
      roughness: 0.75,
      metalness: 0.08,
    }),
  );

  // Shared geometries for twin precision stainless-steel wands (built in deeply retracted pose at ext = 0)
  const mainBarrelGeo = track(new THREE.CylinderGeometry(0.0091, 0.0091, 0.098, 32).rotateX(Math.PI / 2));
  const seamGrooveGeo = track(new THREE.TorusGeometry(0.00908, 0.00052, 10, 32));
  const tipSleeveGeo = track(new THREE.CylinderGeometry(0.0091, 0.0091, 0.032, 32).rotateX(Math.PI / 2));
  const tipChamferGeo = track(new THREE.CylinderGeometry(0.0082, 0.0091, 0.0022, 32).rotateX(Math.PI / 2));
  const tipEndCapGeo = track(new THREE.CircleGeometry(0.0082, 28));
  const orificeRimGeo = track(new THREE.TorusGeometry(0.00175, 0.00038, 8, 16).rotateX(Math.PI / 2));
  const orificeBoreGeo = track(new THREE.CylinderGeometry(0.00138, 0.00138, 0.0014, 14));

  // Helper to build one precision machined brushed stainless-steel bidet wand matching reference photo
  const buildBidetWand = (name: string, xOffset: number): THREE.Group => {
    const wand = new THREE.Group();
    wand.name = name;
    // Deeply retracted resting base origin safely behind closed door; angled downward 32° (0.56 rad)
    wand.position.set(xOffset, -0.001, -0.004);
    wand.rotation.x = 0.56;

    // 1. Rear/main brushed stainless-steel cylindrical barrel (local z: -0.132 to -0.034)
    const shaft = new THREE.Mesh(mainBarrelGeo, nozzleStainlessMat);
    shaft.position.set(0, 0, -0.083);
    shaft.castShadow = true;
    wand.add(shaft);

    // 2. Crisp dark circumferential machined seam ring separating barrel & nozzle head
    const seamRing = new THREE.Mesh(seamGrooveGeo, nozzleSeamMat);
    seamRing.position.set(0, 0, -0.0335);
    wand.add(seamRing);

    // 3. Front removable brushed stainless-steel tip sleeve (local z: -0.033 to -0.001)
    const tipSleeve = new THREE.Mesh(tipSleeveGeo, nozzleStainlessMat);
    tipSleeve.position.set(0, 0, -0.017);
    tipSleeve.castShadow = true;
    wand.add(tipSleeve);

    // 4. Micro-chamfered metallic front rim + flat darker steel circular end-cap face
    const tipChamfer = new THREE.Mesh(tipChamferGeo, nozzleStainlessMat);
    tipChamfer.position.set(0, 0, 0.0001);
    wand.add(tipChamfer);

    const endCap = new THREE.Mesh(tipEndCapGeo, nozzleEndCapMat);
    endCap.position.set(0, 0, 0.00125);
    wand.add(endCap);

    // 5. EXACTLY 2 dark circular spray orifices aligned inline axially along the top centerline
    for (const oz of [-0.0175, -0.0075]) {
      const rim = new THREE.Mesh(orificeRimGeo, orificeRimMat);
      rim.position.set(0, 0.00905, oz);
      wand.add(rim);

      const bore = new THREE.Mesh(orificeBoreGeo, orificeBoreMat);
      bore.position.set(0, 0.0087, oz);
      wand.add(bore);
    }

    return wand;
  };

  // Dual tightly paired parallel stainless-steel telescopic wands (1.8mm tight center gap matching photo)
  const rearNozzleGroup = buildBidetWand('RearBidetNozzle', -0.010);
  const feminineNozzleGroup = buildBidetWand('FeminineBidetNozzle', 0.010);
  nozzleBayGroup.add(rearNozzleGroup);
  nozzleBayGroup.add(feminineNozzleGroup);

  // Bowl water surface + cyclone flush vortex + interior Night Light
  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdcf4ff,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.78 : 0.92,
      ior: 1.33,
      thickness: 0.15,
      envMapIntensity: 1.25,
    }),
  );
  const bowlWaterMesh = new THREE.Mesh(track(new THREE.CircleGeometry(0.084, 32)), waterMat);
  bowlWaterMesh.name = 'BowlWaterPool';
  bowlWaterMesh.rotation.x = -Math.PI / 2;
  bowlWaterMesh.position.set(0, 0.188, 0.005);
  toiletGroup.add(bowlWaterMesh);

  // Cyclone vortex swirling rings (visible during flush cycle)
  const bowlVortexMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.0,
      roughness: 0.12,
      depthWrite: false,
    }),
  );
  const bowlVortexMesh = new THREE.Mesh(
    track(new THREE.TorusKnotGeometry(0.072, 0.009, 48, 8, 2, 3)),
    bowlVortexMat,
  );
  bowlVortexMesh.name = 'CycloneFlushVortex';
  bowlVortexMesh.rotation.x = Math.PI / 2;
  bowlVortexMesh.scale.set(1.15, 1.35, 0.35);
  bowlVortexMesh.position.set(0, 0.235, 0.02);
  toiletGroup.add(bowlVortexMesh);

  // Soft interior LED bowl night light
  const bowlNightLight = new THREE.PointLight(0x7dd3fc, 0.45, 0.48, 2);
  bowlNightLight.position.set(0, 0.34, 0.03);
  toiletGroup.add(bowlNightLight);

  const bowlNightLightMeshMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    }),
  );
  const nightLightLedBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.038, 0.004, 0.005)),
    bowlNightLightMeshMat,
  );
  nightLightLedBar.position.set(0, 0.382, -0.122);
  toiletGroup.add(nightLightLedBar);

  // Animated Bidet Water Spray Droplets (InstancedMesh - 48 shimmering sky-blue droplets)
  const sprayDropletGeo = track(new THREE.SphereGeometry(0.0032, 8, 8));
  const sprayDropletMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.88,
      roughness: 0.08,
    }),
  );
  const waterSprayMesh = new THREE.InstancedMesh(sprayDropletGeo, sprayDropletMat, 48);
  waterSprayMesh.name = 'BidetWaterSprayParticles';
  waterSprayMesh.frustumCulled = false;
  waterSprayMesh.visible = false;
  toiletGroup.add(waterSprayMesh);

  // Animated Warm Air Dryer Airflow Ribbons (InstancedMesh - 36 soft warm particles)
  const airParticleGeo = track(new THREE.CapsuleGeometry(0.0028, 0.022, 4, 6));
  const airParticleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfdba74,
      emissive: 0xf97316,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.62,
      roughness: 0.35,
      depthWrite: false,
    }),
  );
  const dryerAirMesh = new THREE.InstancedMesh(airParticleGeo, airParticleMat, 36);
  dryerAirMesh.name = 'WarmAirDryerStream';
  dryerAirMesh.frustumCulled = false;
  dryerAirMesh.visible = false;
  toiletGroup.add(dryerAirMesh);

  // ---------------------------------------------------------------------------
  // 8. SIDE ROTARY DIAL / KNOB (-X SIDE, MATCHING CLOSE-UP PHOTO)
  // ---------------------------------------------------------------------------
  const rotaryGroup = new THREE.Group();
  rotaryGroup.name = 'SideRotaryDialAssembly';
  rotaryGroup.position.set(-0.201, 0.446, -0.202);
  rotaryGroup.rotation.y = -Math.PI / 2;
  toiletGroup.add(rotaryGroup);

  // Printed radial icon plate flush on the side housing
  const rotaryIconsTex = track(createRotaryIconsTexture(maxAnisotropy));
  const rotaryIconsMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rotaryIconsTex,
      transparent: true,
      roughness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const rotaryIconPlate = new THREE.Mesh(track(new THREE.PlaneGeometry(0.094, 0.094)), rotaryIconsMat);
  rotaryIconPlate.position.set(0, 0, 0.001);
  rotaryGroup.add(rotaryIconPlate);

  // Glowing LED halo ring recessed behind the knob
  const rotaryHaloMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    }),
  );
  const rotaryHalo = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0235, 0.0026, 12, 36)),
    rotaryHaloMat,
  );
  rotaryHalo.name = 'RotaryLedHaloRing';
  rotaryHalo.position.set(0, 0, 0.003);
  rotaryGroup.add(rotaryHalo);

  // Rotating knurled metal knob barrel + spun dark face + glowing LED index bar
  const rotaryKnobSpinner = new THREE.Group();
  rotaryKnobSpinner.name = 'RotaryKnobSpinner';
  rotaryGroup.add(rotaryKnobSpinner);

  const knurlBump = track(createKnurledBumpTexture());
  const knurlMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.92,
      bumpMap: knurlBump,
      bumpScale: 0.004,
      envMapIntensity: 1.35,
    }),
  );

  const knobBarrel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0215, 0.0222, 0.018, 36)).rotateX(Math.PI / 2),
    knurlMat,
  );
  knobBarrel.position.set(0, 0, 0.011);
  knobBarrel.castShadow = true;
  knobBarrel.userData = { interactive: 'knob', label: 'Side Rotary Dial (Klik untuk Putar Mode)' };
  rotaryKnobSpinner.add(knobBarrel);
  interactables.push(knobBarrel);

  // Chamfered outer chrome trim ring on front face
  const knobTrim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0205, 0.0016, 12, 36)),
    chromeMat,
  );
  knobTrim.position.set(0, 0, 0.02);
  rotaryKnobSpinner.add(knobTrim);

  // Dark brushed concentric spun-metal face
  const spunTex = track(createSpunMetalTexture(maxAnisotropy));
  const spunFaceMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: spunTex,
      roughness: 0.24,
      metalness: 0.85,
      envMapIntensity: 1.2,
    }),
  );
  const knobFace = new THREE.Mesh(track(new THREE.CircleGeometry(0.0195, 36)), spunFaceMat);
  knobFace.position.set(0, 0, 0.0206);
  knobFace.userData = { interactive: 'knob', label: 'Side Rotary Dial (Klik untuk Putar Mode)' };
  rotaryKnobSpinner.add(knobFace);
  interactables.push(knobFace);

  // Glowing LED index bar on knob face (rotates to point at active icon!)
  const rotaryBarMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.0,
      roughness: 0.15,
    }),
  );
  const knobBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.0024, 0.0075, 0.0015)), rotaryBarMat);
  knobBar.position.set(0, 0.0125, 0.0214);
  rotaryKnobSpinner.add(knobBar);

  // ---------------------------------------------------------------------------
  // 9. FOOT KICK SENSOR (LOWER FRONT-RIGHT, MATCHING CLOSE-UP & RIGHT SIDE VIEW)
  // ---------------------------------------------------------------------------
  const footSensorGroup = new THREE.Group();
  footSensorGroup.name = 'FootKickSensorAssembly';
  footSensorGroup.position.set(0.167, 0.092, 0.168);
  footSensorGroup.rotation.y = Math.PI * 0.34;
  footSensorGroup.rotation.x = 0.08;
  toiletGroup.add(footSensorGroup);

  // Machined chrome circular recessed bezel
  const footBezel = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0195, 0.0042, 16, 36)),
    chromeMat,
  );
  footBezel.name = 'FootSensorChromeBezel';
  footSensorGroup.add(footBezel);

  // Inner dark ruby-tinted optical IR sensor lens
  const footSensorLensMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e1b24,
      emissive: 0xef4444,
      emissiveIntensity: 0.18,
      roughness: 0.08,
      metalness: 0.25,
      envMapIntensity: 1.4,
    }),
  );
  const footLens = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.016, 0.016, 0.006, 28)).rotateX(Math.PI / 2),
    footSensorLensMat,
  );
  footLens.name = 'FootSensorIRLens';
  footLens.position.set(0, 0, -0.001);
  footLens.userData = { interactive: 'foot_sensor', label: 'Foot Kick Sensor (Klik untuk Aktifkan)' };
  footSensorGroup.add(footLens);
  interactables.push(footLens);

  // Floor-projected subtle IR sensing zone ring right next to the foot kick sensor
  const footSensorRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const footSensorRingMesh = new THREE.Mesh(
    track(new THREE.RingGeometry(0.032, 0.044, 32)),
    footSensorRingMat,
  );
  footSensorRingMesh.name = 'FootSensorFloorZone';
  footSensorRingMesh.rotation.x = -Math.PI / 2;
  footSensorRingMesh.position.set(0.245, 0.005, 0.215);
  footSensorRingMesh.userData = { interactive: 'foot_sensor', label: 'Zona Sensor Kaki (Klik)' };
  toiletGroup.add(footSensorRingMesh);
  interactables.push(footSensorRingMesh);

  // ---------------------------------------------------------------------------
  // 10. WALL REMOTE CONTROL & MAGNETIC CRADLE (ALL 7 BUTTONS CLICKABLE IN 3D!)
  // ---------------------------------------------------------------------------
  const wallRemoteGroup = new THREE.Group();
  wallRemoteGroup.name = 'WallRemoteControlAssembly';
  wallRemoteGroup.position.set(-0.52, 0.74, -0.355);
  root.add(wallRemoteGroup);

  // Subtle architectural drop shadow behind the wall-mounted remote cradle for crisp depth
  const remoteShadowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
  );
  const remoteShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.328, 0.142)),
    remoteShadowMat,
  );
  remoteShadow.position.set(0.006, -0.012, -0.0155);
  wallRemoteGroup.add(remoteShadow);

  // Slim U-shaped white magnetic wall holder cradle
  const cradleBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.312, 0.056, 0.014)), matteWhiteMat);
  cradleBack.position.set(0, -0.036, -0.008);
  cradleBack.castShadow = true;
  wallRemoteGroup.add(cradleBack);

  const cradleLipBottom = new THREE.Mesh(track(new THREE.BoxGeometry(0.312, 0.008, 0.028)), absWhiteMat);
  cradleLipBottom.position.set(0, -0.062, 0.002);
  wallRemoteGroup.add(cradleLipBottom);

  const cradleWallGeo = track(new THREE.BoxGeometry(0.008, 0.058, 0.028));
  for (const cx of [-0.152, 0.152]) {
    const wallSide = new THREE.Mesh(cradleWallGeo, absWhiteMat);
    wallSide.position.set(cx, -0.035, 0.002);
    wallRemoteGroup.add(wallSide);
  }

  // Rounded pill-rectangle remote body
  const remoteShape = new THREE.Shape();
  const rw = 0.146;
  const rh = 0.056;
  const rr = 0.016;
  remoteShape.moveTo(-rw + rr, -rh);
  remoteShape.lineTo(rw - rr, -rh);
  remoteShape.quadraticCurveTo(rw, -rh, rw, -rh + rr);
  remoteShape.lineTo(rw, rh - rr);
  remoteShape.quadraticCurveTo(rw, rh, rw - rr, rh);
  remoteShape.lineTo(-rw + rr, rh);
  remoteShape.quadraticCurveTo(-rw, rh, -rw, rh - rr);
  remoteShape.lineTo(-rw, -rh + rr);
  remoteShape.quadraticCurveTo(-rw, -rh, -rw + rr, -rh);

  const remoteBodyGeo = track(
    new THREE.ExtrudeGeometry(remoteShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 3,
    }),
  );
  const remoteBody = new THREE.Mesh(remoteBodyGeo, absWhiteMat);
  remoteBody.name = 'WallRemoteBody';
  remoteBody.position.set(0, 0, -0.006);
  remoteBody.castShadow = true;
  remoteBody.receiveShadow = true;
  wallRemoteGroup.add(remoteBody);

  // Remote faceplate with micro-labels
  const faceplateTex = track(createRemoteFaceplateTexture(maxAnisotropy));
  const faceplateMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: faceplateTex,
      roughness: 0.35,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const faceplateMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.286, 0.107)), faceplateMat);
  faceplateMesh.position.set(0, 0, 0.0112);
  wallRemoteGroup.add(faceplateMesh);

  // 5 Top Circular Tactile Buttons + 2 Bottom Oval Pill Buttons
  const remoteButtonMeshes = {} as Record<WallRemoteButtonId, THREE.Mesh>;

  const topButtons: Array<{ id: WallRemoteButtonId; x: number; label: string }> = [
    { id: 'flush', x: -0.104, label: 'Remote: Flush Otomatis' },
    { id: 'bidet', x: -0.052, label: 'Remote: Bidet Wash' },
    { id: 'massage', x: 0.0, label: 'Remote: Pijat / Osilasi' },
    { id: 'dryer', x: 0.052, label: 'Remote: Pengering Hangat' },
    { id: 'stop', x: 0.104, label: 'Remote: Stop' },
  ];

  const circleBtnGeo = track(new THREE.CylinderGeometry(0.021, 0.022, 0.005, 28));
  circleBtnGeo.rotateX(Math.PI / 2);

  for (const btn of topButtons) {
    const tex = track(createRemoteButtonTexture(btn.id, maxAnisotropy));
    const faceMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughness: 0.3,
        metalness: 0.02,
      }),
    );
    const sideMat = matteWhiteMat;
    const mesh = new THREE.Mesh(circleBtnGeo, [sideMat, faceMat, sideMat]);
    mesh.name = `RemoteBtn_${btn.id}`;
    mesh.position.set(btn.x, 0.014, 0.0125);
    mesh.userData = {
      interactive: 'remote_btn',
      buttonId: btn.id,
      baseZ: 0.0125,
      label: btn.label,
    };
    wallRemoteGroup.add(mesh);
    interactables.push(mesh);
    remoteButtonMeshes[btn.id] = mesh;
  }

  const pillButtons: Array<{ id: WallRemoteButtonId; x: number; label: string }> = [
    { id: 'night_lid', x: 0.036, label: 'Remote: Buka/Tutup Lid & LED' },
    { id: 'temp', x: 0.102, label: 'Remote: Suhu Pemanas Dudukan' },
  ];

  const pillBtnGeo = track(new THREE.BoxGeometry(0.052, 0.019, 0.0045));
  for (const btn of pillButtons) {
    const tex = track(createRemoteButtonTexture(btn.id, maxAnisotropy));
    const frontMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughness: 0.3,
        metalness: 0.02,
      }),
    );
    const mesh = new THREE.Mesh(pillBtnGeo, [
      matteWhiteMat,
      matteWhiteMat,
      matteWhiteMat,
      matteWhiteMat,
      frontMat,
      matteWhiteMat,
    ]);
    mesh.name = `RemoteBtn_${btn.id}`;
    mesh.position.set(btn.x, -0.036, 0.0124);
    mesh.userData = {
      interactive: 'remote_btn',
      buttonId: btn.id,
      baseZ: 0.0124,
      label: btn.label,
    };
    wallRemoteGroup.add(mesh);
    interactables.push(mesh);
    remoteButtonMeshes[btn.id] = mesh;
  }

  return {
    root,
    toiletGroup,
    wallRemoteGroup,
    lidPivot,
    seatPivot,
    nozzleFlapPivot,
    rearNozzleGroup,
    feminineNozzleGroup,
    rotaryKnobSpinner,
    rotaryHaloMat,
    rotaryBarMat,
    seatHeatOverlayMat,
    dryerGlowMat,
    footSensorLensMat,
    footSensorRingMesh,
    footSensorRingMat,
    bowlWaterMesh,
    bowlVortexMesh,
    bowlVortexMat,
    bowlNightLight,
    bowlNightLightMeshMat,
    waterSprayMesh,
    dryerAirMesh,
    remoteButtonMeshes,
    ledDisplay,
    interactables,
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

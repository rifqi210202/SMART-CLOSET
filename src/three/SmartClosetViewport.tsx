import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAMERA_PRESETS,
  getKnobAccentHex,
  KNOB_MODES,
} from '../logic/smartClosetState';
import type {
  CameraPresetId,
  GlbExportOptions,
  GlbExportResult,
  SmartClosetAction,
  SmartClosetState,
  WallRemoteButtonId,
} from '../types/smartCloset';
import { buildSmartClosetModel, type SmartClosetRig } from './buildSmartClosetModel';
import { exportSmartClosetToGlb } from './glbExporter';
import { createContactShadowTexture, createStudioFloorTexture } from './proceduralTextures';

export interface SmartClosetViewportHandle {
  exportGlb: (options: GlbExportOptions) => Promise<GlbExportResult>;
}

interface SmartClosetViewportProps {
  state: SmartClosetState;
  cameraPreset: CameraPresetId;
  cameraPresetTrigger: number;
  dispatch: (action: SmartClosetAction) => void;
  onUserOrbit?: () => void;
}

// Reusable scratch math objects (zero per-frame GC allocation)
const _dummy = new THREE.Object3D();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _accentColor = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const SmartClosetViewport = forwardRef<SmartClosetViewportHandle, SmartClosetViewportProps>(
  function SmartClosetViewport(
    { state, cameraPreset, cameraPresetTrigger, dispatch, onUserOrbit },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const rigRef = useRef<SmartClosetRig | null>(null);
    const stateRef = useRef<SmartClosetState>(state);
    const dispatchRef = useRef(dispatch);
    const onUserOrbitRef = useRef(onUserOrbit);
    const triggerRenderRef = useRef<(() => void) | null>(null);
    const cameraGoalRef = useRef<{
      active: boolean;
      pos: THREE.Vector3;
      target: THREE.Vector3;
    }>({
      active: false,
      pos: new THREE.Vector3(-1.42, 0.94, 1.56),
      target: new THREE.Vector3(-0.14, 0.24, -0.02),
    });

    const [hoverLabel, setHoverLabel] = useState<string | null>(null);
    const [webglUnavailable, setWebglUnavailable] = useState(false);

    stateRef.current = state;
    dispatchRef.current = dispatch;
    onUserOrbitRef.current = onUserOrbit;

    // Update dynamic LED Display texture & kick render when state changes
    useEffect(() => {
      if (rigRef.current) {
        rigRef.current.ledDisplay.update(state);
      }
      triggerRenderRef.current?.();
    }, [state]);

    // Trigger smooth camera preset glide
    useEffect(() => {
      const preset = CAMERA_PRESETS.find((p) => p.id === cameraPreset);
      if (!preset) return;
      cameraGoalRef.current.pos.set(...preset.position);
      cameraGoalRef.current.target.set(...preset.target);
      cameraGoalRef.current.active = true;
      triggerRenderRef.current?.();
    }, [cameraPreset, cameraPresetTrigger]);

    useImperativeHandle(ref, () => ({
      exportGlb: async (options: GlbExportOptions) => {
        if (!rigRef.current) {
          throw new Error('Model 3D belum siap untuk diekspor.');
        }
        return exportSmartClosetToGlb(rigRef.current, options);
      },
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          alpha: false,
        });
      } catch {
        setWebglUnavailable(true);
        return;
      }

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      renderer.setSize(width, height);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.92;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

      // Scene setup — refined cool-platinum architectural gallery studio so white porcelain pops crisply
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xdde3eb);
      scene.fog = new THREE.Fog(0xdde3eb, 4.8, 12.0);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();

      // Camera & OrbitControls
      const camera = new THREE.PerspectiveCamera(35, width / height, 0.05, 30);
      camera.position.set(-1.42, 0.94, 1.56);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(-0.14, 0.24, -0.02);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 0.32;
      controls.maxDistance = 3.6;
      controls.maxPolarAngle = Math.PI * 0.495;
      controls.minPolarAngle = 0.06;
      controls.update();

      // Balanced 3-Point Warm/Cool Architectural Studio Lighting (calibrated against highlight washout)
      const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0xb8c2d0, 0.58);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff9f0, 1.18);
      keyLight.position.set(1.9, 3.0, 2.3);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 8;
      keyLight.shadow.camera.left = -1.6;
      keyLight.shadow.camera.right = 1.6;
      keyLight.shadow.camera.top = 1.6;
      keyLight.shadow.camera.bottom = -1.6;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xd8e6fa, 0.42);
      fillLight.position.set(-2.5, 1.6, 0.9);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xffffff, 0.52);
      rimLight.position.set(0.2, 1.9, -2.6);
      scene.add(rimLight);

      // Studio Architectural Floor & Seamless Wide Rear Wall for the Wall Remote
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const floorTex = createStudioFloorTexture(maxAniso);
      const floorGeo = new THREE.PlaneGeometry(12, 12);
      const floorMat = new THREE.MeshStandardMaterial({
        color: 0xe3e8ef,
        map: floorTex,
        roughness: 0.78,
        metalness: 0.02,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = 0;
      floorMesh.receiveShadow = true;
      scene.add(floorMesh);

      // Sleek matte architectural studio wall panel behind toilet & holding the Wall Remote
      // Single-sided FrontSide facing +Z so Rear View (-Z) stays 100% unobstructed!
      const wallGeo = new THREE.PlaneGeometry(8.5, 3.2);
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0xe2e7ee,
        roughness: 0.88,
        metalness: 0.01,
        side: THREE.FrontSide,
      });
      const studioWall = new THREE.Mesh(wallGeo, wallMat);
      studioWall.position.set(0, 1.6, -0.372);
      studioWall.receiveShadow = true;
      scene.add(studioWall);

      // Subtle architectural skirting baseboard along floor-wall seam (FrontSide so Rear View stays unobstructed)
      const skirtingGeo = new THREE.PlaneGeometry(8.5, 0.068);
      const skirtingMat = new THREE.MeshStandardMaterial({
        color: 0xd5dce5,
        roughness: 0.68,
        metalness: 0.02,
        side: THREE.FrontSide,
      });
      const skirting = new THREE.Mesh(skirtingGeo, skirtingMat);
      skirting.position.set(0, 0.034, -0.369);
      scene.add(skirting);

      // Soft radial contact shadow plane beneath ceramic toilet base (offset Y = 0.002 to avoid Z-fighting)
      const contactTex = createContactShadowTexture();
      const contactGeo = new THREE.PlaneGeometry(0.68, 0.92);
      const contactMat = new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      });
      const contactShadow = new THREE.Mesh(contactGeo, contactMat);
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.set(0, 0.002, 0.02);
      scene.add(contactShadow);

      // Build the detailed Smart Closet 3D rig
      const rig = buildSmartClosetModel(maxAniso, isSoftwareGl);
      rig.ledDisplay.update(stateRef.current);
      scene.add(rig.root);
      rigRef.current = rig;

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // -------------------------------------------------------------------------
      // ANIMATION KINEMATICS STATE (smooth exponential damping)
      // -------------------------------------------------------------------------
      let curLidAngle = 0;
      let curSeatAngle = 0;
      let curFlapAngle = 0;
      let curRearExt = 0;
      let curFemExt = 0;
      let curKnobAngle = THREE.MathUtils.degToRad(-KNOB_MODES[0].angleDeg);
      let curSeatHeatOpacity = 0;
      let curDryerGlow = 0;
      let curVortexOpacity = 0;
      let vortexSpin = 0;
      let simTime = 0;
      let lastFootPulseId = 0;
      let footPulseTimer = 0;
      let lastRemotePressId = 0;
      let remotePressTimer = 0;
      let pressedRemoteBtn: WallRemoteButtonId | null = null;

      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let lastTimestamp = performance.now();
      let disposed = false;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 75);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function stepSimulation(dt: number): boolean {
        const s = stateRef.current;
        simTime += dt;
        let stillMoving = false;

        // 1. Camera preset glide
        if (cameraGoalRef.current.active) {
          _targetCamPos.copy(cameraGoalRef.current.pos);
          _targetLookAt.copy(cameraGoalRef.current.target);
          const alpha = 1 - Math.exp(-7.5 * dt);
          camera.position.lerp(_targetCamPos, alpha);
          controls.target.lerp(_targetLookAt, alpha);
          if (
            camera.position.distanceToSquared(_targetCamPos) < 0.00015 &&
            controls.target.distanceToSquared(_targetLookAt) < 0.00015
          ) {
            camera.position.copy(_targetCamPos);
            controls.target.copy(_targetLookAt);
            cameraGoalRef.current.active = false;
          } else {
            stillMoving = true;
          }
        }

        // 2. Auto Lid & Seat Kinematics
        const targetLid = s.lidOpen ? -1.66 : 0;
        const targetSeat = s.seatOpen ? -1.52 : 0;
        curLidAngle = THREE.MathUtils.damp(curLidAngle, targetLid, 5.5, dt);
        curSeatAngle = THREE.MathUtils.damp(curSeatAngle, targetSeat, 6.0, dt);
        rig.lidPivot.rotation.x = curLidAngle;
        rig.seatPivot.rotation.x = curSeatAngle;
        if (Math.abs(curLidAngle - targetLid) > 0.003 || Math.abs(curSeatAngle - targetSeat) > 0.003) {
          stillMoving = true;
        }

        // 3. Dual Parallel Bidet Nozzles + Sloped White Hood + Water Spray Arc
        const bidetActive = s.bidetMode !== 'off';
        const posOffset = (s.nozzlePosition - 2) * 0.011;
        const oscOffset = s.bidetOscillate ? Math.sin(simTime * 5.0) * 0.012 : 0;
        // Both parallel stainless-steel wands emerge cleanly together, with active wand slightly ahead
        const targetRear =
          s.bidetMode === 'rear'
            ? 0.112 + posOffset + oscOffset
            : s.bidetMode === 'feminine'
              ? 0.103 + posOffset * 0.5
              : 0;
        const targetFem =
          s.bidetMode === 'feminine'
            ? 0.114 + posOffset + oscOffset
            : s.bidetMode === 'rear'
              ? 0.103 + posOffset * 0.5
              : 0;

        curRearExt = THREE.MathUtils.damp(curRearExt, targetRear, 9.5, dt);
        curFemExt = THREE.MathUtils.damp(curFemExt, targetFem, 9.5, dt);

        // Keep sloped white hood open while either wand is still retracting so it never clips the tubes
        const wandsClear = curRearExt < 0.012 && curFemExt < 0.012;
        const targetFlap = bidetActive || !wandsClear ? -1.01 : 0;
        curFlapAngle = THREE.MathUtils.damp(curFlapAngle, targetFlap, 11.0, dt);

        rig.nozzleFlapPivot.rotation.x = curFlapAngle;
        // Move each wand along its downward angled axis (angle = 0.56 rad) from deeper resting base
        const cosA = Math.cos(0.56);
        const sinA = Math.sin(0.56);
        rig.rearNozzleGroup.position.set(
          -0.010,
          -0.001 - curRearExt * sinA,
          -0.004 + curRearExt * cosA,
        );
        rig.feminineNozzleGroup.position.set(
          0.010,
          -0.001 - curFemExt * sinA,
          -0.004 + curFemExt * cosA,
        );

        if (
          bidetActive ||
          Math.abs(curFlapAngle - targetFlap) > 0.004 ||
          Math.abs(curRearExt - targetRear) > 0.001 ||
          Math.abs(curFemExt - targetFem) > 0.001
        ) {
          stillMoving = true;
        }

        // Water spray arc droplets emerging from the 2 inline top orifices of the active wand
        const activeExt = s.bidetMode === 'rear' ? curRearExt : s.bidetMode === 'feminine' ? curFemExt : 0;
        const showSpray = bidetActive && activeExt > 0.072;
        rig.waterSprayMesh.visible = showSpray;
        if (showSpray) {
          const nozzleX = s.bidetMode === 'rear' ? -0.010 : 0.010;
          const baseTipY = 0.365 - 0.001 - activeExt * sinA;
          const baseTipZ = -0.132 - 0.004 + activeExt * cosA;
          const speed = 1.8 + s.waterPressure * 0.55;
          const arcHeight = 0.105 + s.waterPressure * 0.024;
          const arcReach = s.bidetMode === 'feminine' ? 0.135 : 0.108;

          for (let i = 0; i < 48; i++) {
            const phase = ((simTime * speed + i / 48) % 1);
            // Emit directly from the two inline top orifices (local z = -0.0175 and -0.0075)
            const localOrificeZ = i % 2 === 0 ? -0.0175 : -0.0075;
            const localOrificeY = 0.0092;
            const tipY = baseTipY + localOrificeY * cosA - localOrificeZ * sinA;
            const tipZ = baseTipZ + localOrificeY * sinA + localOrificeZ * cosA;
            const spreadX = ((i % 3) - 1) * 0.0028 * (0.2 + phase);
            const px = nozzleX + spreadX;
            const py = tipY + Math.sin(phase * Math.PI) * arcHeight - phase * phase * 0.075;
            const pz = tipZ + phase * arcReach;
            const scale = 0.62 + (1 - Math.abs(phase - 0.5) * 1.4) * 0.52;
            _dummy.position.set(px, py, pz);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.setScalar(Math.max(0.2, scale));
            _dummy.updateMatrix();
            rig.waterSprayMesh.setMatrixAt(i, _dummy.matrix);
          }
          rig.waterSprayMesh.instanceMatrix.needsUpdate = true;
          stillMoving = true;
        }

        // 4. Warm Air Dryer Glow & Rising Warm Airflow Stream
        const targetDryerGlow = s.dryerActive ? 0.85 + s.dryerTempLevel * 0.38 : 0;
        curDryerGlow = THREE.MathUtils.damp(curDryerGlow, targetDryerGlow, 6.0, dt);
        rig.dryerGlowMat.emissiveIntensity = curDryerGlow;
        rig.dryerAirMesh.visible = s.dryerActive;
        if (s.dryerActive) {
          for (let i = 0; i < 36; i++) {
            const phase = ((simTime * 1.4 + i / 36) % 1);
            const swirl = Math.sin(phase * Math.PI * 2 + i) * 0.025;
            const px = 0.048 - phase * 0.055 + swirl;
            const py = 0.365 - 0.015 + Math.sin(phase * Math.PI) * 0.065;
            const pz = -0.12 + phase * 0.24;
            _dummy.position.set(px, py, pz);
            _dummy.rotation.set(Math.PI / 2 - 0.35, swirl * 4, 0);
            _dummy.scale.set(1, 0.7 + phase * 0.6, 1);
            _dummy.updateMatrix();
            rig.dryerAirMesh.setMatrixAt(i, _dummy.matrix);
          }
          rig.dryerAirMesh.instanceMatrix.needsUpdate = true;
          stillMoving = true;
        } else if (curDryerGlow > 0.02) {
          stillMoving = true;
        }

        // 5. Heated Seat Thermal Contour Glow
        const targetSeatOpacity =
          s.seatTempLevel === 0 ? 0 : 0.06 + s.seatTempLevel * 0.075;
        curSeatHeatOpacity = THREE.MathUtils.damp(curSeatHeatOpacity, targetSeatOpacity, 4.5, dt);
        rig.seatHeatOverlayMat.opacity = curSeatHeatOpacity;
        if (Math.abs(curSeatHeatOpacity - targetSeatOpacity) > 0.002) {
          stillMoving = true;
        }

        // 6. Cyclone Auto Flush Vortex & Water Level Drop
        const targetVortex = s.flushActive ? 0.78 : 0;
        curVortexOpacity = THREE.MathUtils.damp(curVortexOpacity, targetVortex, 5.5, dt);
        rig.bowlVortexMat.opacity = curVortexOpacity;
        rig.bowlVortexMesh.visible = curVortexOpacity > 0.01;
        if (curVortexOpacity > 0.01) {
          vortexSpin += dt * 9.5;
          rig.bowlVortexMesh.rotation.z = vortexSpin;
          rig.bowlWaterMesh.position.y = 0.188 - Math.sin(vortexSpin * 0.4) * 0.016 * curVortexOpacity;
          stillMoving = true;
        } else {
          rig.bowlWaterMesh.position.y = 0.188;
        }

        // 7. Interior Bowl Night Light
        rig.bowlNightLight.intensity = s.nightLight ? 0.55 : 0.0;
        rig.bowlNightLightMeshMat.emissiveIntensity = s.nightLight ? 0.9 : 0.05;

        // 8. Side Rotary Dial Rotation & Mode LED Halo Color
        const targetKnobAngle = THREE.MathUtils.degToRad(-KNOB_MODES[s.knobIndex].angleDeg);
        curKnobAngle = THREE.MathUtils.damp(curKnobAngle, targetKnobAngle, 10.0, dt);
        rig.rotaryKnobSpinner.rotation.z = curKnobAngle;
        if (Math.abs(curKnobAngle - targetKnobAngle) > 0.003) {
          stillMoving = true;
        }

        _accentColor.set(getKnobAccentHex(s));
        rig.rotaryHaloMat.color.lerp(_accentColor, 0.2);
        rig.rotaryHaloMat.emissive.lerp(_accentColor, 0.2);
        rig.rotaryBarMat.color.lerp(_accentColor, 0.2);
        rig.rotaryBarMat.emissive.lerp(_accentColor, 0.2);

        // 9. Foot Kick Sensor IR Pulse & Floor Scan Ring
        if (s.footSensorPulseId !== lastFootPulseId) {
          lastFootPulseId = s.footSensorPulseId;
          footPulseTimer = 1.0;
        }
        if (footPulseTimer > 0) {
          footPulseTimer = Math.max(0, footPulseTimer - dt * 1.35);
          rig.footSensorLensMat.emissiveIntensity = 0.2 + footPulseTimer * 2.4;
          const ringScale = 1 + (1 - footPulseTimer) * 1.15;
          rig.footSensorRingMesh.scale.setScalar(ringScale);
          rig.footSensorRingMat.opacity = 0.18 + footPulseTimer * 0.65;
          stillMoving = true;
        } else {
          rig.footSensorLensMat.emissiveIntensity = 0.18;
          rig.footSensorRingMesh.scale.setScalar(1);
          rig.footSensorRingMat.opacity = 0.22;
        }

        // 10. Wall Remote Button Physical Press Depression
        if (s.remotePressId !== lastRemotePressId && s.remotePressButton) {
          lastRemotePressId = s.remotePressId;
          pressedRemoteBtn = s.remotePressButton;
          remotePressTimer = 1.0;
        }
        if (remotePressTimer > 0 && pressedRemoteBtn) {
          remotePressTimer = Math.max(0, remotePressTimer - dt * 5.0);
          const btnMesh = rig.remoteButtonMeshes[pressedRemoteBtn];
          if (btnMesh) {
            const baseZ = (btnMesh.userData.baseZ as number) ?? 0.0125;
            btnMesh.position.z = baseZ - Math.sin(remotePressTimer * Math.PI) * 0.0032;
          }
          stillMoving = true;
        }

        return stillMoving;
      }

      function requestRender() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame((now) => {
          if (disposed) return;
          renderDirty = false;
          const dt = Math.min(0.08, Math.max(0.004, (now - lastTimestamp) / 1000));
          lastTimestamp = now;

          const activeAnim = stepSimulation(dt);
          controls.update();
          renderer.render(scene, camera);

          const done = () => {
            renderBusy = false;
            if (disposed) return;
            if (renderDirty || activeAnim) {
              requestRender();
            }
          };

          if (isSoftwareGl) {
            afterDraw(done);
          } else {
            done();
          }
        });
      }

      triggerRenderRef.current = requestRender;

      controls.addEventListener('change', () => {
        requestRender();
      });
      controls.addEventListener('start', () => {
        cameraGoalRef.current.active = false;
        onUserOrbitRef.current?.();
      });

      // -------------------------------------------------------------------------
      // 3D RAYCAST INTERACTION (Click Lid, Rotary Knob, Foot Sensor, Wall Remote!)
      // -------------------------------------------------------------------------
      const raycaster = new THREE.Raycaster();
      let pointerDownX = 0;
      let pointerDownY = 0;
      let lastHoverCheck = 0;

      const updatePointer = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (e: PointerEvent) => {
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
      };

      const onPointerMove = (e: PointerEvent) => {
        const now = performance.now();
        if (now - lastHoverCheck < 55) return;
        lastHoverCheck = now;
        updatePointer(e);
        raycaster.setFromCamera(_rayMouse, camera);
        const hits = raycaster.intersectObjects(rig.interactables, false);
        if (hits.length > 0) {
          const label = hits[0].object.userData.label as string | undefined;
          renderer.domElement.style.cursor = 'pointer';
          setHoverLabel(label ?? null);
        } else {
          renderer.domElement.style.cursor = 'grab';
          setHoverLabel(null);
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
        if (dist > 6) return; // User was orbiting, not clicking

        updatePointer(e);
        raycaster.setFromCamera(_rayMouse, camera);
        const hits = raycaster.intersectObjects(rig.interactables, false);
        if (hits.length === 0) return;

        const target = hits[0].object;
        const kind = target.userData.interactive as string | undefined;

        if (kind === 'lid') {
          dispatchRef.current({ type: 'TOGGLE_LID', source: 'Klik 3D → Smart Lid' });
        } else if (kind === 'knob') {
          dispatchRef.current({ type: 'ROTATE_KNOB', delta: 1 });
        } else if (kind === 'foot_sensor') {
          dispatchRef.current({ type: 'TRIGGER_FOOT_KICK' });
        } else if (kind === 'remote_btn') {
          const buttonId = target.userData.buttonId as WallRemoteButtonId;
          dispatchRef.current({ type: 'PRESS_REMOTE_BUTTON', button: buttonId });
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      // Resize observer
      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      };
      window.addEventListener('resize', handleResize);

      // Initial draw
      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', handleResize);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        controls.dispose();
        rig.dispose();
        floorGeo.dispose();
        floorMat.dispose();
        floorTex.dispose();
        wallGeo.dispose();
        wallMat.dispose();
        skirtingGeo.dispose();
        skirtingMat.dispose();
        contactGeo.dispose();
        contactMat.dispose();
        contactTex.dispose();
        envTex.dispose();
        renderer.dispose();
        rigRef.current = null;
        triggerRenderRef.current = null;
      };
    }, []);

    if (webglUnavailable) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#edf0f4] text-slate-700 p-8 text-center">
          <p className="text-lg font-semibold">WebGL tidak tersedia di browser ini</p>
          <p className="text-sm text-slate-500 mt-2 max-w-md">
            Aktifkan akselerasi grafis WebGL2 untuk melihat dan berinteraksi dengan model 3D Smart
            Closet secara real-time.
          </p>
        </div>
      );
    }

    return (
      <div className="relative w-full h-full">
        <div
          ref={mountRef}
          data-testid="smart-closet-canvas-container"
          data-lid-open={String(state.lidOpen)}
          data-seat-open={String(state.seatOpen)}
          data-bidet-mode={state.bidetMode}
          data-dryer-active={String(state.dryerActive)}
          data-flush-active={String(state.flushActive)}
          data-knob-index={String(state.knobIndex)}
          className="w-full h-full cursor-grab active:cursor-grabbing"
        />

        {hoverLabel && (
          <div
            role="status"
            className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-20 bg-slate-900/90 text-white text-xs font-medium px-3 py-1.5 rounded-lg shadow-sm whitespace-nowrap"
          >
            {hoverLabel}
          </div>
        )}
      </div>
    );
  },
);

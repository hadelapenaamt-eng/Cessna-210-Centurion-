import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  StationWeights,
  WeightBalanceResult,
} from '../data/cessna210Specs';
import { buildCessna210Model, stationToX } from './cessna210Model';

interface Cessna3DViewerProps {
  result: WeightBalanceResult;
  weights: StationWeights;
  registration: string;
  maxEngineRpm?: number;
  idleEngineRpm?: number;
  gearRetracted: boolean;
  onToggleGear: () => void;
}

type CameraPreset = 'threeQuarter' | 'side' | 'top' | 'front';
type EngineState = 'OFF' | 'STARTING' | 'RUNNING' | 'STOPPING';

// Module-scope reusable math objects (zero GC in render loop)
const _camPosTarget = new THREE.Vector3();
const _camTargetTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createApronTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Bright Modern Engineering hangar studio floor
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 1024, 1024);

  // Clean architectural slab grid
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 1024; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  // Subtle orange engineering subgrid
  ctx.strokeStyle = 'rgba(255, 121, 0, 0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 1024; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(38, 55, 70, 0.30)');
  grad.addColorStop(0.55, 'rgba(38, 55, 70, 0.12)');
  grad.addColorStop(1, 'rgba(38, 55, 70, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Cessna3DViewer: React.FC<Cessna3DViewerProps> = ({
  result,
  weights,
  registration,
  maxEngineRpm = 2625,
  idleEngineRpm = 650,
  gearRetracted,
  onToggleGear,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [showLoadMarkers, setShowLoadMarkers] = useState<boolean>(true);
  const [activePreset, setActivePreset] = useState<CameraPreset>('threeQuarter');

  // Engine & Propeller State (Continental IO-470-E, max 2,625 RPM per TCDS 3A21)
  const [engineState, setEngineState] = useState<EngineState>('OFF');
  const [targetRpm, setTargetRpm] = useState<number>(1200);
  const [displayRpm, setDisplayRpm] = useState<number>(0);

  // Mutable simulation state read by the Three.js loop without re-creating the scene
  const simStateRef = useRef({
    targetAttitudeDeg: result.attitudeAngleDeg,
    currentAttitudeDeg: result.attitudeAngleDeg,
    targetCgStation: result.takeoffCg,
    currentCgStation: result.takeoffCg,
    envelopeStatus: result.envelopeStatus,
    fwdLimit: result.forwardCgLimit,
    aftLimit: result.aftCgLimit,
    gearRetracted,
    gearProgress: gearRetracted ? 1 : 0,
    showLoadMarkers,
    weights: { ...weights },
    registration,
    engineState: 'OFF' as EngineState,
    targetRpm: 1200,
    currentRpm: 0,
    propAngleRad: 0,
    maxEngineRpm,
    idleEngineRpm,
  });

  useEffect(() => {
    simStateRef.current.targetAttitudeDeg = result.attitudeAngleDeg;
    simStateRef.current.targetCgStation = result.takeoffCg;
    simStateRef.current.envelopeStatus = result.envelopeStatus;
    simStateRef.current.fwdLimit = result.forwardCgLimit;
    simStateRef.current.aftLimit = result.aftCgLimit;
    simStateRef.current.gearRetracted = gearRetracted;
    simStateRef.current.showLoadMarkers = showLoadMarkers;
    simStateRef.current.weights = { ...weights };
    simStateRef.current.registration = registration;
    simStateRef.current.maxEngineRpm = maxEngineRpm;
    simStateRef.current.idleEngineRpm = idleEngineRpm;
    triggerUpdateRef.current?.();
  }, [result, weights, gearRetracted, showLoadMarkers, registration, maxEngineRpm, idleEngineRpm]);

  const handleEngineCommand = (cmd: EngineState) => {
    if (cmd === 'OFF') {
      simStateRef.current.engineState = 'OFF';
      simStateRef.current.currentRpm = 0;
      setEngineState('OFF');
      setDisplayRpm(0);
    } else if (cmd === 'STARTING') {
      const nextTarget = Math.max(idleEngineRpm, targetRpm);
      setTargetRpm(nextTarget);
      simStateRef.current.targetRpm = nextTarget;
      simStateRef.current.engineState = 'STARTING';
      setEngineState('STARTING');
    } else if (cmd === 'RUNNING') {
      const nextTarget = Math.max(600, Math.min(maxEngineRpm, targetRpm));
      setTargetRpm(nextTarget);
      simStateRef.current.targetRpm = nextTarget;
      simStateRef.current.engineState = 'RUNNING';
      if (simStateRef.current.currentRpm < 300) {
        simStateRef.current.currentRpm = nextTarget;
      }
      setEngineState('RUNNING');
    } else if (cmd === 'STOPPING') {
      simStateRef.current.engineState = 'STOPPING';
      setEngineState('STOPPING');
    }
    triggerUpdateRef.current?.();
  };

  const handleRpmChange = (rpmVal: number) => {
    const clamped = Math.max(600, Math.min(maxEngineRpm, rpmVal));
    setTargetRpm(clamped);
    simStateRef.current.targetRpm = clamped;
    if (simStateRef.current.engineState === 'OFF') {
      simStateRef.current.engineState = 'RUNNING';
      setEngineState('RUNNING');
    }
    triggerUpdateRef.current?.();
  };

  const triggerUpdateRef = useRef<(() => void) | null>(null);
  const setCameraPresetRef = useRef<((preset: CameraPreset) => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL rendering context is unavailable in this browser.');
      return;
    }

    let viewportW = Math.max(container.clientWidth, 320);
    let viewportH = Math.max(container.clientHeight, 320);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(viewportW, viewportH);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D graphics context was interrupted. Reloading viewport...');
    };
    const handleContextRestored = () => {
      setWebglError(null);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F8FAFC');
    scene.fog = new THREE.FogExp2('#F8FAFC', 0.012);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Dual-camera setup:
    // - PerspectiveCamera for natural 3/4 view
    // - OrthographicCamera for distortion-free Side Profile, Top Plan, and Nose Front views
    const perspCamera = new THREE.PerspectiveCamera(32, viewportW / viewportH, 0.1, 140);
    const orthoCamera = new THREE.OrthographicCamera(-6, 6, 4, -4, 0.1, 140);
    let activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera = perspCamera;
    let currentPreset: CameraPreset = 'threeQuarter';
    let orthoHalfHeight = 3.2;

    const applyOrthoFrustum = (aspect: number, halfH: number) => {
      orthoHalfHeight = halfH;
      orthoCamera.left = -halfH * aspect;
      orthoCamera.right = halfH * aspect;
      orthoCamera.top = halfH;
      orthoCamera.bottom = -halfH;
      orthoCamera.updateProjectionMatrix();
    };

    const getPresetConfig = (preset: CameraPreset, aspect: number) => {
      // Aircraft span: X [-2.39 m .. +6.22 m] (center ~1.92 m, len 8.61 m)
      //                Z [-5.60 m .. +5.60 m] (center 0.0 m, span 11.20 m)
      //                Y [0.00 m .. +2.95 m] (center ~1.35 m)
      if (preset === 'side') {
        const halfH = Math.max(2.35, 5.05 / Math.max(aspect, 0.6));
        return {
          isOrtho: true,
          halfH,
          pos: new THREE.Vector3(1.92, 1.38, 22.0),
          target: new THREE.Vector3(1.92, 1.38, 0),
        };
      }
      if (preset === 'top') {
        const halfH = Math.max(6.45, 5.15 / Math.max(aspect, 0.6));
        return {
          isOrtho: true,
          halfH,
          pos: new THREE.Vector3(1.88, 22.0, 0.0005),
          target: new THREE.Vector3(1.88, 1.20, 0),
        };
      }
      if (preset === 'front') {
        const halfH = Math.max(2.30, 6.35 / Math.max(aspect, 0.6));
        return {
          isOrtho: true,
          halfH,
          pos: new THREE.Vector3(-18.0, 1.38, 0),
          target: new THREE.Vector3(1.40, 1.38, 0),
        };
      }
      // 3/4 Perspective View
      const distScale = aspect < 1.35 ? 1.35 / Math.max(aspect, 0.65) : 1.0;
      const basePos = new THREE.Vector3(-7.4, 3.65, 9.4);
      const baseTarget = new THREE.Vector3(1.35, 1.22, 0);
      const offset = basePos.clone().sub(baseTarget).multiplyScalar(distScale);
      return {
        isOrtho: false,
        halfH: 3.5,
        pos: baseTarget.clone().add(offset),
        target: baseTarget,
      };
    };

    const initCfg = getPresetConfig('threeQuarter', viewportW / viewportH);
    perspCamera.position.copy(initCfg.pos);

    const controls = new OrbitControls<THREE.PerspectiveCamera | THREE.OrthographicCamera>(
      perspCamera,
      renderer.domElement
    );
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.2;
    controls.maxDistance = 32;
    controls.minZoom = 0.45;
    controls.maxZoom = 4.0;
    controls.minPolarAngle = 0.0;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.target.copy(initCfg.target);
    controls.update();

    // 3-Point Bright Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.90);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.75);
    keyLight.position.set(-6.5, 12.0, 9.0);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 38;
      keyLight.shadow.camera.left = -9;
      keyLight.shadow.camera.right = 9;
      keyLight.shadow.camera.top = 9;
      keyLight.shadow.camera.bottom = -9;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.015;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.55);
    fillLight.position.set(8.0, 6.0, -8.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffedd5, 0.45);
    rimLight.position.set(10.0, 4.5, 6.0);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const apronTex = createApronTexture(maxAniso);
    const shadowTex = createContactShadowTexture();

    // Hangar Apron Floor (Y = 0)
    const floorGeo = new THREE.PlaneGeometry(56, 56);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: apronTex,
      roughness: 0.92,
      metalness: 0.03,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = !isSoftwareGl;
    scene.add(floorMesh);

    // Ground Station Scale Reference Lines on Hangar Apron
    const datumGroup = new THREE.Group();
    datumGroup.position.y = 0.008;
    const stationMarkers = [
      { st: 0, color: 0xff7900, len: 3.4 }, // Firewall Datum 0.0"
      { st: 36, color: 0x64748b, len: 2.4 }, // Front seats
      { st: 48, color: 0x64748b, len: 2.4 }, // Fuel tanks
      { st: 70, color: 0x64748b, len: 2.4 }, // Rear seats
      { st: 95, color: 0x64748b, len: 2.4 }, // Baggage
    ];
    stationMarkers.forEach(({ st, color, len }) => {
      const lineGeo = new THREE.PlaneGeometry(0.032, len);
      lineGeo.rotateX(-Math.PI / 2);
      const lineMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: st === 0 ? 0.85 : 0.40,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const m = new THREE.Mesh(lineGeo, lineMat);
      m.position.x = stationToX(st);
      datumGroup.add(m);
    });
    const axisGeo = new THREE.PlaneGeometry(10.6, 0.022);
    axisGeo.rotateX(-Math.PI / 2);
    const axisMat = new THREE.MeshBasicMaterial({
      color: 0xff7900,
      transparent: true,
      opacity: 0.40,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const axisMesh = new THREE.Mesh(axisGeo, axisMat);
    axisMesh.position.x = 1.65;
    datumGroup.add(axisMesh);
    scene.add(datumGroup);

    // Contact shadow grounding plane beneath aircraft
    const contactShadowGeo = new THREE.PlaneGeometry(10.5, 11.8);
    contactShadowGeo.rotateX(-Math.PI / 2);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.50,
    });
    const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadow.position.set(1.3, 0.014, 0);
    scene.add(contactShadow);

    // =========================================================================
    // RECONSTRUCTED ORIGINAL 1960 CESSNA 210 CENTURION RIG
    // =========================================================================
    const cessnaRig = buildCessna210Model(
      simStateRef.current.registration,
      maxAniso,
      isSoftwareGl
    );
    scene.add(cessnaRig.root);

    // =========================================================================
    // LIVE 3D CENTER OF GRAVITY (CG) & LOADING STATION MARKERS
    // =========================================================================
    const cgIndicatorGroup = new THREE.Group();
    cessnaRig.airframeGroup.add(cgIndicatorGroup);

    const cgSphereGeo = new THREE.SphereGeometry(0.10, 20, 20);
    const cgSphereMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    const cgSphere = new THREE.Mesh(cgSphereGeo, cgSphereMat);
    cgSphere.position.set(0, -0.68, 0);
    cgIndicatorGroup.add(cgSphere);

    const plumbGeo = new THREE.CylinderGeometry(0.011, 0.011, 1.48, 8);
    const plumbMesh = new THREE.Mesh(plumbGeo, cgSphereMat);
    plumbMesh.position.set(0, 0.04, 0);
    cgIndicatorGroup.add(plumbMesh);

    const limitBarMat = new THREE.MeshBasicMaterial({
      color: 0xff7900,
      transparent: true,
      opacity: 0.80,
    });
    const limitBarGeo = new THREE.BoxGeometry(1, 0.022, 0.036);
    const limitBarMesh = new THREE.Mesh(limitBarGeo, limitBarMat);
    limitBarMesh.position.set(0, -0.68, 0);
    cessnaRig.airframeGroup.add(limitBarMesh);

    // Dynamic Station Mass Cubes (Port = +Z, Starboard = -Z)
    const loadMarkersGroup = new THREE.Group();
    cessnaRig.airframeGroup.add(loadMarkersGroup);

    const makeLoadBlock = (color: number, x: number, y: number, z: number) => {
      const geo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.2,
        roughness: 0.35,
        transparent: true,
        opacity: 0.86,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      loadMarkersGroup.add(mesh);
      return mesh;
    };

    const loadBlocks = {
      pilot: makeLoadBlock(0xff7900, stationToX(36), 0.14, 0.24), // Port (+Z)
      frontPassenger: makeLoadBlock(0xfb923c, stationToX(36), 0.14, -0.24), // Starboard (-Z)
      rearLeft: makeLoadBlock(0x0284c7, stationToX(70), 0.12, 0.22), // Port (+Z)
      rearRight: makeLoadBlock(0x38bdf8, stationToX(70), 0.12, -0.22), // Starboard (-Z)
      leftFuel: makeLoadBlock(0xeab308, stationToX(48), 0.72, 1.55), // Port (+Z) Wing Tank
      rightFuel: makeLoadBlock(0xeab308, stationToX(48), 0.72, -1.55), // Starboard (-Z) Wing Tank
      baggage: makeLoadBlock(0x64748b, stationToX(95), 0.08, 0),
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, activeCamera);
    }

    // Camera transition state
    let camTransitioning = false;
    setCameraPresetRef.current = (preset: CameraPreset) => {
      setActivePreset(preset);
      currentPreset = preset;
      const aspect = viewportW / viewportH;
      const cfg = getPresetConfig(preset, aspect);

      if (cfg.isOrtho) {
        const switchingType = activeCamera !== orthoCamera;
        activeCamera = orthoCamera;
        applyOrthoFrustum(aspect, cfg.halfH);
        orthoCamera.zoom = 1;
        orthoCamera.updateProjectionMatrix();
        controls.object = orthoCamera;

        if (switchingType) {
          // Place cleanly along axis when transitioning from perspective -> orthographic
          orthoCamera.position.copy(cfg.pos);
          controls.target.copy(cfg.target);
          orthoCamera.up.set(0, 1, 0);
          controls.update();
          camTransitioning = false;
        } else {
          _camPosTarget.copy(cfg.pos);
          _camTargetTarget.copy(cfg.target);
          camTransitioning = true;
        }
      } else {
        const switchingType = activeCamera !== perspCamera;
        activeCamera = perspCamera;
        perspCamera.aspect = aspect;
        perspCamera.updateProjectionMatrix();
        controls.object = perspCamera;

        if (switchingType) {
          perspCamera.position.copy(cfg.pos);
          controls.target.copy(cfg.target);
          perspCamera.up.set(0, 1, 0);
          controls.update();
          camTransitioning = false;
        } else {
          _camPosTarget.copy(cfg.pos);
          _camTargetTarget.copy(cfg.target);
          camTransitioning = true;
        }
      }

      requestRender();
    };

    const handleControlStart = () => {
      camTransitioning = false;
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', () => requestRender());

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();
    let lastReg = simStateRef.current.registration;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let lastHudSyncTime = 0;

    function updateSceneState(dt: number): boolean {
      const st = simStateRef.current;
      let needsAnotherFrame = false;

      // Update registration N-number on fuselage if edited
      if (st.registration !== lastReg) {
        lastReg = st.registration;
        cessnaRig.setRegistration(lastReg);
      }

      // Smoothly damp rigid-body aircraft pitch attitude around main gear pivot (0, 0, 0)
      const attDiff = Math.abs(st.targetAttitudeDeg - st.currentAttitudeDeg);
      if (attDiff > 0.01) {
        st.currentAttitudeDeg = THREE.MathUtils.damp(
          st.currentAttitudeDeg,
          st.targetAttitudeDeg,
          7.5,
          dt
        );
        needsAnotherFrame = true;
      } else {
        st.currentAttitudeDeg = st.targetAttitudeDeg;
      }

      // Nose points -X, tail points +X:
      // +attitudeAngleDeg (tail-down/nose-up) => rotation.z = -degToRad(attitudeAngleDeg)
      cessnaRig.root.rotation.z = THREE.MathUtils.degToRad(-st.currentAttitudeDeg);

      // Engine RPM & Coaxial Propeller Crankshaft Rotation (independent of aircraft pitch)
      if (st.engineState === 'STARTING') {
        const goal = Math.max(st.idleEngineRpm, st.targetRpm);
        st.currentRpm = THREE.MathUtils.damp(st.currentRpm, goal, 1.8, dt);
        if (Math.abs(goal - st.currentRpm) < 18) {
          st.currentRpm = goal;
          st.engineState = 'RUNNING';
          setEngineState('RUNNING');
        }
        needsAnotherFrame = true;
      } else if (st.engineState === 'RUNNING') {
        const goal = Math.max(600, Math.min(st.maxEngineRpm, st.targetRpm));
        st.currentRpm = THREE.MathUtils.damp(st.currentRpm, goal, 4.0, dt);
        needsAnotherFrame = true;
      } else if (st.engineState === 'STOPPING') {
        st.currentRpm = THREE.MathUtils.damp(st.currentRpm, 0, 2.2, dt);
        if (st.currentRpm < 5) {
          st.currentRpm = 0;
          st.engineState = 'OFF';
          setEngineState('OFF');
          setDisplayRpm(0);
        } else {
          needsAnotherFrame = true;
        }
      } else {
        st.currentRpm = 0;
      }

      if (st.currentRpm > 0.1) {
        const rpmNorm = THREE.MathUtils.clamp(st.currentRpm / st.maxEngineRpm, 0, 1);
        // Smooth forward visual angular speed scaling monotonically with simulated RPM
        const visualOmega = 2.0 + rpmNorm * 32.0;
        st.propAngleRad = (st.propAngleRad - visualOmega * dt) % (Math.PI * 200);
        cessnaRig.setPropellerState(st.propAngleRad, rpmNorm);
        needsAnotherFrame = true;
      } else {
        cessnaRig.setPropellerState(st.propAngleRad, 0);
      }

      const nowMs = performance.now();
      if (nowMs - lastHudSyncTime > 90) {
        lastHudSyncTime = nowMs;
        setDisplayRpm(Math.round(st.currentRpm));
      }

      // Landing gear retraction kinematics (forward-retracting nose gear, aft-retracting main gear)
      const gearTarget = st.gearRetracted ? 1 : 0;
      if (Math.abs(gearTarget - st.gearProgress) > 0.005) {
        st.gearProgress = THREE.MathUtils.damp(st.gearProgress, gearTarget, 6.5, dt);
        needsAnotherFrame = true;
      } else {
        st.gearProgress = gearTarget;
      }
      cessnaRig.setGearProgress(st.gearProgress);

      // Live CG indicator & approved bracket update
      st.currentCgStation = THREE.MathUtils.damp(st.currentCgStation, st.targetCgStation, 10, dt);
      if (Math.abs(st.targetCgStation - st.currentCgStation) > 0.01) {
        needsAnotherFrame = true;
      }
      cgIndicatorGroup.position.x = stationToX(st.currentCgStation);

      const statusHex =
        st.envelopeStatus === 'OUTSIDE_LIMITS'
          ? 0xdc2626
          : st.envelopeStatus === 'APPROACHING_LIMITS'
            ? 0xff7900
            : 0x16a34a;
      cgSphereMat.color.setHex(statusHex);
      cgSphereMat.emissive.setHex(statusHex);

      const fwdX = stationToX(st.fwdLimit);
      const aftX = stationToX(st.aftLimit);
      limitBarMesh.scale.x = Math.max(0.05, aftX - fwdX);
      limitBarMesh.position.x = (fwdX + aftX) * 0.5;

      loadMarkersGroup.visible = st.showLoadMarkers;
      if (st.showLoadMarkers) {
        const scaleBlock = (mesh: THREE.Mesh, w: number, refMax: number) => {
          mesh.visible = w > 0.5;
          const s = THREE.MathUtils.clamp(0.35 + (w / refMax) * 0.85, 0.35, 1.35);
          mesh.scale.set(s, s, s);
        };
        scaleBlock(loadBlocks.pilot, st.weights.pilot, 220);
        scaleBlock(loadBlocks.frontPassenger, st.weights.frontPassenger, 220);
        scaleBlock(loadBlocks.rearLeft, st.weights.rearLeft, 220);
        scaleBlock(loadBlocks.rearRight, st.weights.rearRight, 220);
        scaleBlock(loadBlocks.leftFuel, st.weights.leftFuel, 165);
        scaleBlock(loadBlocks.rightFuel, st.weights.rightFuel, 165);
        scaleBlock(loadBlocks.baggage, st.weights.baggage, 120);
      }

      // Smooth scripted camera preset transition
      if (camTransitioning) {
        activeCamera.position.lerp(_camPosTarget, 1 - Math.exp(-8 * dt));
        controls.target.lerp(_camTargetTarget, 1 - Math.exp(-8 * dt));
        if (
          activeCamera.position.distanceTo(_camPosTarget) < 0.04 &&
          controls.target.distanceTo(_camTargetTarget) < 0.04
        ) {
          activeCamera.position.copy(_camPosTarget);
          controls.target.copy(_camTargetTarget);
          camTransitioning = false;
        } else {
          needsAnotherFrame = true;
        }
      }

      const controlsChanged = controls.update();
      if (controlsChanged) {
        needsAnotherFrame = true;
      }

      return needsAnotherFrame;
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.08);
        lastTime = now;

        const keepAnimating = updateSceneState(dt);
        renderer.render(scene, activeCamera);

        const done = () => {
          renderBusy = false;
          if (disposed) return;
          if (renderDirty || keepAnimating) {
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

    triggerUpdateRef.current = requestRender;
    requestRender();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        viewportW = Math.max(entry.contentRect.width, 280);
        viewportH = Math.max(entry.contentRect.height, 260);
        const aspect = viewportW / viewportH;
        perspCamera.aspect = aspect;
        perspCamera.updateProjectionMatrix();
        const cfg = getPresetConfig(currentPreset, aspect);
        applyOrthoFrustum(aspect, cfg.isOrtho ? cfg.halfH : orthoHalfHeight);
        renderer.setSize(viewportW, viewportH);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      cessnaRig.dispose();
      apronTex.dispose();
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  const rpmPct = Math.min(100, (displayRpm / maxEngineRpm) * 100);

  return (
    <div className="w-full h-full flex flex-col gap-3">
      <div className="relative w-full flex-1 min-h-[340px] lg:min-h-[395px] bg-[#F8FAFC] rounded-2xl border border-[#E9EDF0] shadow-[0_1px_3px_rgba(38,55,70,0.05)] overflow-hidden select-none">
        {/* Dedicated empty Three.js WebGL mount container */}
        <div ref={mountRef} className="w-full h-full" />

        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#F8FAFC] p-6 text-center">
            <div className="max-w-sm space-y-2">
              <p className="text-sm font-semibold text-[#FF7900]">3D Viewport Unavailable</p>
              <p className="text-xs text-[#64748B]">{webglError}</p>
            </div>
          </div>
        )}

        {/* Top-Left Minimal Spec Header (no backdrop-filter over WebGL) */}
        <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="bg-[#FFFFFF]/95 border border-[#E9EDF0] rounded-xl px-3.5 py-2 shadow-xs">
            <p className="text-xs font-semibold text-[#263746]">
              1960 Cessna 210 Centurion · 3D Attitude Rig
            </p>
            <p className="text-[11px] font-mono text-[#64748B]">
              Pitch {result.attitudeAngleDeg > 0 ? `+${result.attitudeAngleDeg.toFixed(1)}` : result.attitudeAngleDeg.toFixed(1)}°
              {' · '}CG +{result.takeoffCg.toFixed(2)}&quot;
              {' · '}{gearRetracted ? 'Gear Retracted (+2,456 in.-lbs)' : 'Gear Extended'}
            </p>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 bg-[#FFFFFF]/95 border border-[#E9EDF0] rounded-xl p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setShowLoadMarkers((v) => !v)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showLoadMarkers
                  ? 'bg-[#FF7900] text-[#FFFFFF] font-semibold'
                  : 'text-[#64748B] hover:text-[#263746] hover:bg-[#F8FAFC]'
              }`}
            >
              {showLoadMarkers ? 'Load Blocks: On' : 'Load Blocks: Off'}
            </button>
            <button
              type="button"
              onClick={onToggleGear}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gearRetracted
                  ? 'bg-[#FF7900] text-[#FFFFFF] font-semibold'
                  : 'text-[#64748B] hover:text-[#263746] hover:bg-[#F8FAFC]'
              }`}
            >
              {gearRetracted ? 'Gear: Up' : 'Gear: Down'}
            </button>
          </div>
        </div>

        {/* Bottom Camera Controls Bar */}
        <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-[#FFFFFF]/95 border border-[#E9EDF0] rounded-xl p-1 shadow-xs max-w-[95%] overflow-x-auto">
          {(
            [
              ['threeQuarter', '3/4 View'],
              ['side', 'Side Profile'],
              ['top', 'Top Plan'],
              ['front', 'Nose Front'],
            ] as [CameraPreset, string][]
          ).map(([preset, label]) => (
            <button
              key={preset}
              type="button"
              onClick={() => setCameraPresetRef.current?.(preset)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePreset === preset
                  ? 'bg-[#FF7900] text-[#FFFFFF] font-semibold'
                  : 'text-[#64748B] hover:text-[#263746] hover:bg-[#F8FAFC]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Engine & McCauley Propeller Control Panel (IO-470-E · 2,625 RPM Max per TCDS 3A21) */}
      <div className="bg-[#FFFFFF] border border-[#E9EDF0] rounded-2xl p-3.5 sm:p-4 shadow-[0_1px_3px_rgba(38,55,70,0.05)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-semibold text-[#263746]">
              Engine &amp; Propeller Control (Continental IO-470-E · McCauley 82&quot;)
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Verified limit: 260 BHP @ {maxEngineRpm.toLocaleString()} RPM (FAA TCDS No. 3A21)
            </p>
          </div>

          {/* Live RPM Tachometer Readout */}
          <div className="flex items-center gap-3 bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl px-3 py-1.5 font-mono">
            <div className="text-right">
              <span className="text-[10px] text-[#64748B] block font-sans">Simulated RPM</span>
              <span
                className={`text-sm font-bold ${
                  engineState === 'OFF'
                    ? 'text-[#64748B]'
                    : engineState === 'RUNNING'
                      ? 'text-[#FF7900]'
                      : 'text-[#263746]'
                }`}
              >
                {displayRpm.toLocaleString()} RPM
              </span>
            </div>
            <div className="h-6 w-px bg-[#E9EDF0]" />
            <div>
              <span className="text-[10px] text-[#64748B] block font-sans">State</span>
              <span className="text-xs font-semibold text-[#263746]">
                {engineState === 'OFF'
                  ? 'ENGINE OFF'
                  : engineState === 'STARTING'
                    ? 'STARTING...'
                    : engineState === 'RUNNING'
                      ? `RUNNING (${rpmPct.toFixed(0)}%)`
                      : 'STOPPING...'}
              </span>
            </div>
          </div>
        </div>

        {/* 4 Engine Control Buttons + RPM Throttle Slider */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="grid grid-cols-4 gap-1.5 shrink-0">
            {(
              [
                ['OFF', 'ENGINE OFF'],
                ['STARTING', 'ENGINE START'],
                ['RUNNING', 'ENGINE RUNNING'],
                ['STOPPING', 'ENGINE STOP'],
              ] as [EngineState, string][]
            ).map(([cmd, label]) => {
              const isActive = engineState === cmd;
              return (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => handleEngineCommand(cmd)}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#FF7900] text-[#FFFFFF] border-[#FF7900] shadow-2xs'
                      : 'bg-[#F8FAFC] text-[#263746] border-[#E9EDF0] hover:border-[#FFA64D] hover:bg-[#FFF4E8]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 flex items-center gap-2.5 bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl px-3 py-1.5">
            <label htmlFor="prop-rpm-slider" className="text-[11px] font-medium text-[#64748B] whitespace-nowrap">
              Throttle RPM
            </label>
            <input
              id="prop-rpm-slider"
              type="range"
              min={600}
              max={maxEngineRpm}
              step={25}
              value={targetRpm}
              onChange={(e) => handleRpmChange(Number(e.target.value))}
              className="w-full avi-slider"
              aria-label="Simulated Engine RPM"
            />
            <div className="flex items-center gap-1 shrink-0">
              {[
                { label: 'Idle', rpm: idleEngineRpm },
                { label: 'Cruise', rpm: 2300 },
                { label: 'Max', rpm: maxEngineRpm },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => handleRpmChange(p.rpm)}
                  className={`px-2 py-0.5 text-[10px] font-mono rounded-md border cursor-pointer transition-colors ${
                    targetRpm === p.rpm && engineState === 'RUNNING'
                      ? 'bg-[#FFF4E8] border-[#FF7900] text-[#FF7900] font-semibold'
                      : 'bg-[#FFFFFF] border-[#E9EDF0] text-[#64748B] hover:text-[#263746]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

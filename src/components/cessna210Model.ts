import * as THREE from 'three';

// ============================================================================
// ORIGINAL 1960 CESSNA 210 CENTURION — VERIFIED AERONAUTICAL DIMENSIONS
// Source: FAA TCDS No. 3A21 & 1960 Cessna 210 Owner's Manual (S/N 57001–57575)
//   - Wingspan:         36 ft 9 in  (11.20 m) | Half-span = 5.60 m
//   - Overall Length:   28 ft 2 in  ( 8.59 m) | Spinner -33" to Rudder +305"
//   - Overall Height:    9 ft 8 in  ( 2.95 m) | Ground Y=0 to Fin Tip Y=2.95 m
//   - Main Gear Track:   7 ft 2 in  ( 2.18 m) | Half-track = 1.09 m at St +60"
//   - Wheelbase:         6 ft 0 in  ( 1.83 m) | Nose St -12" to Main St +60"
//   - Cabin Width:      44 in       ( 1.12 m) | 2 side windows per side (no 3rd aft window)
//   - Wing Chord:       64 in (1.626 m) constant out to 100 in (2.54 m), tapering to 44 in (1.118 m)
//   - Wing Dihedral:    1.75 deg    | Strut-braced high wing
//   - Propeller:        McCauley 2-blade constant-speed, 82 in (2.08 m) diameter
//
// Coordinate System:
//   -X = Forward (Nose)     | +X = Aft (Tail)
//   +Y = Up                 |  Y = 0 Ground Apron Plane
//   +Z = Port (Pilot Left)  | -Z = Starboard (Right)
//   Pivot X = 0.0 corresponds to Station +60.0" (Main Landing Gear contact line)
// ============================================================================

export const INCH_TO_METER = 0.0254;
export const PIVOT_STATION_IN = 60.0;

export function stationToX(stationInches: number): number {
  return (stationInches - PIVOT_STATION_IN) * INCH_TO_METER;
}

export interface Cessna210RigHandles {
  root: THREE.Group; // Rotates rigidly around main gear ground pivot (0, 0, 0)
  airframeGroup: THREE.Group;
  propGroup: THREE.Group;
  noseGearPivot: THREE.Group;
  noseDoorLeft: THREE.Mesh;
  noseDoorRight: THREE.Mesh;
  leftMainGearPivot: THREE.Group;
  rightMainGearPivot: THREE.Group;
  mainDoorLeft: THREE.Mesh;
  mainDoorRight: THREE.Mesh;
  fuselageMat: THREE.MeshPhysicalMaterial;
  setRegistration: (reg: string) => void;
  setGearProgress: (progress: number) => void;
  setPropellerState: (angleRad: number, rpmNormalized: number) => void;
  dispose: () => void;
}

// Physical vertical layout relative to ground plane Y = 0
const MAIN_TIRE_RADIUS = 0.222; // 6.00-6 main tire (~17.5" OD)
const NOSE_TIRE_RADIUS = 0.178; // 5.00-5 nose tire (~14.0" OD)
const FUSELAGE_REF_Y = 1.16; // Fuselage datum centerline height above Y=0 on gear

// Helper: NACA-style 4-digit airfoil coordinates (closed loop from TE -> upper -> LE -> lower -> TE)
function sampleAirfoilLoop(
  ptsPerSide: number,
  thicknessRatio: number,
  camber: number
): { xc: number; yc: number }[] {
  const loop: { xc: number; yc: number }[] = [];
  // Upper surface: TE (1) -> LE (0)
  for (let i = 0; i <= ptsPerSide; i++) {
    const beta = (i / ptsPerSide) * Math.PI;
    const xc = 0.5 * (1 + Math.cos(beta));
    const yt =
      5 *
      thicknessRatio *
      (0.2969 * Math.sqrt(xc) -
        0.126 * xc -
        0.3516 * xc * xc +
        0.2843 * xc * xc * xc -
        0.1036 * xc * xc * xc * xc);
    const yc = camber * 4 * xc * (1 - xc);
    loop.push({ xc, yc: yc + yt });
  }
  // Lower surface: LE (0) -> TE (1)
  for (let i = 1; i <= ptsPerSide; i++) {
    const beta = (i / ptsPerSide) * Math.PI;
    const xc = 0.5 * (1 - Math.cos(beta));
    const yt =
      5 *
      thicknessRatio *
      (0.2969 * Math.sqrt(xc) -
        0.126 * xc -
        0.3516 * xc * xc +
        0.2843 * xc * xc * xc -
        0.1036 * xc * xc * xc * xc);
    const yc = camber * 4 * xc * (1 - xc);
    loop.push({ xc, yc: yc - yt });
  }
  return loop;
}

/**
 * Watertight lofted fuselage for the Original 1960 Cessna 210:
 * - Wide flat-6 Continental IO-470-E cheek cowling
 * - Windshield rake to 44" cabin roof
 * - Straight fastback rear deck (no 210A 3rd window hump)
 * - Smooth oval tailcone back to rudder post
 * All triangle winding verified OUTWARD (+dx x +dtheta).
 */
function buildFuselageGeometry(): THREE.BufferGeometry {
  // [stationIn, centerY, halfWidthZ, halfHeightTop, halfHeightBot, superellipseP]
  const sections: [number, number, number, number, number, number][] = [
    [-25.0, 0.04, 0.172, 0.172, 0.172, 2.0], // Spinner backing plate
    [-23.0, 0.02, 0.30, 0.23, 0.23, 2.3], // Nose bowl forward curve
    [-17.0, 0.00, 0.43, 0.30, 0.31, 2.7], // Cheek cowling front
    [-8.0, -0.01, 0.49, 0.34, 0.36, 2.9], // Mid engine cowling
    [0.0, 0.00, 0.52, 0.36, 0.39, 3.0], // Firewall Datum 0.0"
    [6.0, 0.02, 0.53, 0.38, 0.42, 3.0], // Windshield base / instrument cowl
    [22.0, 0.12, 0.555, 0.51, 0.50, 3.2], // Windshield mid-slope
    [34.0, 0.17, 0.56, 0.57, 0.55, 3.4], // Cabin front / wing leading edge frame
    [52.0, 0.17, 0.56, 0.58, 0.56, 3.4], // Main cabin center (44" wide)
    [74.0, 0.15, 0.535, 0.54, 0.53, 3.2], // Rear seats
    [94.0, 0.11, 0.475, 0.45, 0.48, 2.9], // Fastback transition / baggage aft
    [122.0, 0.06, 0.39, 0.34, 0.41, 2.5], // Forward tailcone
    [162.0, 0.03, 0.295, 0.26, 0.32, 2.2], // Mid tailcone
    [210.0, 0.03, 0.195, 0.19, 0.22, 2.1], // Rear tailcone (dorsal fin base)
    [258.0, 0.05, 0.105, 0.13, 0.13, 2.0], // Empennage mount
    [292.0, 0.07, 0.042, 0.08, 0.07, 2.0], // Rudder post
    [300.0, 0.08, 0.006, 0.012, 0.012, 2.0], // Tailcone tip closure
  ];

  const radialSegs = 48;
  const numRings = sections.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const uv2s: number[] = [];
  const indices: number[] = [];

  const minSt = sections[0][0];
  const maxSt = sections[numRings - 1][0];

  for (let i = 0; i < numRings; i++) {
    const [st, cy, rz, ryTop, ryBot, p] = sections[i];
    const x = stationToX(st);
    const u = (st - minSt) / (maxSt - minSt);

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const exp = 2 / p;
      const z = Math.sign(cosT) * Math.pow(Math.abs(cosT), exp) * rz;
      const ry = sinT >= 0 ? ryTop : ryBot;
      const y = cy + Math.sign(sinT) * Math.pow(Math.abs(sinT), exp) * ry;

      positions.push(x, y, z);
      uvs.push(u, v);
      uv2s.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < numRings - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      // Verified outward winding: (b - a) x (d - a) = +dx x +dtheta = outward
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Cap front nose backing plate (ring 0) facing -X
  const frontCenterIdx = positions.length / 3;
  positions.push(stationToX(sections[0][0]), sections[0][1], 0);
  uvs.push(0, 0.5);
  uv2s.push(0, 0.5);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(frontCenterIdx, j + 1, j);
  }

  // Cap tailcone tip (last ring) facing +X
  const lastRingStart = (numRings - 1) * stride;
  const rearCenterIdx = positions.length / 3;
  positions.push(
    stationToX(sections[numRings - 1][0]),
    sections[numRings - 1][1],
    0
  );
  uvs.push(1, 0.5);
  uv2s.push(1, 0.5);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(rearCenterIdx, lastRingStart + j, lastRingStart + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('uv2', new THREE.Float32BufferAttribute(uv2s, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates crisp 2048x1024 1960 Cessna 210 fuselage livery + panel lines + registration texture,
 * plus matching procedural Ambient Occlusion map (uv2) for wing root / belly / tailcone joints.
 */
function createFuselageTextures(
  registration: string,
  maxAniso: number
): { map: THREE.CanvasTexture; aoMap: THREE.CanvasTexture } {
  const W = 2048;
  const H = 1024;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Pearl White base coat
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Subtle aluminum skin panel lines (station bulkheads & stringers)
  ctx.strokeStyle = 'rgba(38, 55, 70, 0.11)';
  ctx.lineWidth = 1.5;
  for (let x = 90; x < W; x += 118) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  // Map fuselage station (-25" to +300") to canvas X (0..2048)
  const stU = (st: number) => ((st + 25) / 325) * W;
  // Note: v = 0 (Port +Z midline) -> py = H; v = 0.25 (Top) -> py = 0.75*H;
  //       v = 0.5 (Starboard -Z midline) -> py = 0.5*H; v = 0.75 (Belly) -> py = 0.25*H; v = 1 (Port +Z) -> py = 0

  // Lower belly dark slate trim (theta around 3pi/2 => v in [0.57, 0.93], py in [72..440])
  ctx.fillStyle = '#263746';
  ctx.fillRect(0, Math.round(H * 0.085), W, Math.round(H * 0.33));

  // Signature 1960 Cessna Orange Speed Cheatline along BOTH sides (Port & Starboard)
  // Port side wraps across py=0 / py=H: upper strip near py=H-60..H, lower strip near py=0..88
  // Starboard side sits around py=512: upper strip py=512..572, lower strip py=424..512
  const drawSideLivery = (isPort: boolean) => {
    const midY = isPort ? 0 : H * 0.5;
    // Orange primary speed stripe sweeping slightly upward toward tail
    ctx.fillStyle = '#FF7900';
    ctx.beginPath();
    if (isPort) {
      // Lower half of Port stripe (below midline, wrapping at py = 0..86)
      ctx.moveTo(stU(-18), 18);
      ctx.lineTo(stU(105), 24);
      ctx.lineTo(stU(290), 10);
      ctx.lineTo(stU(290), 54);
      ctx.lineTo(stU(105), 76);
      ctx.lineTo(stU(-18), 64);
    } else {
      ctx.moveTo(stU(-18), midY - 18);
      ctx.lineTo(stU(105), midY - 24);
      ctx.lineTo(stU(290), midY - 10);
      ctx.lineTo(stU(290), midY - 54);
      ctx.lineTo(stU(105), midY - 76);
      ctx.lineTo(stU(-18), midY - 64);
    }
    ctx.closePath();
    ctx.fill();

    // Accent slate pinstripe bordering the orange speed stripe
    ctx.fillStyle = '#263746';
    ctx.beginPath();
    if (isPort) {
      ctx.moveTo(stU(-18), 72);
      ctx.lineTo(stU(105), 84);
      ctx.lineTo(stU(290), 60);
      ctx.lineTo(stU(290), 68);
      ctx.lineTo(stU(105), 94);
      ctx.lineTo(stU(-18), 80);
    } else {
      ctx.moveTo(stU(-18), midY - 72);
      ctx.lineTo(stU(105), midY - 84);
      ctx.lineTo(stU(290), midY - 60);
      ctx.lineTo(stU(290), midY - 68);
      ctx.lineTo(stU(105), midY - 94);
      ctx.lineTo(stU(-18), midY - 80);
    }
    ctx.closePath();
    ctx.fill();

    // Upper orange accent trim line (above belly border / below cabin windows)
    ctx.fillStyle = '#FF7900';
    if (isPort) {
      ctx.fillRect(stU(-16), H - 24, stU(285) - stU(-16), 24);
    } else {
      ctx.fillRect(stU(-16), midY, stU(285) - stU(-16), 24);
    }
  };

  drawSideLivery(true);
  drawSideLivery(false);

  // Firewall datum stencil ring at St 0.0"
  ctx.strokeStyle = 'rgba(255, 121, 0, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(stU(0), 0);
  ctx.lineTo(stU(0), H);
  ctx.stroke();

  // Registration N-Number on aft tailcone sides (properly oriented on BOTH sides!)
  const cleanReg = (registration || 'N7342E').toUpperCase().slice(0, 8);
  ctx.fillStyle = '#263746';
  ctx.font = 'bold 50px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Port side (+Z): nose is LEFT (-X / -u), tail is RIGHT (+X / +u), UP is +v (decreasing py toward 768)
  ctx.save();
  ctx.translate(stU(165), H - 72);
  ctx.fillText(cleanReg, 0, 0);
  ctx.restore();

  // Starboard side (-Z): looking from outside -Z, nose is RIGHT (-u), tail is LEFT (+u), UP is +v (decreasing py toward 512..768)
  // Wait: at Starboard side v increases from 0.5 (midline, py=512) down to 0.25 (top, py=768).
  // Moving from v=0.5 toward v=0.25 moves +py on canvas! So upright on Starboard requires scale(-1, -1)? Wait:
  // On Starboard: +u is LEFT on screen, -u is RIGHT on screen; +py is UP on the fuselage (toward top spine v=0.25)!
  //Wait: canvas +Y is DOWN, and v=0.25 is py=768 (> 512), so +py is UP on the Starboard fuselage!
  // Thus to make text upright & left-to-right when viewing Starboard, we flip X (-1) AND flip Y (-1)... wait: in standard canvas text, font top is -Y, bottom is +Y. So flipping Y (-1) puts font top toward +py (top spine)! And flipping X (-1) makes text read from +u (left on screen) to -u (right on screen)!
  ctx.save();
  ctx.translate(stU(165), H * 0.5 + 72);
  ctx.scale(-1, -1);
  ctx.fillText(cleanReg, 0, 0);
  ctx.restore();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  // Ambient Occlusion Map (uv2): darkens under-wing saddle, strut cuffs, cowl seam, and belly bay
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = 512;
  aoCanvas.height = 256;
  const ao = aoCanvas.getContext('2d')!;
  ao.fillStyle = '#FFFFFF';
  ao.fillRect(0, 0, 512, 256);

  const aoX = (st: number) => ((st + 25) / 325) * 512;
  // Subtle AO under wing-fuselage roof junction (top spine v=0.25 => py = 0.75*256 = 192)
  const wingRootGrad = ao.createRadialGradient(aoX(52), 192, 8, aoX(52), 192, 68);
  wingRootGrad.addColorStop(0, 'rgba(180, 190, 200, 1)');
  wingRootGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ao.fillStyle = wingRootGrad;
  ao.fillRect(aoX(10), 120, aoX(100) - aoX(10), 130);

  // Subtle AO on lower belly (v=0.75 => py = 64)
  const bellyGrad = ao.createLinearGradient(0, 20, 0, 110);
  bellyGrad.addColorStop(0, 'rgba(255,255,255,0)');
  bellyGrad.addColorStop(0.45, 'rgba(205,213,222,0.85)');
  bellyGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ao.fillStyle = bellyGrad;
  ao.fillRect(0, 20, 512, 90);

  const aoMap = new THREE.CanvasTexture(aoCanvas);
  aoMap.anisotropy = maxAniso;

  return { map, aoMap };
}

/**
 * Generates a realistic 1960 Cessna 210 aluminum wing skin texture (panel seams, flaps, ailerons, fuel filler caps, orange tip accent).
 */
function createWingSkinTexture(maxAniso: number): THREE.CanvasTexture {
  const W = 1024;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Clean silver-pearl painted aluminum wing
  ctx.fillStyle = '#EEF2F6';
  ctx.fillRect(0, 0, W, H);

  // Spanwise rib lines (u = span 0..1) and chordwise panel lines (v = chord wrap 0..1)
  ctx.strokeStyle = 'rgba(38, 55, 70, 0.14)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 16; i++) {
    const x = (i / 16) * W;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  // Chordwise spar lines on upper (v in [0..0.5]) and lower (v in [0.5..1]) surfaces
  // Note: airfoil loop runs TE(0) -> LE(0.5) -> TE(1.0)
  // Upper surface: v = 0 is TE, v = 0.5 is LE. Flap/aileron hinge is around 72% chord => v ≈ 0.14 (upper) & v ≈ 0.86 (lower)
  const sparLines = [0.14, 0.34, 0.66, 0.86];
  ctx.strokeStyle = 'rgba(38, 55, 70, 0.24)';
  ctx.lineWidth = 2;
  sparLines.forEach((sv) => {
    const y = (1 - sv) * H;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  });

  // Slotted Flap / Aileron divider line at ~52% span
  ctx.strokeStyle = 'rgba(38, 55, 70, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(W * 0.52, (1 - 0.14) * H);
  ctx.lineTo(W * 0.52, H);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W * 0.52, 0);
  ctx.lineTo(W * 0.52, (1 - 0.86) * H);
  ctx.stroke();

  // Fuel tank filler cap & placard on upper wing surface (~28% span, ~35% chord => v ≈ 0.32)
  const capX = W * 0.25;
  const capY = (1 - 0.33) * H;
  ctx.fillStyle = '#FF7900';
  ctx.beginPath();
  ctx.arc(capX, capY, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#263746';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle 1960 #FF7900 wingtip stripe near outer tip (span > 0.91)
  ctx.fillStyle = '#FF7900';
  ctx.fillRect(W * 0.92, 0, W * 0.08, H);
  ctx.fillStyle = '#263746';
  ctx.fillRect(W * 0.91, 0, W * 0.01, H);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Builds a watertight lofted 1960 Cessna 210 wing half-panel:
 * - Constant 64" (1.626 m) chord from root z=0 out to Wing Station 100" (2.54 m)
 * - Tapered outer panel from 64" down to 44" (1.118 m) at z=5.42 m
 * - Rounded aerodynamic Hoerner wingtip fairing out to z=5.60 m (half of 36'9" wingspan)
 * - 1.75 deg positive dihedral + 1.5 deg washout at tip
 * - Leading edge stays straight; trailing edge tapers forward on outer panel (authentic Cessna planform!)
 */
function buildHalfWingGeometry(side: 1 | -1): THREE.BufferGeometry {
  const rootChord = 1.626; // 64 in
  const tipChord = 1.118; // 44 in
  const taperStartZ = 2.54; // 100 in
  const tipStartZ = 5.42;
  const halfSpan = 5.60; // 11.20 m / 2 = 36'9" / 2
  const dihedralTan = Math.tan(THREE.MathUtils.degToRad(1.75));

  // Span stations [zAbs, chordScale, thicknessScale, twistDeg, leSweepX]
  const stations: [number, number, number, number, number][] = [
    [0.0, rootChord, 1.0, 1.5, 0.0],
    [0.54, rootChord, 1.0, 1.5, 0.0],
    [1.54, rootChord, 1.0, 1.5, 0.0],
    [taperStartZ, rootChord, 1.0, 1.2, 0.0],
    [3.50, THREE.MathUtils.lerp(rootChord, tipChord, 0.33), 0.96, 0.6, 0.03],
    [4.46, THREE.MathUtils.lerp(rootChord, tipChord, 0.67), 0.92, 0.1, 0.06],
    [tipStartZ, tipChord, 0.88, -0.3, 0.09],
    [5.52, tipChord * 0.72, 0.62, -0.3, 0.15],
    [5.57, tipChord * 0.38, 0.35, -0.3, 0.22],
    [halfSpan, tipChord * 0.12, 0.12, -0.3, 0.29],
  ];

  const ptsPerSide = 22;
  const loop = sampleAirfoilLoop(ptsPerSide, 0.13, 0.022);
  const ringLen = loop.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const [zAbs, chord, thickScale, twistDeg, leX] = stations[i];
    const twistRad = THREE.MathUtils.degToRad(twistDeg);
    const cosTw = Math.cos(twistRad);
    const sinTw = Math.sin(twistRad);
    const z = zAbs * side;
    const dihedY = zAbs * dihedralTan;
    const u = zAbs / halfSpan;

    for (let j = 0; j < ringLen; j++) {
      const { xc, yc } = loop[j];
      const lx = xc * chord;
      const ly = yc * chord * thickScale;
      // Rotate around LE by incidence/twist (+nose up means -X rotated up)
      const rx = lx * cosTw + ly * sinTw;
      const ry = -lx * sinTw + ly * cosTw;

      positions.push(leX + rx, dihedY + ry, z);
      uvs.push(u, j / (ringLen - 1));
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < ringLen - 1; j++) {
      const a = i * ringLen + j;
      const b = (i + 1) * ringLen + j;
      const c = (i + 1) * ringLen + (j + 1);
      const d = i * ringLen + (j + 1);
      if (side === 1) {
        indices.push(a, d, b);
        indices.push(b, d, c);
      } else {
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  }

  // Cap wingtip closed
  const lastStart = (stations.length - 1) * ringLen;
  const tipCenterIdx = positions.length / 3;
  const [, tipC, , , tipLe] = stations[stations.length - 1];
  positions.push(tipLe + tipC * 0.4, halfSpan * dihedralTan, halfSpan * side);
  uvs.push(1, 0.5);
  for (let j = 0; j < ringLen - 1; j++) {
    if (side === 1) {
      indices.push(tipCenterIdx, lastStart + j, lastStart + j + 1);
    } else {
      indices.push(tipCenterIdx, lastStart + j + 1, lastStart + j);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds watertight lofted horizontal stabilizer half-panel (symmetric NACA 0009, 0 deg dihedral, 3.30 m span)
 */
function buildHalfHStabGeometry(side: 1 | -1): THREE.BufferGeometry {
  const halfSpan = 1.66; // 10'10" tailplane span
  const rootChord = 0.94;
  const tipChord = 0.54;

  // [zAbs, chord, thickScale, leOffsetX]
  const stations: [number, number, number, number][] = [
    [0.0, rootChord, 1.0, 0.0],
    [0.55, THREE.MathUtils.lerp(rootChord, tipChord, 0.36), 0.95, 0.09],
    [1.10, THREE.MathUtils.lerp(rootChord, tipChord, 0.72), 0.90, 0.18],
    [1.54, tipChord, 0.85, 0.25],
    [1.62, tipChord * 0.65, 0.55, 0.30],
    [halfSpan, tipChord * 0.22, 0.20, 0.35],
  ];

  const loop = sampleAirfoilLoop(16, 0.10, 0.0);
  const ringLen = loop.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const [zAbs, chord, thickScale, leX] = stations[i];
    const z = zAbs * side;
    const u = zAbs / halfSpan;
    for (let j = 0; j < ringLen; j++) {
      const { xc, yc } = loop[j];
      positions.push(leX + xc * chord, yc * chord * thickScale, z);
      uvs.push(u, j / (ringLen - 1));
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < ringLen - 1; j++) {
      const a = i * ringLen + j;
      const b = (i + 1) * ringLen + j;
      const c = (i + 1) * ringLen + (j + 1);
      const d = i * ringLen + (j + 1);
      if (side === 1) {
        indices.push(a, d, b);
        indices.push(b, d, c);
      } else {
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  }

  const lastStart = (stations.length - 1) * ringLen;
  const tipCenterIdx = positions.length / 3;
  const [, tipC, , tipLe] = stations[stations.length - 1];
  positions.push(tipLe + tipC * 0.45, 0, halfSpan * side);
  uvs.push(1, 0.5);
  for (let j = 0; j < ringLen - 1; j++) {
    if (side === 1) {
      indices.push(tipCenterIdx, lastStart + j, lastStart + j + 1);
    } else {
      indices.push(tipCenterIdx, lastStart + j + 1, lastStart + j);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the iconic 1960 Cessna 210 swept vertical stabilizer + dorsal fin fillet + rounded fin tip.
 * Rises cleanly from fuselage spine to Y = 2.95 m (9 ft 8 in) above ground.
 */
function buildVerticalStabilizerGeometry(): THREE.BufferGeometry {
  // [yLocal, leX, chord, thickScale]
  // Mounted at tailcone top (y=0.05 in local fin coords => Y = 1.21 m world, tip at y=1.74 => Y = 2.95 m!)
  const stations: [number, number, number, number][] = [
    [-0.08, -1.25, 2.52, 0.45], // Long streamlined dorsal fin root embedded into fuselage spine
    [0.06, -0.78, 2.08, 0.65], // Dorsal fillet sweep curve
    [0.24, -0.22, 1.54, 0.90], // Main fin base
    [0.62, 0.10, 1.32, 0.95], // Lower swept fin
    [1.10, 0.49, 1.05, 0.90], // Mid swept fin (~35 deg sweep)
    [1.52, 0.83, 0.80, 0.85], // Upper rudder horn region
    [1.66, 0.95, 0.64, 0.65], // Rounded fin tip base
    [1.72, 1.03, 0.40, 0.35], // Fin cap curvature
    [1.74, 1.12, 0.16, 0.14], // Top apex
  ];

  const loop = sampleAirfoilLoop(18, 0.105, 0.0);
  const ringLen = loop.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const maxY = stations[stations.length - 1][0];
  for (let i = 0; i < stations.length; i++) {
    const [y, leX, chord, thickScale] = stations[i];
    const u = Math.max(0, y / maxY);
    for (let j = 0; j < ringLen; j++) {
      const { xc, yc } = loop[j];
      // Airfoil thickness sits along Z
      positions.push(leX + xc * chord, y, yc * chord * thickScale);
      uvs.push(u, j / (ringLen - 1));
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < ringLen - 1; j++) {
      const a = i * ringLen + j;
      const b = (i + 1) * ringLen + j;
      const c = (i + 1) * ringLen + (j + 1);
      const d = i * ringLen + (j + 1);
      // Outward normal for +Y span & Z thickness: (b-a) x (d-a)
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Cap top fin tip
  const lastStart = (stations.length - 1) * ringLen;
  const tipCenterIdx = positions.length / 3;
  const [topY, topLe, topC] = stations[stations.length - 1];
  positions.push(topLe + topC * 0.5, topY + 0.005, 0);
  uvs.push(1, 0.5);
  for (let j = 0; j < ringLen - 1; j++) {
    indices.push(tipCenterIdx, lastStart + j, lastStart + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an aerodynamically twisted, tapered McCauley constant-speed propeller blade (radius 1.04 m => 82" diameter)
 */
function buildPropBladeGeometry(): THREE.BufferGeometry {
  // [rMeters, chord, thickness, twistDeg]
  const stations: [number, number, number, number][] = [
    [0.09, 0.046, 0.042, 36], // Round hub shank
    [0.20, 0.088, 0.032, 31],
    [0.38, 0.138, 0.022, 25],
    [0.58, 0.148, 0.017, 20], // Max paddle chord
    [0.78, 0.132, 0.013, 17],
    [0.94, 0.102, 0.009, 15],
    [1.02, 0.064, 0.006, 14],
    [1.04, 0.026, 0.004, 14], // Rounded tip
  ];

  const loop = sampleAirfoilLoop(14, 0.14, 0.015);
  const ringLen = loop.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const [r, chord, thick, twistDeg] = stations[i];
    const tw = THREE.MathUtils.degToRad(twistDeg);
    const cosT = Math.cos(tw);
    const sinT = Math.sin(tw);
    const u = r / 1.04;

    for (let j = 0; j < ringLen; j++) {
      const { xc, yc } = loop[j];
      const cz = (xc - 0.38) * chord; // blade chord along Z when un-twisted
      const cx = (yc * thick) / 0.14; // blade thickness along X
      const rx = cx * cosT - cz * sinT;
      const rz = cx * sinT + cz * cosT;
      positions.push(rx, r, rz);
      uvs.push(u, j / (ringLen - 1));
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < ringLen - 1; j++) {
      const a = i * ringLen + j;
      const b = (i + 1) * ringLen + j;
      const c = (i + 1) * ringLen + (j + 1);
      const d = i * ringLen + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const lastStart = (stations.length - 1) * ringLen;
  const tipIdx = positions.length / 3;
  positions.push(0, 1.042, 0);
  uvs.push(1, 0.5);
  for (let j = 0; j < ringLen - 1; j++) {
    indices.push(tipIdx, lastStart + j + 1, lastStart + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a canvas texture for the propeller blades (anodized dark slate + high-vis orange/white safety tips)
 */
function createPropBladeTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#263746';
  ctx.fillRect(0, 0, 512, 128);
  // Subtle brushed aluminum sheen
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 110, 128);
  // White + Orange McCauley tip stripes (r > 88%)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(438, 0, 18, 128);
  ctx.fillStyle = '#FF7900';
  ctx.fillRect(456, 0, 56, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates a subtle radial motion-blur prop disc texture with McCauley tip warning arc
 */
function createPropBlurTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.49);
  grad.addColorStop(0.0, 'rgba(38, 55, 70, 0.0)');
  grad.addColorStop(0.16, 'rgba(38, 55, 70, 0.20)');
  grad.addColorStop(0.78, 'rgba(51, 65, 85, 0.16)');
  grad.addColorStop(0.86, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(0.90, 'rgba(255, 121, 0, 0.65)');
  grad.addColorStop(0.97, 'rgba(255, 121, 0, 0.35)');
  grad.addColorStop(1.0, 'rgba(255, 121, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  // Subtle swept streak wedges so disc visually rotates as well
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(i * Math.PI);
    ctx.fillStyle = 'rgba(38, 55, 70, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, size * 0.46, -0.22, 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Builds a realistic contoured aircraft wheel assembly (lathe tire sidewall + alloy rim + brake rotor)
 */
function buildAircraftWheel(
  tireRadius: number,
  tireWidth: number,
  tireMat: THREE.Material,
  alloyMat: THREE.Material,
  darkMat: THREE.Material,
  castShadow: boolean
): THREE.Group {
  const wheelGroup = new THREE.Group();

  const rimRadius = tireRadius * 0.48;
  const halfW = tireWidth * 0.5;
  // Lathe profile around Y, then rotateX(Math.PI/2) so wheel axle lies along Z
  const profile = [
    new THREE.Vector2(rimRadius, -halfW * 0.68),
    new THREE.Vector2(tireRadius * 0.78, -halfW),
    new THREE.Vector2(tireRadius * 0.96, -halfW * 0.72),
    new THREE.Vector2(tireRadius, -halfW * 0.25),
    new THREE.Vector2(tireRadius, halfW * 0.25),
    new THREE.Vector2(tireRadius * 0.96, halfW * 0.72),
    new THREE.Vector2(tireRadius * 0.78, halfW),
    new THREE.Vector2(rimRadius, halfW * 0.68),
  ];

  const tireGeo = new THREE.LatheGeometry(profile, 28);
  tireGeo.rotateX(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = castShadow;
  tireMesh.receiveShadow = castShadow;
  wheelGroup.add(tireMesh);

  const hubGeo = new THREE.CylinderGeometry(rimRadius * 1.03, rimRadius * 1.03, tireWidth * 0.72, 20);
  hubGeo.rotateX(Math.PI / 2);
  const hubMesh = new THREE.Mesh(hubGeo, alloyMat);
  hubMesh.castShadow = castShadow;
  wheelGroup.add(hubMesh);

  const capGeo = new THREE.CylinderGeometry(rimRadius * 0.42, rimRadius * 0.42, tireWidth * 0.80, 14);
  capGeo.rotateX(Math.PI / 2);
  const capMesh = new THREE.Mesh(capGeo, darkMat);
  wheelGroup.add(capMesh);

  return wheelGroup;
}

/**
 * Builds the complete, accurately proportioned 1960 Cessna 210 Centurion 3D rig.
 */
export function buildCessna210Model(
  initialRegistration: string,
  maxAniso: number,
  isSoftwareGl: boolean
): Cessna210RigHandles {
  const castShadow = !isSoftwareGl;
  const disposableTextures: THREE.Texture[] = [];

  // Root pivots cleanly at Main Gear Ground Contact line (X=0 at St +60", Y=0 apron level)
  const root = new THREE.Group();
  const airframeGroup = new THREE.Group();
  airframeGroup.position.set(0, FUSELAGE_REF_Y, 0);
  root.add(airframeGroup);

  // Materials calibrated for bright white/light-gray studio engineering visualization
  const { map: initialLivery, aoMap: fuselageAo } = createFuselageTextures(
    initialRegistration,
    maxAniso
  );
  let currentLivery = initialLivery;
  disposableTextures.push(fuselageAo);

  const wingTex = createWingSkinTexture(maxAniso);
  const propTex = createPropBladeTexture(maxAniso);
  const propBlurTex = createPropBlurTexture(maxAniso);
  disposableTextures.push(wingTex, propTex, propBlurTex);

  const fuselageMat = new THREE.MeshPhysicalMaterial({
    map: currentLivery,
    aoMap: fuselageAo,
    aoMapIntensity: 0.55,
    roughness: 0.30,
    metalness: 0.12,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });

  const wingMat = new THREE.MeshPhysicalMaterial({
    map: wingTex,
    roughness: 0.34,
    metalness: 0.18,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
  });

  const pearlWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.32,
    metalness: 0.14,
    clearcoat: 0.55,
    clearcoatRoughness: 0.20,
  });

  const orangeTrimMat = new THREE.MeshStandardMaterial({
    color: 0xff7900,
    roughness: 0.36,
    metalness: 0.12,
  });

  const slateMetalMat = new THREE.MeshStandardMaterial({
    color: 0x263746,
    roughness: 0.42,
    metalness: 0.68,
  });

  const darkCavityMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.85,
    metalness: 0.10,
  });

  const polishedAlloyMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe3ec,
    roughness: 0.14,
    metalness: 0.92,
    clearcoat: 0.45,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.86,
    metalness: 0.06,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.06,
    metalness: 0.08,
    transparent: true,
    opacity: isSoftwareGl ? 0.62 : 0.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.52,
    reflectivity: 0.9,
  });

  const propBladeMat = new THREE.MeshPhysicalMaterial({
    map: propTex,
    roughness: 0.28,
    metalness: 0.65,
    clearcoat: 0.35,
  });

  // =========================================================================
  // 1. LOFTED FUSELAGE & ENGINE COWLING DETAILS
  // =========================================================================
  const fuselageGeo = buildFuselageGeometry();
  const fuselageMesh = new THREE.Mesh(fuselageGeo, fuselageMat);
  fuselageMesh.castShadow = castShadow;
  fuselageMesh.receiveShadow = castShadow;
  airframeGroup.add(fuselageMesh);

  // Twin oval Continental IO-470-E cooling scoops flanking spinner on nose bowl
  [-1, 1].forEach((side) => {
    const bezelGeo = new THREE.TorusGeometry(0.085, 0.016, 10, 22);
    bezelGeo.rotateY(Math.PI / 2);
    bezelGeo.scale(1.0, 0.68, 1.45);
    const bezel = new THREE.Mesh(bezelGeo, pearlWhiteMat);
    bezel.position.set(stationToX(-22.2), 0.04, side * 0.195);
    bezel.rotation.y = side * -0.18;
    airframeGroup.add(bezel);

    const ventGeo = new THREE.CircleGeometry(0.075, 18);
    ventGeo.rotateY(-Math.PI / 2);
    ventGeo.scale(1.0, 0.66, 1.38);
    const vent = new THREE.Mesh(ventGeo, darkCavityMat);
    vent.position.set(stationToX(-22.3), 0.04, side * 0.195);
    vent.rotation.y = side * -0.18;
    airframeGroup.add(vent);
  });

  // Under-nose induction air intake scoop
  const chinScoopGeo = new THREE.BoxGeometry(0.14, 0.075, 0.22);
  const chinScoop = new THREE.Mesh(chinScoopGeo, slateMetalMat);
  chinScoop.position.set(stationToX(-20.0), -0.22, 0);
  airframeGroup.add(chinScoop);

  // Dual exhaust pipes protruding subtly below firewall
  [-1, 1].forEach((side) => {
    const exGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.18, 10);
    exGeo.rotateZ(Math.PI * 0.42);
    const ex = new THREE.Mesh(exGeo, slateMetalMat);
    ex.position.set(stationToX(0.5), -0.39, side * 0.18);
    airframeGroup.add(ex);
  });

  // =========================================================================
  // 2. FLUSH CABIN GLAZING (ORIGINAL 1960 2-WINDOW-PER-SIDE LAYOUT)
  // =========================================================================
  // Conformed raked windshield wrapped cleanly between St +5" and St +32"
  const buildConformedWindshield = () => {
    const uSegs = 16;
    const vSegs = 20;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= uSegs; i++) {
      const t = i / uSegs;
      const st = THREE.MathUtils.lerp(5.5, 31.5, t);
      const x = stationToX(st);
      // Match fuselage cross section slightly proud (+0.008 m) so glass sits flush without z-fighting
      const cy = THREE.MathUtils.lerp(0.02, 0.17, t);
      const rz = THREE.MathUtils.lerp(0.528, 0.558, t) + 0.007;
      const ryTop = THREE.MathUtils.lerp(0.38, 0.565, Math.pow(t, 0.85)) + 0.009;
      const p = THREE.MathUtils.lerp(3.0, 3.35, t);
      const exp = 2 / p;

      for (let j = 0; j <= vSegs; j++) {
        // Angle across front upper cabin arc: 18 deg to 162 deg (symmetric across +Y)
        const theta = THREE.MathUtils.lerp(Math.PI * 0.10, Math.PI * 0.90, j / vSegs);
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const z = Math.sign(cosT) * Math.pow(Math.abs(cosT), exp) * rz;
        const y = cy + Math.pow(sinT, exp) * ryTop;
        positions.push(x, y, z);
      }
    }

    const stride = vSegs + 1;
    for (let i = 0; i < uSegs; i++) {
      for (let j = 0; j < vSegs; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const windshieldMesh = new THREE.Mesh(buildConformedWindshield(), glassMat);
  windshieldMesh.renderOrder = 3;
  airframeGroup.add(windshieldMesh);

  // Split 1960 Cessna 210 windshield center divider strip + glare shield dash inside
  const dividerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(stationToX(5.5), 0.405, 0),
    new THREE.Vector3(stationToX(18.5), 0.59, 0),
    new THREE.Vector3(stationToX(31.5), 0.745, 0),
  ]);
  const dividerGeo = new THREE.TubeGeometry(dividerCurve, 12, 0.014, 8, false);
  const dividerMesh = new THREE.Mesh(dividerGeo, slateMetalMat);
  airframeGroup.add(dividerMesh);

  // Conformed side windows (EXACTLY 2 per side for 1960 Cessna 210 — NO 3rd rear window!)
  const buildSideWindowPatch = (
    stStart: number,
    stEnd: number,
    side: 1 | -1,
    topFactor: number,
    botFactor: number
  ) => {
    const uSegs = 10;
    const vSegs = 6;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= uSegs; i++) {
      const t = i / uSegs;
      const st = THREE.MathUtils.lerp(stStart, stEnd, t);
      const x = stationToX(st);

      // Interpolate fuselage section profile along cabin
      const cabT = THREE.MathUtils.clamp((st - 34) / (94 - 34), 0, 1);
      const cy = THREE.MathUtils.lerp(0.17, 0.11, cabT);
      const rz = THREE.MathUtils.lerp(0.562, 0.478, cabT) + 0.008;
      const ryTop = THREE.MathUtils.lerp(0.575, 0.455, cabT) + 0.005;
      const p = THREE.MathUtils.lerp(3.4, 2.9, cabT);
      const exp = 2 / p;

      for (let j = 0; j <= vSegs; j++) {
        const vt = j / vSegs;
        const frac = THREE.MathUtils.lerp(botFactor, topFactor, vt);
        const thetaBase = frac * (Math.PI * 0.5);
        const theta = side === 1 ? thetaBase : Math.PI - thetaBase;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const z = Math.sign(cosT) * Math.pow(Math.abs(cosT), exp) * rz;
        const y = cy + Math.pow(Math.abs(sinT), exp) * ryTop;
        positions.push(x, y, z);
      }
    }

    const stride = vSegs + 1;
    for (let i = 0; i < uSegs; i++) {
      for (let j = 0; j < vSegs; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        if (side === 1) {
          indices.push(a, b, d);
          indices.push(b, c, d);
        } else {
          indices.push(a, d, b);
          indices.push(b, d, c);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  [-1, 1].forEach((s) => {
    const side = s as 1 | -1;
    // Window 1: Front Cabin Door Window (St +31" to +53")
    const frontWin = new THREE.Mesh(
      buildSideWindowPatch(31.5, 52.5, side, 0.44, 0.10),
      glassMat
    );
    frontWin.renderOrder = 3;
    airframeGroup.add(frontWin);

    // Window 2: Rear Passenger Window (St +57" to +81") — classic 1960 2-window layout
    const rearWin = new THREE.Mesh(
      buildSideWindowPatch(57.0, 80.5, side, 0.43, 0.12),
      glassMat
    );
    rearWin.renderOrder = 3;
    airframeGroup.add(rearWin);

    // Window framing post (B-pillar)
    const bPillarGeo = new THREE.BoxGeometry(0.06, 0.22, 0.02);
    const bPillar = new THREE.Mesh(bPillarGeo, slateMetalMat);
    bPillar.position.set(stationToX(54.8), 0.46, side * 0.556);
    airframeGroup.add(bPillar);
  });

  // =========================================================================
  // 3. HIGH-WING ASSEMBLY & SIGNATURE 1960 STREAMLINED LIFT STRUTS
  // =========================================================================
  const wingGroup = new THREE.Group();
  // Leading edge around St +28", root chord 64" -> TE around St +92", seated cleanly atop cabin roof
  wingGroup.position.set(stationToX(29), 0.65, 0);
  airframeGroup.add(wingGroup);

  const portWingMesh = new THREE.Mesh(buildHalfWingGeometry(1), wingMat);
  const stbdWingMesh = new THREE.Mesh(buildHalfWingGeometry(-1), wingMat);
  portWingMesh.castShadow = castShadow;
  stbdWingMesh.castShadow = castShadow;
  portWingMesh.receiveShadow = castShadow;
  stbdWingMesh.receiveShadow = castShadow;
  wingGroup.add(portWingMesh, stbdWingMesh);

  // Wingtip Navigation Lights (Port +Z = RED, Starboard -Z = GREEN)
  [-1, 1].forEach((side) => {
    const tipDihedralY = 5.56 * Math.tan(THREE.MathUtils.degToRad(1.75));
    const isPort = side === 1;
    const navGeo = new THREE.SphereGeometry(0.038, 12, 12);
    navGeo.scale(1.6, 0.85, 1.0);
    const navMat = new THREE.MeshStandardMaterial({
      color: isPort ? 0xef4444 : 0x22c55e,
      emissive: isPort ? 0xef4444 : 0x22c55e,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    const navMesh = new THREE.Mesh(navGeo, navMat);
    navMesh.position.set(0.32, tipDihedralY + 0.01, side * 5.58);
    wingGroup.add(navMesh);
  });

  // Dual Landing Lights in Port (+Z) Wing Leading Edge
  const landingLightGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.03, 14);
  landingLightGeo.rotateZ(Math.PI / 2);
  const landingLightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.8,
    roughness: 0.15,
  });
  const landingLight = new THREE.Mesh(landingLightGeo, landingLightMat);
  landingLight.position.set(0.02, 0.06, 2.05);
  wingGroup.add(landingLight);

  // 1960 Cessna 210 External Wing Lift Struts + Aerodynamic Root/Upper Cuff Fairings
  [-1, 1].forEach((side) => {
    const startPt = new THREE.Vector3(stationToX(41), -0.35, side * 0.51);
    const endPt = new THREE.Vector3(
      stationToX(44),
      0.66 + 2.48 * Math.tan(THREE.MathUtils.degToRad(1.75)),
      side * 2.48
    );
    const dir = new THREE.Vector3().subVectors(endPt, startPt);
    const len = dir.length();

    const strutGeo = new THREE.CylinderGeometry(0.024, 0.027, len, 12);
    strutGeo.scale(1.75, 1.0, 0.58); // streamlined airfoil strut cross-section
    const strutMesh = new THREE.Mesh(strutGeo, pearlWhiteMat);
    strutMesh.position.copy(startPt).addScaledVector(dir, 0.5);
    strutMesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    strutMesh.castShadow = castShadow;
    strutMesh.receiveShadow = castShadow;
    airframeGroup.add(strutMesh);

    // Lower fuselage strut cuff fairing & upper wing strut cuff fairing
    const cuffGeo = new THREE.SphereGeometry(0.055, 12, 10);
    cuffGeo.scale(2.4, 0.8, 1.1);
    const lowerCuff = new THREE.Mesh(cuffGeo, slateMetalMat);
    lowerCuff.position.copy(startPt);
    airframeGroup.add(lowerCuff);

    const upperCuff = new THREE.Mesh(cuffGeo, pearlWhiteMat);
    upperCuff.position.copy(endPt);
    airframeGroup.add(upperCuff);
  });

  // =========================================================================
  // 4. SWEPT VERTICAL STABILIZER & HORIZONTAL TAILPLANE
  // =========================================================================
  const vStabMesh = new THREE.Mesh(buildVerticalStabilizerGeometry(), pearlWhiteMat);
  vStabMesh.position.set(stationToX(244), 0.05, 0);
  vStabMesh.castShadow = castShadow;
  vStabMesh.receiveShadow = castShadow;
  airframeGroup.add(vStabMesh);

  // Subtle sculpted orange accent band & rotating beacon on top of swept vertical fin
  const finAccentGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.36, 12);
  finAccentGeo.rotateZ(Math.PI / 2);
  finAccentGeo.scale(1.0, 0.72, 0.85);
  const finAccent = new THREE.Mesh(finAccentGeo, orangeTrimMat);
  finAccent.position.set(stationToX(244) + 1.24, 1.72, 0);
  airframeGroup.add(finAccent);

  const beaconGeo = new THREE.SphereGeometry(0.034, 12, 10);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff7900,
    emissive: 0xff5500,
    emissiveIntensity: 0.7,
    roughness: 0.2,
  });
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.set(stationToX(244) + 1.18, 1.78, 0);
  airframeGroup.add(beacon);

  // Horizontal Stabilizer & Elevator (0 deg dihedral, symmetrical NACA 0009, 3.32 m span)
  const hStabPort = new THREE.Mesh(buildHalfHStabGeometry(1), pearlWhiteMat);
  const hStabStbd = new THREE.Mesh(buildHalfHStabGeometry(-1), pearlWhiteMat);
  hStabPort.position.set(stationToX(262), 0.09, 0);
  hStabStbd.position.set(stationToX(262), 0.09, 0);
  hStabPort.castShadow = castShadow;
  hStabStbd.castShadow = castShadow;
  hStabPort.receiveShadow = castShadow;
  hStabStbd.receiveShadow = castShadow;
  airframeGroup.add(hStabPort, hStabStbd);

  // =========================================================================
  // 5. MCCAULEY SPINNER & 82-INCH 2-BLADE CONSTANT-SPEED PROPELLER
  // =========================================================================
  const propGroup = new THREE.Group();
  // Aligned strictly with engine crankshaft longitudinal axis (X) at St -28.6"
  propGroup.position.set(stationToX(-28.6), 0.04, 0);
  airframeGroup.add(propGroup);

  const spinnerPts = [
    new THREE.Vector2(0.0, 0.28),
    new THREE.Vector2(0.042, 0.255),
    new THREE.Vector2(0.105, 0.175),
    new THREE.Vector2(0.152, 0.075),
    new THREE.Vector2(0.172, 0.0),
    new THREE.Vector2(0.0, 0.0),
  ];
  const spinnerGeo = new THREE.LatheGeometry(spinnerPts, 32);
  spinnerGeo.rotateZ(Math.PI / 2);
  const spinnerMesh = new THREE.Mesh(spinnerGeo, polishedAlloyMat);
  // Positioned coaxially inside propGroup so spinner & blades rotate together around crankshaft axis
  spinnerMesh.position.set(stationToX(-25.2) - stationToX(-28.6), 0, 0);
  spinnerMesh.castShadow = castShadow;
  propGroup.add(spinnerMesh);

  const bladeGeo = buildPropBladeGeometry();
  const blade1 = new THREE.Mesh(bladeGeo, propBladeMat);
  blade1.castShadow = castShadow;
  const blade2 = new THREE.Mesh(bladeGeo, propBladeMat);
  blade2.rotation.x = Math.PI; // Opposite blade (180 deg around prop X-axis)
  blade2.castShadow = castShadow;

  const hubCollarGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.22, 16);
  const hubCollar = new THREE.Mesh(hubCollarGeo, slateMetalMat);
  propGroup.add(blade1, blade2, hubCollar);

  // Subtle translucent swept motion-blur disc visible at higher RPM
  const propBlurGeo = new THREE.CircleGeometry(1.045, 48);
  propBlurGeo.rotateY(Math.PI / 2);
  const propBlurMat = new THREE.MeshBasicMaterial({
    map: propBlurTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const propBlurDisc = new THREE.Mesh(propBlurGeo, propBlurMat);
  propBlurDisc.visible = false;
  propBlurDisc.renderOrder = 4;
  propGroup.add(propBlurDisc);

  // =========================================================================
  // 6. RETRACTABLE TRICYCLE LANDING GEAR (ACCURATE KINEMATICS & GROUND CONTACT)
  // =========================================================================
  // Nose Gear at St -12" (Wheelbase = 72" = 1.83 m from St +60" main gear)
  // Nose gear retracts FORWARD (-X) into nose cowl wheel well
  const nosePivotYLocal = -0.34; // world Y = 1.16 - 0.34 = 0.82 m
  const noseStrutLen = FUSELAGE_REF_Y + nosePivotYLocal - NOSE_TIRE_RADIUS; // 0.82 - 0.178 = 0.642 m

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(stationToX(-12.0), nosePivotYLocal, 0);
  airframeGroup.add(noseGearPivot);

  const noseUpperLegGeo = new THREE.CylinderGeometry(0.028, 0.030, noseStrutLen * 0.58, 12);
  noseUpperLegGeo.translate(0, -noseStrutLen * 0.29, 0);
  const noseUpperLeg = new THREE.Mesh(noseUpperLegGeo, pearlWhiteMat);
  noseUpperLeg.castShadow = castShadow;
  noseGearPivot.add(noseUpperLeg);

  const noseLowerPistonGeo = new THREE.CylinderGeometry(0.021, 0.022, noseStrutLen * 0.45, 12);
  noseLowerPistonGeo.translate(0, -noseStrutLen * 0.77, 0);
  const noseLowerPiston = new THREE.Mesh(noseLowerPistonGeo, polishedAlloyMat);
  noseLowerPiston.castShadow = castShadow;
  noseGearPivot.add(noseLowerPiston);

  // Nose wheel fork & 5.00-5 tire touching Y = 0 exactly
  const noseWheel = buildAircraftWheel(
    NOSE_TIRE_RADIUS,
    0.125,
    tireMat,
    polishedAlloyMat,
    slateMetalMat,
    castShadow
  );
  noseWheel.position.set(0, -noseStrutLen, 0);
  noseGearPivot.add(noseWheel);

  // Clamshell Nose Gear Doors
  const noseDoorGeo = new THREE.BoxGeometry(0.50, 0.018, 0.14);
  const noseDoorLeft = new THREE.Mesh(noseDoorGeo, slateMetalMat);
  noseDoorLeft.position.set(stationToX(-18.0), -0.35, 0.13);
  const noseDoorRight = new THREE.Mesh(noseDoorGeo, slateMetalMat);
  noseDoorRight.position.set(stationToX(-18.0), -0.35, -0.13);
  airframeGroup.add(noseDoorLeft, noseDoorRight);

  // Main Landing Gear at St +60" (X=0), Track = 7'2" (2.18 m -> halfTrack = 1.09 m)
  // Retracts AFT (+X) & INWARD into aft fuselage belly wells (1960 Cessna 210 mechanism)
  const mainPivotYLocal = -0.36; // world Y = 1.16 - 0.36 = 0.80 m
  const mainWheelYLocal = -(FUSELAGE_REF_Y + mainPivotYLocal - MAIN_TIRE_RADIUS); // -(0.80 - 0.222) = -0.578 m
  const mainPivotX = stationToX(50.0);
  const mainAxleOffsetX = stationToX(60.0) - mainPivotX; // +0.254 m aft of saddle pivot
  const mainPivotZ = 0.43;
  const mainTrackOffsetZ = 1.092 - mainPivotZ; // +0.662 m outward => wheel at Z = ±1.092 m

  const buildMainGearAssembly = (side: 1 | -1) => {
    const pivot = new THREE.Group();
    pivot.position.set(mainPivotX, mainPivotYLocal, side * mainPivotZ);
    airframeGroup.add(pivot);

    // Tapered swept spring-steel main gear strut from saddle to axle
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(mainAxleOffsetX * 0.45, mainWheelYLocal * 0.45, side * mainTrackOffsetZ * 0.48),
      new THREE.Vector3(mainAxleOffsetX, mainWheelYLocal, side * mainTrackOffsetZ * 0.92),
    ]);
    const legGeo = new THREE.TubeGeometry(legCurve, 14, 0.032, 10, false);
    legGeo.scale(1.25, 1.0, 0.72); // Flat aerodynamic Cessna gear leg cross-section
    const legMesh = new THREE.Mesh(legGeo, pearlWhiteMat);
    legMesh.castShadow = castShadow;
    legMesh.receiveShadow = castShadow;
    pivot.add(legMesh);

    const axleGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10);
    axleGeo.rotateX(Math.PI / 2);
    const axleMesh = new THREE.Mesh(axleGeo, slateMetalMat);
    axleMesh.position.set(mainAxleOffsetX, mainWheelYLocal, side * mainTrackOffsetZ * 0.96);
    pivot.add(axleMesh);

    const wheel = buildAircraftWheel(
      MAIN_TIRE_RADIUS,
      0.165,
      tireMat,
      polishedAlloyMat,
      slateMetalMat,
      castShadow
    );
    wheel.position.set(mainAxleOffsetX, mainWheelYLocal, side * mainTrackOffsetZ);
    pivot.add(wheel);

    return pivot;
  };

  const leftMainGearPivot = buildMainGearAssembly(1);
  const rightMainGearPivot = buildMainGearAssembly(-1);

  // Aft Belly Main Gear Well Doors
  const mainDoorGeo = new THREE.BoxGeometry(0.56, 0.02, 0.24);
  const mainDoorLeft = new THREE.Mesh(mainDoorGeo, slateMetalMat);
  mainDoorLeft.position.set(stationToX(68.0), -0.43, 0.22);
  const mainDoorRight = new THREE.Mesh(mainDoorGeo, slateMetalMat);
  mainDoorRight.position.set(stationToX(68.0), -0.43, -0.22);
  airframeGroup.add(mainDoorLeft, mainDoorRight);

  // =========================================================================
  // KINEMATIC HELPERS & RESOURCE CLEANUP
  // =========================================================================
  const setRegistration = (reg: string) => {
    const { map: nextTex } = createFuselageTextures(reg, maxAniso);
    fuselageMat.map = nextTex;
    fuselageMat.needsUpdate = true;
    currentLivery.dispose();
    currentLivery = nextTex;
  };

  const setGearProgress = (progress: number) => {
    const p = THREE.MathUtils.clamp(progress, 0, 1);

    // Subtle lift when gear retracts into flight-attitude inspection
    root.position.y = p * 0.42;

    // 1960 Cessna 210 Nose Gear retracts FORWARD (-X) and UP (+rotation.z < 0 swings -Y toward -X)
    noseGearPivot.rotation.z = -p * 1.56;
    noseGearPivot.position.y = nosePivotYLocal + p * 0.14;
    // Nose gear doors open when down (p=0 -> open 72 deg), close flush when up (p=1 -> 0 deg)
    const noseDoorAngle = (1 - p) * 1.22;
    noseDoorLeft.rotation.x = noseDoorAngle;
    noseDoorRight.rotation.x = -noseDoorAngle;
    // Slight hide inside nose well at full retraction so tire doesn't poke through cowl
    noseGearPivot.visible = p < 0.96;

    // 1960 Cessna 210 Main Gear swings AFT (+X) & INWARD into aft fuselage belly bays
    // Swing leg aft around Z (+rotation.z swings -Y toward +X) and tuck inward around X
    leftMainGearPivot.rotation.z = p * 1.38;
    leftMainGearPivot.rotation.x = p * 0.68;
    leftMainGearPivot.position.y = mainPivotYLocal + p * 0.10;

    rightMainGearPivot.rotation.z = p * 1.38;
    rightMainGearPivot.rotation.x = -p * 0.68;
    rightMainGearPivot.position.y = mainPivotYLocal + p * 0.10;

    leftMainGearPivot.visible = p < 0.96;
    rightMainGearPivot.visible = p < 0.96;

    const mainDoorAngle = (1 - p) * 1.15;
    mainDoorLeft.rotation.x = mainDoorAngle;
    mainDoorRight.rotation.x = -mainDoorAngle;
  };

  const setPropellerState = (angleRad: number, rpmNormalized: number) => {
    propGroup.rotation.x = angleRad;
    const clampedNorm = THREE.MathUtils.clamp(rpmNormalized, 0, 1);
    const blurOpacity = clampedNorm > 0.14 ? (clampedNorm - 0.14) * 0.42 : 0;
    propBlurDisc.visible = blurOpacity > 0.01;
    propBlurMat.opacity = blurOpacity;
  };

  const dispose = () => {
    currentLivery.dispose();
    disposableTextures.forEach((t) => t.dispose());
  };

  return {
    root,
    airframeGroup,
    propGroup,
    noseGearPivot,
    noseDoorLeft,
    noseDoorRight,
    leftMainGearPivot,
    rightMainGearPivot,
    mainDoorLeft,
    mainDoorRight,
    fuselageMat,
    setRegistration,
    setGearProgress,
    setPropellerState,
    dispose,
  };
}

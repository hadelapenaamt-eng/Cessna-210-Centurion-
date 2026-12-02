export type StationId =
  | 'pilot'
  | 'frontPassenger'
  | 'rearLeft'
  | 'rearRight'
  | 'leftFuel'
  | 'rightFuel'
  | 'baggage';

export type StationCategory = 'FRONT CABIN' | 'REAR CABIN' | 'FUEL' | 'BAGGAGE';

export interface StationDefinition {
  id: StationId;
  label: string;
  category: StationCategory;
  arm: number; // inches aft of datum (front face of firewall)
  sliderMax: number; // slider ceiling in lbs (allows testing exceedance)
  approvedMax?: number; // structural/usable limit in lbs (if applicable)
  isFuel?: boolean;
  description: string;
  sourceNote: string;
}

export interface AircraftSpecs {
  manufacturer: string;
  model: string;
  variant: string;
  referenceYear: number;
  tcdsNumber: string;
  serialRange: string;
  engine: string;
  maxEngineRpm: number; // 2,625 RPM (TCDS 3A21 / E-273 for IO-470-E)
  idleEngineRpm: number; // ~650 RPM ground idle
  propeller: string;
  configuration: string;
  datumReference: string;
  registration: string;
  serialNumber: string;
  basicEmptyWeight: number; // lbs (editable, illustrative sample from 1960 manual)
  basicEmptyMoment: number; // in.-lbs (editable, illustrative sample from 1960 manual)
  maxTakeoffWeight: number; // 2,900 lbs (TCDS 3A21)
  cgFwdAt2550: number; // +34.5 in. (TCDS 3A21)
  cgFwdAt2900: number; // +38.4 in. (TCDS 3A21)
  cgAftLimit: number; // +46.5 in. (TCDS 3A21)
  fuelTotalGallons: number; // 65.0 US gal (TCDS 3A21)
  fuelUsableGallons: number; // 55.0 US gal (TCDS 3A21)
  fuelWeightPerGallon: number; // 6.0 lbs/gal (100LL AvGas)
  maxBaggageWeight: number; // 120 lbs (TCDS 3A21)
  gearRetractionMomentDelta: number; // +2,456 in.-lbs (TCDS 3A21)
  wingspanFtIn: string;
  lengthFtIn: string;
  heightFtIn: string;
}

export type StationWeights = Record<StationId, number>;

export interface OperationalFuelSettings {
  taxiBurnLbs: number; // fuel burned before takeoff
  tripBurnLbs: number; // estimated en-route fuel burn for landing weight
  gearRetracted: boolean;
}

export type WarningCode =
  | 'WITHIN_LIMITS'
  | 'FORWARD_CG_EXCEEDED'
  | 'AFT_CG_EXCEEDED'
  | 'MAX_WEIGHT_EXCEEDED'
  | 'LOADING_LIMIT_EXCEEDED';

export type EnvelopeStatus = 'WITHIN_LIMITS' | 'APPROACHING_LIMITS' | 'OUTSIDE_LIMITS';
export type AttitudeCondition = 'BALANCED' | 'NOSE_DOWN' | 'TAIL_DOWN';

export interface StationRowResult {
  id: StationId;
  label: string;
  category: StationCategory;
  weight: number;
  arm: number;
  moment: number;
  gallons?: number;
  limitExceeded: boolean;
  limitNote?: string;
}

export interface WeightBalanceResult {
  basicEmptyWeight: number;
  basicEmptyArm: number;
  basicEmptyMoment: number;
  pilotWeight: number;
  passengerWeight: number;
  fuelWeight: number;
  fuelGallons: number;
  takeoffFuelWeight: number;
  landingFuelWeight: number;
  baggageWeight: number;
  totalPayload: number;
  zeroFuelWeight: number;
  zeroFuelMoment: number;
  zeroFuelCg: number;
  rampWeight: number;
  rampMoment: number;
  rampCg: number;
  takeoffWeight: number;
  takeoffMoment: number;
  takeoffCg: number;
  landingWeight: number;
  landingMoment: number;
  landingCg: number;
  maxAllowableWeight: number;
  usefulLoad: number;
  remainingUsefulLoad: number;
  forwardCgLimit: number;
  aftCgLimit: number;
  cgMarginForward: number;
  cgMarginAft: number;
  envelopeStatus: EnvelopeStatus;
  warnings: {
    code: WarningCode;
    label: string;
    detail: string;
    severity: 'nominal' | 'caution' | 'critical';
  }[];
  attitudeAngleDeg: number; // + = tail-down / nose-up; - = nose-down / tail-up; 0 = balanced
  attitudeCondition: AttitudeCondition;
  stationRows: StationRowResult[];
}

export interface DraggableWeightObject {
  id: string;
  label: string;
  weightLbs: number;
  categoryHint: StationCategory | 'ANY';
  subtitle: string;
}

export interface ScenarioPreset {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  weights: StationWeights;
}

// Verified 1960 Cessna Model 210 Specifications per FAA TCDS No. 3A21 (S/N 57001–57575)
// Sample Basic Empty Weight & Moment reflect the 1960 Cessna 210 Owner's Manual sample problem (illustrative airframe)
export const DEFAULT_1960_CESSNA_210_SPECS: AircraftSpecs = {
  manufacturer: 'Cessna Aircraft Company',
  model: 'Cessna 210 Centurion',
  variant: 'Original Cessna 210',
  referenceYear: 1960,
  tcdsNumber: 'FAA TCDS No. 3A21',
  serialRange: '618, 57001 through 57575',
  engine: 'Continental IO-470-E (260 BHP @ 2,625 RPM)',
  maxEngineRpm: 2625,
  idleEngineRpm: 650,
  propeller: 'McCauley 2-Blade Constant Speed (80–82 in.)',
  configuration: 'Single-engine, strut-braced high-wing, retractable tricycle gear',
  datumReference: 'Front face of firewall (Station 0.0 in.)',
  registration: 'N7342E',
  serialNumber: '57210',
  basicEmptyWeight: 1839,
  basicEmptyMoment: 65914,
  maxTakeoffWeight: 2900,
  cgFwdAt2550: 34.5,
  cgFwdAt2900: 38.4,
  cgAftLimit: 46.5,
  fuelTotalGallons: 65.0,
  fuelUsableGallons: 55.0,
  fuelWeightPerGallon: 6.0,
  maxBaggageWeight: 120,
  gearRetractionMomentDelta: 2456,
  wingspanFtIn: '36 ft 9 in',
  lengthFtIn: '28 ft 2 in',
  heightFtIn: '9 ft 8 in',
};

export const CESSNA_210_STATIONS: StationDefinition[] = [
  {
    id: 'pilot',
    label: 'Pilot (Front Left)',
    category: 'FRONT CABIN',
    arm: 36.0,
    sliderMax: 420,
    description: 'Front cabin left seat station',
    sourceNote: 'TCDS 3A21: 2 seats at +36.0 in.',
  },
  {
    id: 'frontPassenger',
    label: 'Front Passenger (Front Right)',
    category: 'FRONT CABIN',
    arm: 36.0,
    sliderMax: 420,
    description: 'Front cabin right seat station',
    sourceNote: 'TCDS 3A21: 2 seats at +36.0 in.',
  },
  {
    id: 'rearLeft',
    label: 'Rear Left Passenger',
    category: 'REAR CABIN',
    arm: 70.0,
    sliderMax: 320,
    description: 'Rear cabin left passenger seat',
    sourceNote: 'TCDS 3A21: 2 seats at +70.0 in.',
  },
  {
    id: 'rearRight',
    label: 'Rear Right Passenger',
    category: 'REAR CABIN',
    arm: 70.0,
    sliderMax: 320,
    description: 'Rear cabin right passenger seat',
    sourceNote: 'TCDS 3A21: 2 seats at +70.0 in.',
  },
  {
    id: 'leftFuel',
    label: 'Left Wing Fuel Tank',
    category: 'FUEL',
    arm: 48.0,
    sliderMax: 195, // 32.5 gal physical tank capacity
    approvedMax: 165, // 27.5 gal usable per wing
    isFuel: true,
    description: '32.5 gal total / 27.5 gal usable (165 lbs usable)',
    sourceNote: 'TCDS 3A21: Two 32.5 gal wing tanks (55 gal usable total) at +48.0 in.',
  },
  {
    id: 'rightFuel',
    label: 'Right Wing Fuel Tank',
    category: 'FUEL',
    arm: 48.0,
    sliderMax: 195, // 32.5 gal physical tank capacity
    approvedMax: 165, // 27.5 gal usable per wing
    isFuel: true,
    description: '32.5 gal total / 27.5 gal usable (165 lbs usable)',
    sourceNote: 'TCDS 3A21: Two 32.5 gal wing tanks (55 gal usable total) at +48.0 in.',
  },
  {
    id: 'baggage',
    label: 'Baggage Compartment',
    category: 'BAGGAGE',
    arm: 95.0,
    sliderMax: 360, // allows demonstrating excessive baggage aft-CG test scenario
    approvedMax: 120,
    description: 'Aft baggage bay (120 lbs structural limit)',
    sourceNote: 'TCDS 3A21: Max 120 lbs at +95.0 in.',
  },
];

export const DRAGGABLE_WEIGHT_OBJECTS: DraggableWeightObject[] = [
  {
    id: 'obj-pilot-170',
    label: 'Standard Pilot',
    weightLbs: 170,
    categoryHint: 'FRONT CABIN',
    subtitle: '170 lbs · FAA Avg',
  },
  {
    id: 'obj-pax-180',
    label: 'Adult Passenger',
    weightLbs: 180,
    categoryHint: 'REAR CABIN',
    subtitle: '180 lbs · Occupant',
  },
  {
    id: 'obj-pax-135',
    label: 'Light Passenger',
    weightLbs: 135,
    categoryHint: 'REAR CABIN',
    subtitle: '135 lbs · Occupant',
  },
  {
    id: 'obj-heavy-260',
    label: 'Heavy Occupant',
    weightLbs: 260,
    categoryHint: 'FRONT CABIN',
    subtitle: '260 lbs · Heavy Load',
  },
  {
    id: 'obj-fuel-10',
    label: '10 gal AvGas',
    weightLbs: 60,
    categoryHint: 'FUEL',
    subtitle: '60 lbs · 100LL',
  },
  {
    id: 'obj-fuel-20',
    label: '20 gal AvGas',
    weightLbs: 120,
    categoryHint: 'FUEL',
    subtitle: '120 lbs · 100LL',
  },
  {
    id: 'obj-bag-40',
    label: 'Flight Bag',
    weightLbs: 40,
    categoryHint: 'BAGGAGE',
    subtitle: '40 lbs · Gear',
  },
  {
    id: 'obj-bag-120',
    label: 'Max Baggage',
    weightLbs: 120,
    categoryHint: 'BAGGAGE',
    subtitle: '120 lbs · Limit',
  },
];

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'balanced',
    name: 'Test Scenario 3: Balanced Loading',
    shortLabel: 'Balanced Loading',
    description:
      'Nominal 4-place cruise configuration with 45 gal usable fuel and 60 lbs baggage. CG remains centered inside approved limits.',
    weights: {
      pilot: 175,
      frontPassenger: 165,
      rearLeft: 140,
      rearRight: 140,
      leftFuel: 135,
      rightFuel: 135,
      baggage: 60,
    },
  },
  {
    id: 'excessive-baggage',
    name: 'Test Scenario 1: Excessive Baggage (Aft CG)',
    shortLabel: 'Excessive Baggage',
    description:
      '320 lbs loaded into the +95.0" aft baggage bay with heavy rear passengers and light fuel, pulling CG aft past +46.5" (Tail-Down).',
    weights: {
      pilot: 140,
      frontPassenger: 0,
      rearLeft: 185,
      rearRight: 185,
      leftFuel: 60,
      rightFuel: 60,
      baggage: 320,
    },
  },
  {
    id: 'heavy-front',
    name: 'Test Scenario 2: Heavy Pilot & Front Pax (Fwd CG)',
    shortLabel: 'Heavy Front Cabin',
    description:
      'Heavy front-seat loading (+36.0") with empty rear seats and baggage pushes total weight near 2,869 lbs while CG falls forward of the sloped forward limit (Nose-Down).',
    weights: {
      pilot: 350,
      frontPassenger: 350,
      rearLeft: 0,
      rearRight: 0,
      leftFuel: 165,
      rightFuel: 165,
      baggage: 0,
    },
  },
  {
    id: 'max-weight-exceeded',
    name: 'Test Scenario 4: Maximum Weight Exceeded',
    shortLabel: 'Max Weight Exceeded',
    description:
      'Four heavy occupants, full 55 gal usable fuel, and 110 lbs baggage exceed the 2,900 lbs MTOW limit.',
    weights: {
      pilot: 200,
      frontPassenger: 200,
      rearLeft: 195,
      rearRight: 195,
      leftFuel: 165,
      rightFuel: 165,
      baggage: 110,
    },
  },
];

export const INITIAL_STATION_WEIGHTS: StationWeights = { ...SCENARIO_PRESETS[0].weights };

/**
 * Computes the approved forward CG limit (in inches aft of datum) at a given weight
 * per FAA TCDS No. 3A21 for the 1960 Cessna 210:
 *   - (+34.5) in. at 2,550 lbs or less
 *   - (+38.4) in. at 2,900 lbs
 *   - Straight-line variation between 2,550 lbs and 2,900 lbs
 */
export function getForwardCgLimit(weightLbs: number, specs: AircraftSpecs): number {
  if (weightLbs <= 2550) {
    return specs.cgFwdAt2550;
  }
  const slope = (specs.cgFwdAt2900 - specs.cgFwdAt2550) / (specs.maxTakeoffWeight - 2550);
  return specs.cgFwdAt2550 + (weightLbs - 2550) * slope;
}

export function calculateWeightAndBalance(
  weights: StationWeights,
  specs: AircraftSpecs,
  ops: OperationalFuelSettings
): WeightBalanceResult {
  const basicEmptyWeight = Math.max(100, specs.basicEmptyWeight);
  const basicEmptyMoment = specs.basicEmptyMoment;
  const basicEmptyArm = basicEmptyMoment / basicEmptyWeight;

  const stationRows: StationRowResult[] = CESSNA_210_STATIONS.map((station) => {
    const w = Math.max(0, weights[station.id] || 0);
    const moment = w * station.arm;
    let limitExceeded = false;
    let limitNote: string | undefined;

    if (station.approvedMax !== undefined && w > station.approvedMax) {
      limitExceeded = true;
      limitNote = station.isFuel
        ? `Exceeds ${(station.approvedMax / specs.fuelWeightPerGallon).toFixed(1)} gal (${station.approvedMax} lb) usable tank capacity`
        : `Exceeds ${station.approvedMax} lb compartment limit`;
    }

    return {
      id: station.id,
      label: station.label,
      category: station.category,
      weight: w,
      arm: station.arm,
      moment,
      gallons: station.isFuel ? w / specs.fuelWeightPerGallon : undefined,
      limitExceeded,
      limitNote,
    };
  });

  const pilotWeight = weights.pilot || 0;
  const passengerWeight =
    (weights.frontPassenger || 0) + (weights.rearLeft || 0) + (weights.rearRight || 0);
  const fuelWeight = (weights.leftFuel || 0) + (weights.rightFuel || 0);
  const fuelGallons = fuelWeight / specs.fuelWeightPerGallon;
  const baggageWeight = weights.baggage || 0;
  const totalPayload = pilotWeight + passengerWeight + baggageWeight;

  const payloadMoment = stationRows
    .filter((r) => r.category !== 'FUEL')
    .reduce((acc, r) => acc + r.moment, 0);

  const fuelMoment = stationRows
    .filter((r) => r.category === 'FUEL')
    .reduce((acc, r) => acc + r.moment, 0);

  const zeroFuelWeight = basicEmptyWeight + totalPayload;
  const zeroFuelMoment = basicEmptyMoment + payloadMoment;
  const zeroFuelCg = zeroFuelWeight > 0 ? zeroFuelMoment / zeroFuelWeight : basicEmptyArm;

  const rampWeight = zeroFuelWeight + fuelWeight;
  const rampMoment = zeroFuelMoment + fuelMoment;
  const rampCg = rampWeight > 0 ? rampMoment / rampWeight : basicEmptyArm;

  // Effective taxi fuel cannot exceed loaded fuel
  const effectiveTaxiBurn = Math.min(Math.max(0, ops.taxiBurnLbs), fuelWeight);
  const fuelArm = 48.0; // Both wing tanks at +48.0 in.
  const gearDelta = ops.gearRetracted ? specs.gearRetractionMomentDelta : 0;

  const takeoffWeight = rampWeight - effectiveTaxiBurn;
  const takeoffMoment = rampMoment - effectiveTaxiBurn * fuelArm + gearDelta;
  const takeoffCg = takeoffWeight > 0 ? takeoffMoment / takeoffWeight : basicEmptyArm;

  const remainingFuelAtTakeoff = Math.max(0, fuelWeight - effectiveTaxiBurn);
  const effectiveTripBurn = Math.min(Math.max(0, ops.tripBurnLbs), remainingFuelAtTakeoff);
  const takeoffFuelWeight = remainingFuelAtTakeoff;
  const landingFuelWeight = Math.max(0, remainingFuelAtTakeoff - effectiveTripBurn);
  const landingWeight = takeoffWeight - effectiveTripBurn;
  const landingMoment = takeoffMoment - effectiveTripBurn * fuelArm - gearDelta; // Gear extended for landing
  const landingCg = landingWeight > 0 ? landingMoment / landingWeight : basicEmptyArm;

  const maxAllowableWeight = specs.maxTakeoffWeight;
  const usefulLoad = maxAllowableWeight - basicEmptyWeight;
  const remainingUsefulLoad = maxAllowableWeight - takeoffWeight;

  const forwardCgLimit = getForwardCgLimit(takeoffWeight, specs);
  const aftCgLimit = specs.cgAftLimit;

  const cgMarginForward = takeoffCg - forwardCgLimit; // positive means safely aft of fwd limit
  const cgMarginAft = aftCgLimit - takeoffCg; // positive means safely fwd of aft limit

  const fwdExceeded = takeoffCg < forwardCgLimit;
  const aftExceeded = takeoffCg > aftCgLimit;
  const weightExceeded = takeoffWeight > maxAllowableWeight;
  const baggageExceeded = baggageWeight > specs.maxBaggageWeight;
  const fuelUsableExceeded =
    (weights.leftFuel || 0) > 165 || (weights.rightFuel || 0) > 165;
  const stationLimitExceeded = baggageExceeded || fuelUsableExceeded;

  const warnings: WeightBalanceResult['warnings'] = [];

  if (fwdExceeded) {
    warnings.push({
      code: 'FORWARD_CG_EXCEEDED',
      label: 'FORWARD CG LIMIT EXCEEDED',
      detail: `Calculated CG (${takeoffCg.toFixed(2)}") is ${Math.abs(cgMarginForward).toFixed(2)}" forward of the +${forwardCgLimit.toFixed(2)}" limit.`,
      severity: 'critical',
    });
  }
  if (aftExceeded) {
    warnings.push({
      code: 'AFT_CG_EXCEEDED',
      label: 'AFT CG LIMIT EXCEEDED',
      detail: `Calculated CG (${takeoffCg.toFixed(2)}") is ${Math.abs(cgMarginAft).toFixed(2)}" aft of the +${aftCgLimit.toFixed(2)}" limit.`,
      severity: 'critical',
    });
  }
  if (weightExceeded) {
    warnings.push({
      code: 'MAX_WEIGHT_EXCEEDED',
      label: 'MAXIMUM WEIGHT EXCEEDED',
      detail: `Takeoff weight (${takeoffWeight.toFixed(0)} lbs) exceeds ${maxAllowableWeight.toLocaleString()} lbs MTOW by ${(takeoffWeight - maxAllowableWeight).toFixed(0)} lbs.`,
      severity: 'critical',
    });
  }
  if (stationLimitExceeded) {
    const reasons: string[] = [];
    if (baggageExceeded) {
      reasons.push(`Baggage (${baggageWeight.toFixed(0)} lbs) exceeds 120 lbs max`);
    }
    if (fuelUsableExceeded) {
      reasons.push(`Fuel tank load exceeds 27.5 gal (165 lbs) usable per wing`);
    }
    warnings.push({
      code: 'LOADING_LIMIT_EXCEEDED',
      label: 'LOADING LIMIT EXCEEDED',
      detail: reasons.join(' · '),
      severity: 'critical',
    });
  }

  // Approaching limits check (within 0.5" of CG boundary or within 50 lbs of MTOW)
  const approachingCg = !fwdExceeded && !aftExceeded && (cgMarginForward < 0.5 || cgMarginAft < 0.5);
  const approachingWeight = !weightExceeded && remainingUsefulLoad <= 50;

  let envelopeStatus: EnvelopeStatus = 'WITHIN_LIMITS';
  if (fwdExceeded || aftExceeded || weightExceeded || stationLimitExceeded) {
    envelopeStatus = 'OUTSIDE_LIMITS';
  } else if (approachingCg || approachingWeight) {
    envelopeStatus = 'APPROACHING_LIMITS';
  }

  if (warnings.length === 0) {
    warnings.push({
      code: 'WITHIN_LIMITS',
      label: 'WITHIN LIMITS',
      detail: approachingCg || approachingWeight
        ? `Within approved TCDS 3A21 envelope, approaching ${approachingCg ? 'CG boundary' : 'maximum weight'}.`
        : 'All weight, station loading, and Center of Gravity values are inside approved FAA TCDS No. 3A21 limits.',
      severity: envelopeStatus === 'APPROACHING_LIMITS' ? 'caution' : 'nominal',
    });
  }

  // Real-time physical attitude response driven directly by calculated CG
  // +angle = tail-down / nose-up; -angle = nose-down / tail-up; 0 = balanced horizontal
  let attitudeAngleDeg = 0;
  let attitudeCondition: AttitudeCondition = 'BALANCED';

  if (aftExceeded) {
    const excess = takeoffCg - aftCgLimit;
    // Smoothly scales from +3.5° right past limit up to +14.0° for severe aft CG
    attitudeAngleDeg = Math.min(14.0, 3.0 + excess * 4.5);
    attitudeCondition = 'TAIL_DOWN';
  } else if (fwdExceeded) {
    const excess = forwardCgLimit - takeoffCg;
    // Smoothly scales from -3.0° right past limit down to -11.5° for severe forward CG
    attitudeAngleDeg = -Math.min(11.5, 2.8 + excess * 4.5);
    attitudeCondition = 'NOSE_DOWN';
  } else if (approachingCg) {
    // Subtle spring-gear deflection when approaching the boundary (within 0.5")
    if (cgMarginAft < 0.5) {
      const t = (0.5 - cgMarginAft) / 0.5;
      attitudeAngleDeg = Number((t * 1.4).toFixed(2));
    } else if (cgMarginForward < 0.5) {
      const t = (0.5 - cgMarginForward) / 0.5;
      attitudeAngleDeg = -Number((t * 1.2).toFixed(2));
    }
    attitudeCondition = 'BALANCED';
  } else {
    attitudeAngleDeg = 0;
    attitudeCondition = 'BALANCED';
  }

  return {
    basicEmptyWeight,
    basicEmptyArm,
    basicEmptyMoment,
    pilotWeight,
    passengerWeight,
    fuelWeight,
    fuelGallons,
    takeoffFuelWeight,
    landingFuelWeight,
    baggageWeight,
    totalPayload,
    zeroFuelWeight,
    zeroFuelMoment,
    zeroFuelCg,
    rampWeight,
    rampMoment,
    rampCg,
    takeoffWeight,
    takeoffMoment,
    takeoffCg,
    landingWeight,
    landingMoment,
    landingCg,
    maxAllowableWeight,
    usefulLoad,
    remainingUsefulLoad,
    forwardCgLimit,
    aftCgLimit,
    cgMarginForward,
    cgMarginAft,
    envelopeStatus,
    warnings,
    attitudeAngleDeg,
    attitudeCondition,
    stationRows,
  };
}

export type ValidationBadge = 'VERIFIED' | 'UNVERIFIED' | 'ILLUSTRATIVE' | 'ERROR';

export interface ValidationTestCaseResult {
  id: string;
  name: string;
  takeoffWeight: number;
  takeoffCg: number;
  attitude: AttitudeCondition;
  status: ValidationBadge;
  summary: string;
}

export interface AircraftValidationReport {
  specStatus: ValidationBadge;
  wbMathStatus: ValidationBadge;
  cgEnvelopeStatus: ValidationBadge;
  testSuiteStatus: ValidationBadge;
  testCases: ValidationTestCaseResult[];
}

/**
 * Runs an automated 9-scenario accuracy audit against FAA TCDS No. 3A21 invariants
 */
export function runAccuracyValidationSuite(specs: AircraftSpecs): AircraftValidationReport {
  const defaultOps: OperationalFuelSettings = { taxiBurnLbs: 0, tripBurnLbs: 90, gearRetracted: false };

  const cases: {
    id: string;
    name: string;
    weights: StationWeights;
    expect: (r: WeightBalanceResult) => boolean;
  }[] = [
    {
      id: 'heavy-front',
      name: '1. Heavy Pilot & Front Pax',
      weights: { pilot: 350, frontPassenger: 350, rearLeft: 0, rearRight: 0, leftFuel: 165, rightFuel: 165, baggage: 0 },
      expect: (r) => r.attitudeCondition === 'NOSE_DOWN' && r.warnings.some((w) => w.code === 'FORWARD_CG_EXCEEDED'),
    },
    {
      id: 'heavy-rear',
      name: '2. Heavy Rear Passengers',
      weights: { pilot: 130, frontPassenger: 0, rearLeft: 350, rearRight: 350, leftFuel: 30, rightFuel: 30, baggage: 110 },
      expect: (r) => r.takeoffCg > r.aftCgLimit && r.attitudeCondition === 'TAIL_DOWN',
    },
    {
      id: 'excessive-baggage',
      name: '3. Excessive Baggage (+95.0")',
      weights: SCENARIO_PRESETS[1].weights,
      expect: (r) =>
        r.attitudeCondition === 'TAIL_DOWN' &&
        r.warnings.some((w) => w.code === 'AFT_CG_EXCEEDED') &&
        r.warnings.some((w) => w.code === 'LOADING_LIMIT_EXCEEDED'),
    },
    {
      id: 'full-fuel',
      name: '4. Full Usable Fuel (55 gal / 330 lbs)',
      weights: { pilot: 170, frontPassenger: 160, rearLeft: 130, rearRight: 130, leftFuel: 165, rightFuel: 165, baggage: 40 },
      expect: (r) => Math.abs(r.fuelWeight - 330) < 0.01 && Math.abs(r.fuelGallons - 55) < 0.01 && r.envelopeStatus !== 'OUTSIDE_LIMITS',
    },
    {
      id: 'reduced-fuel',
      name: '5. Reduced Fuel (15 gal / 90 lbs)',
      weights: { pilot: 170, frontPassenger: 160, rearLeft: 130, rearRight: 130, leftFuel: 45, rightFuel: 45, baggage: 40 },
      expect: (r) => Math.abs(r.fuelWeight - 90) < 0.01 && Math.abs(r.fuelGallons - 15) < 0.01,
    },
    {
      id: 'balanced-loading',
      name: '6. Balanced 4-Place Cruise',
      weights: SCENARIO_PRESETS[0].weights,
      expect: (r) => r.envelopeStatus === 'WITHIN_LIMITS' && r.attitudeCondition === 'BALANCED' && r.attitudeAngleDeg === 0,
    },
    {
      id: 'mtow-exceeded',
      name: '7. Max Allowable Weight Exceeded',
      weights: SCENARIO_PRESETS[3].weights,
      expect: (r) => r.takeoffWeight > r.maxAllowableWeight && r.warnings.some((w) => w.code === 'MAX_WEIGHT_EXCEEDED'),
    },
    {
      id: 'fwd-cg-exceeded',
      name: '8. Forward CG Limit Exceeded',
      weights: SCENARIO_PRESETS[2].weights,
      expect: (r) => r.takeoffCg < r.forwardCgLimit && r.attitudeCondition === 'NOSE_DOWN',
    },
    {
      id: 'aft-cg-exceeded',
      name: '9. Aft CG Limit Exceeded',
      weights: { pilot: 140, frontPassenger: 0, rearLeft: 180, rearRight: 180, leftFuel: 60, rightFuel: 60, baggage: 260 },
      expect: (r) => r.takeoffCg > r.aftCgLimit && r.attitudeCondition === 'TAIL_DOWN',
    },
  ];

  let allMathValid = true;
  let allCasesValid = true;

  const testCases: ValidationTestCaseResult[] = cases.map((tc) => {
    const r = calculateWeightAndBalance(tc.weights, specs, defaultOps);
    // Verify mathematical invariants: Moment = Weight * Arm & CG = Moment / Weight
    const sumWeights =
      r.basicEmptyWeight +
      r.stationRows.reduce((acc, row) => acc + row.weight, 0);
    const sumMoments =
      r.basicEmptyMoment +
      r.stationRows.reduce((acc, row) => acc + row.moment, 0);
    const expectedCg = sumMoments / sumWeights;

    const mathOk =
      Math.abs(r.takeoffWeight - sumWeights) < 0.01 &&
      Math.abs(r.takeoffMoment - sumMoments) < 0.5 &&
      Math.abs(r.takeoffCg - expectedCg) < 0.001;

    if (!mathOk) allMathValid = false;

    const passed = mathOk && tc.expect(r);
    if (!passed) allCasesValid = false;

    return {
      id: tc.id,
      name: tc.name,
      takeoffWeight: r.takeoffWeight,
      takeoffCg: r.takeoffCg,
      attitude: r.attitudeCondition,
      status: passed ? 'VERIFIED' : 'ERROR',
      summary: `${r.takeoffWeight.toFixed(0)} lbs @ +${r.takeoffCg.toFixed(2)}" · ${r.attitudeCondition.replace('_', '-')}`,
    };
  });

  const envelopeValid =
    specs.cgFwdAt2550 === 34.5 &&
    specs.cgFwdAt2900 === 38.4 &&
    specs.cgAftLimit === 46.5 &&
    specs.maxTakeoffWeight === 2900;

  return {
    specStatus:
      specs.referenceYear === 1960 &&
      specs.fuelUsableGallons === 55 &&
      specs.maxBaggageWeight === 120
        ? 'VERIFIED'
        : 'UNVERIFIED',
    wbMathStatus: allMathValid ? 'VERIFIED' : 'ERROR',
    cgEnvelopeStatus: envelopeValid ? 'VERIFIED' : 'UNVERIFIED',
    testSuiteStatus: allCasesValid && allMathValid ? 'VERIFIED' : 'ERROR',
    testCases,
  };
}


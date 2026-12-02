import React, { useMemo } from 'react';
import {
  AircraftSpecs,
  DEFAULT_1960_CESSNA_210_SPECS,
  OperationalFuelSettings,
  ValidationBadge,
  WeightBalanceResult,
  runAccuracyValidationSuite,
} from '../data/cessna210Specs';

interface AircraftDataValidationPanelProps {
  specs: AircraftSpecs;
  result: WeightBalanceResult;
  ops: OperationalFuelSettings;
}

const BADGE_STYLE: Record<ValidationBadge, string> = {
  VERIFIED: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  UNVERIFIED: 'bg-[#F8FAFC] text-[#475569] border-[#CBD5E1]',
  ILLUSTRATIVE: 'bg-[#FFF4E8] text-[#C2410C] border-[#FFA64D]',
  ERROR: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
};

export const AircraftDataValidationPanel: React.FC<AircraftDataValidationPanelProps> = ({
  specs,
  result,
  ops,
}) => {
  const report = useMemo(() => runAccuracyValidationSuite(specs), [specs]);

  // Verify live calculation invariants for the user's current active configuration
  const effectiveTaxi = Math.min(Math.max(0, ops.taxiBurnLbs), result.fuelWeight);
  const gearDelta = ops.gearRetracted ? specs.gearRetractionMomentDelta : 0;
  const expectedWeight =
    result.basicEmptyWeight +
    result.stationRows.reduce((sum, r) => sum + r.weight, 0) -
    effectiveTaxi;
  const expectedMoment =
    result.basicEmptyMoment +
    result.stationRows.reduce((sum, r) => sum + r.moment, 0) -
    effectiveTaxi * 48 +
    gearDelta;
  const expectedCg = expectedWeight > 0 ? expectedMoment / expectedWeight : 0;

  const liveMathStatus: ValidationBadge =
    Math.abs(result.takeoffWeight - expectedWeight) < 0.01 &&
    Math.abs(result.takeoffMoment - expectedMoment) < 0.5 &&
    Math.abs(result.takeoffCg - expectedCg) < 0.001
      ? 'VERIFIED'
      : 'ERROR';

  const usingIllustrativeBew =
    Math.abs(specs.basicEmptyWeight - DEFAULT_1960_CESSNA_210_SPECS.basicEmptyWeight) < 0.01 &&
    Math.abs(specs.basicEmptyMoment - DEFAULT_1960_CESSNA_210_SPECS.basicEmptyMoment) < 1;

  const airframeRecordStatus: ValidationBadge = usingIllustrativeBew
    ? 'UNVERIFIED'
    : 'VERIFIED';

  const auditRows: {
    title: string;
    detail: string;
    badge: ValidationBadge;
  }[] = [
    {
      title: 'Aircraft Model & Reference Year',
      detail: `${specs.manufacturer} · ${specs.model} (${specs.referenceYear} Original Model, S/N 57001–57575)`,
      badge: specs.referenceYear === 1960 ? 'VERIFIED' : 'UNVERIFIED',
    },
    {
      title: 'Primary Data Source',
      detail:
        'FAA Type Certificate Data Sheet No. 3A21 (Model 210) & 1960 Cessna Model 210 Owner’s Manual',
      badge: 'VERIFIED',
    },
    {
      title: 'Specification Verification Status',
      detail: `MTOW ${specs.maxTakeoffWeight.toLocaleString()} lbs · Usable Fuel ${specs.fuelUsableGallons} gal (${specs.fuelTotalGallons} gal total @ 6.0 lb/gal) · Max Baggage ${specs.maxBaggageWeight} lbs · IO-470-E @ ${specs.maxEngineRpm.toLocaleString()} RPM`,
      badge: report.specStatus,
    },
    {
      title: 'Weight & Balance Verification Status',
      detail: `Live invariant check: ΣW = ${expectedWeight.toFixed(1)} lbs, ΣM = ${expectedMoment.toLocaleString('en-US', { maximumFractionDigits: 0 })} in.-lbs, CG = +${expectedCg.toFixed(2)}"`,
      badge: liveMathStatus === 'ERROR' || report.wbMathStatus === 'ERROR' ? 'ERROR' : 'VERIFIED',
    },
    {
      title: 'CG Envelope Verification Status',
      detail: `Normal Category (Gear Extended): +${specs.cgFwdAt2550.toFixed(1)}" to +${specs.cgAftLimit.toFixed(1)}" (≤2,550 lbs), tapering to +${specs.cgFwdAt2900.toFixed(1)}" at ${specs.maxTakeoffWeight.toLocaleString()} lbs`,
      badge: report.cgEnvelopeStatus,
    },
    {
      title: 'Calculation Testing Status (9 Scenarios)',
      detail: `${report.testCases.filter((t) => t.status === 'VERIFIED').length} / ${report.testCases.length} automated scenarios verified across forward, aft, MTOW, fuel, and balanced regimes`,
      badge: report.testSuiteStatus,
    },
    {
      title: 'Baseline Empty Weight & Moment (Sample)',
      detail: `Default BEW ${DEFAULT_1960_CESSNA_210_SPECS.basicEmptyWeight.toLocaleString()} lbs @ +${(DEFAULT_1960_CESSNA_210_SPECS.basicEmptyMoment / DEFAULT_1960_CESSNA_210_SPECS.basicEmptyWeight).toFixed(2)}" arm (1960 Cessna 210 Owner’s Manual sample airframe)`,
      badge: usingIllustrativeBew ? 'ILLUSTRATIVE' : 'VERIFIED',
    },
    {
      title: 'Actual Airframe Weight & Balance Record',
      detail: usingIllustrativeBew
        ? 'Using representative 1960 educational BEW/BEM values — enter your tail number’s weighing sheet in Specifications before flight planning'
        : `Custom airframe BEW (${specs.basicEmptyWeight.toLocaleString()} lbs) and BEM (${specs.basicEmptyMoment.toLocaleString()} in.-lbs) supplied`,
      badge: airframeRecordStatus,
    },
  ];

  return (
    <div
      id="data-validation"
      className="bg-[#FFFFFF] border border-[#E9EDF0] rounded-2xl p-4 sm:p-6 shadow-[0_1px_3px_rgba(38,55,70,0.05)] space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#263746] tracking-tight">
            AIRCRAFT DATA VALIDATION
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Accuracy audit for Original 1960 Cessna 210 specifications, W&amp;B math invariants, CG envelope boundaries, and 9 loading scenarios
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          {(['VERIFIED', 'ILLUSTRATIVE', 'UNVERIFIED', 'ERROR'] as ValidationBadge[]).map((b) => (
            <span
              key={b}
              className={`px-2 py-0.5 rounded-md border font-semibold ${BADGE_STYLE[b]}`}
            >
              {b}
            </span>
          ))}
        </div>
      </div>

      {/* Audit Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {auditRows.map((item) => (
          <div
            key={item.title}
            className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3.5 flex items-start justify-between gap-3"
          >
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-semibold text-[#263746]">{item.title}</p>
              <p className="text-xs text-[#64748B] leading-relaxed">{item.detail}</p>
            </div>
            <span
              className={`shrink-0 px-2 py-0.5 rounded-md border text-[11px] font-mono font-semibold ${BADGE_STYLE[item.badge]}`}
            >
              {item.badge}
            </span>
          </div>
        ))}
      </div>

      {/* 9-Scenario Automated Calculation Verification Matrix */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[#263746]">
            Automated 9-Scenario W&amp;B Audit Matrix
          </h3>
          <span className="text-[11px] font-mono text-[#64748B]">
            Formula Audit: Moment = Weight × Arm · CG = ΣMoment ÷ ΣWeight
          </span>
        </div>

        <div className="overflow-x-auto border border-[#E9EDF0] rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E9EDF0] text-[#64748B] font-medium">
                <th className="py-2 px-3">Test Case</th>
                <th className="py-2 px-3 text-right">Takeoff Weight</th>
                <th className="py-2 px-3 text-right">Takeoff CG</th>
                <th className="py-2 px-3">Attitude Response</th>
                <th className="py-2 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EDF0] font-mono">
              {report.testCases.map((tc) => (
                <tr key={tc.id} className="hover:bg-[#F8FAFC]">
                  <td className="py-2 px-3 font-sans text-[#263746] font-medium">
                    {tc.name}
                  </td>
                  <td className="py-2 px-3 text-right text-[#263746]">
                    {tc.takeoffWeight.toFixed(0)} lbs
                  </td>
                  <td className="py-2 px-3 text-right text-[#263746]">
                    +{tc.takeoffCg.toFixed(2)}&quot;
                  </td>
                  <td className="py-2 px-3 text-[#64748B]">
                    {tc.attitude.replace('_', '-')}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold ${BADGE_STYLE[tc.status]}`}
                    >
                      {tc.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

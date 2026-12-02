import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import {
  SCENARIO_PRESETS,
  ScenarioPreset,
  WeightBalanceResult,
} from '../data/cessna210Specs';

interface StatusAndScenariosProps {
  result: WeightBalanceResult;
  activeScenarioId: string | null;
  onApplyScenario: (preset: ScenarioPreset) => void;
}

export const StatusAndScenarios: React.FC<StatusAndScenariosProps> = ({
  result,
  activeScenarioId,
  onApplyScenario,
}) => {
  const isCritical = result.envelopeStatus === 'OUTSIDE_LIMITS';
  const isCaution = result.envelopeStatus === 'APPROACHING_LIMITS';

  const containerStyle = isCritical
    ? 'bg-[#FEF2F2] border-red-200'
    : isCaution
      ? 'bg-[#FFF4E8] border-[#FFA64D]'
      : 'bg-[#ECFDF5] border-emerald-200';

  const headerColor = isCritical
    ? 'text-red-700'
    : isCaution
      ? 'text-[#C25700]'
      : 'text-emerald-700';

  return (
    <div className="space-y-5">
      {/* Section 8: Loading Status and Warnings */}
      <div
        id="status-warnings"
        className={`border rounded-2xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(38,55,70,0.04)] transition-colors ${containerStyle}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            {isCritical ? (
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
            ) : isCaution ? (
              <Info className="w-5 h-5 text-[#FF7900] shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            )}
            <h2 className={`text-sm sm:text-base font-semibold ${headerColor}`}>
              Loading Status &amp; Warnings —{' '}
              {isCritical
                ? 'OUTSIDE APPROVED LIMITS'
                : isCaution
                  ? 'APPROACHING ENVELOPE LIMITS'
                  : 'WITHIN LIMITS'}
            </h2>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-[#64748B]">
            <span>
              TOW: <strong className="text-[#263746]">{result.takeoffWeight.toFixed(0)}</strong> / {result.maxAllowableWeight.toLocaleString()} lbs
            </span>
            <span>
              CG: <strong className="text-[#263746]">+{result.takeoffCg.toFixed(2)}&quot;</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {result.warnings.map((w) => (
            <div
              key={w.code + w.detail}
              className="bg-[#FFFFFF] border border-[#E9EDF0] rounded-xl px-3.5 py-2.5 flex items-start gap-2.5 shadow-2xs"
            >
              <span
                className={`mt-1 w-2 h-2 rounded-xs shrink-0 ${
                  w.severity === 'critical'
                    ? 'bg-red-600'
                    : w.severity === 'caution'
                      ? 'bg-[#FF7900]'
                      : 'bg-emerald-600'
                }`}
              />
              <div className="min-w-0">
                <p
                  className={`text-xs font-mono font-bold ${
                    w.severity === 'critical'
                      ? 'text-red-700'
                      : w.severity === 'caution'
                        ? 'text-[#FF7900]'
                        : 'text-emerald-700'
                  }`}
                >
                  {w.label}
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">{w.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 10: Testing Scenarios */}
      <div
        id="testing-scenarios"
        className="bg-[#FFFFFF] border border-[#E9EDF0] rounded-2xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(38,55,70,0.05)] space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#263746]">
              Testing Scenarios (1960 Cessna 210 Verification)
            </h2>
            <p className="text-xs text-[#64748B]">
              Select a preset scenario to verify aft-CG tail-down, forward-CG nose-down, balanced attitude, or MTOW exceedance
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {SCENARIO_PRESETS.map((preset) => {
            const isActive = activeScenarioId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyScenario(preset)}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#FFF4E8] border-[#FF7900] shadow-2xs'
                    : 'bg-[#F8FAFC] border-[#E9EDF0] hover:border-[#FFA64D] hover:bg-[#FFFFFF]'
                }`}
              >
                <p
                  className={`text-xs font-semibold ${
                    isActive ? 'text-[#FF7900]' : 'text-[#263746]'
                  }`}
                >
                  {preset.name}
                </p>
                <p className="text-[11px] text-[#64748B] mt-1.5 leading-relaxed">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

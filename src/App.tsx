import React, { useMemo, useState } from 'react';
import {
  AircraftSpecs,
  DEFAULT_1960_CESSNA_210_SPECS,
  INITIAL_STATION_WEIGHTS,
  OperationalFuelSettings,
  SCENARIO_PRESETS,
  ScenarioPreset,
  StationId,
  StationWeights,
  calculateWeightAndBalance,
} from './data/cessna210Specs';
import { Cessna3DViewer } from './components/Cessna3DViewer';
import { AircraftSideView2D } from './components/AircraftSideView2D';
import { CgEnvelopeChart, CgHistoryPoint } from './components/CgEnvelopeChart';
import { WeightLoadingPanel } from './components/WeightLoadingPanel';
import { WeightBalanceCalculator } from './components/WeightBalanceCalculator';
import { AircraftSpecsPanel } from './components/AircraftSpecsPanel';
import { AircraftDataValidationPanel } from './components/AircraftDataValidationPanel';
import { StatusAndScenarios } from './components/StatusAndScenarios';

export default function App() {
  const [specs, setSpecs] = useState<AircraftSpecs>({ ...DEFAULT_1960_CESSNA_210_SPECS });
  const [weights, setWeights] = useState<StationWeights>({ ...INITIAL_STATION_WEIGHTS });
  const [ops, setOps] = useState<OperationalFuelSettings>({
    taxiBurnLbs: 0,
    tripBurnLbs: 90,
    gearRetracted: false,
  });
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(
    SCENARIO_PRESETS[0].id
  );
  const [history, setHistory] = useState<CgHistoryPoint[]>([]);

  const result = useMemo(
    () => calculateWeightAndBalance(weights, specs, ops),
    [weights, specs, ops]
  );

  const recordHistoryPoint = (nextWeights: StationWeights, nextOps = ops, nextSpecs = specs) => {
    const nextRes = calculateWeightAndBalance(nextWeights, nextSpecs, nextOps);
    setHistory((prev) => {
      const last = prev[prev.length - 1];
      if (
        last &&
        Math.abs(last.cg - nextRes.takeoffCg) < 0.05 &&
        Math.abs(last.weight - nextRes.takeoffWeight) < 2
      ) {
        return prev;
      }
      const next = [...prev, { cg: nextRes.takeoffCg, weight: nextRes.takeoffWeight }];
      return next.slice(-14);
    });
  };

  const handleUpdateStation = (id: StationId, valueLbs: number) => {
    const clamped = Math.max(0, Math.min(600, valueLbs));
    setActiveScenarioId(null);
    setWeights((prev) => {
      const next = { ...prev, [id]: clamped };
      recordHistoryPoint(next);
      return next;
    });
  };

  const handleAddStationWeight = (id: StationId, deltaLbs: number) => {
    setActiveScenarioId(null);
    setWeights((prev) => {
      const nextVal = Math.max(0, Math.min(600, (prev[id] || 0) + deltaLbs));
      const next = { ...prev, [id]: nextVal };
      recordHistoryPoint(next);
      return next;
    });
  };

  const handleApplyScenario = (preset: ScenarioPreset) => {
    setActiveScenarioId(preset.id);
    const nextWeights = { ...preset.weights };
    const nextOps = { ...ops, gearRetracted: false, taxiBurnLbs: 0 };
    setOps(nextOps);
    setWeights(nextWeights);
    recordHistoryPoint(nextWeights, nextOps, specs);
  };

  const handleReset = () => {
    setSpecs({ ...DEFAULT_1960_CESSNA_210_SPECS });
    const balanced = SCENARIO_PRESETS[0];
    setActiveScenarioId(balanced.id);
    const nextWeights = { ...balanced.weights };
    const nextOps: OperationalFuelSettings = {
      taxiBurnLbs: 0,
      tripBurnLbs: 90,
      gearRetracted: false,
    };
    setOps(nextOps);
    setWeights(nextWeights);
    setHistory([]);
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#263746] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 border-b border-[#E9EDF0] px-4 sm:px-8 py-3.5 shadow-[0_1px_2px_rgba(38,55,70,0.03)]">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-base sm:text-lg font-display font-bold tracking-tight text-[#263746] whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <span className="w-2.5 h-2.5 rounded-xs bg-[#FF7900] inline-block shrink-0" />
            1960 Cessna 210 Centurion
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#64748B]">
            <a
              href="#aircraft-display"
              className="hover:text-[#FF7900] transition-colors whitespace-nowrap shrink-0"
            >
              3D &amp; 2D View
            </a>
            <a
              href="#loading-stations"
              className="hover:text-[#FF7900] transition-colors whitespace-nowrap shrink-0"
            >
              Loading
            </a>
            <a
              href="#cg-envelope"
              className="hover:text-[#FF7900] transition-colors whitespace-nowrap shrink-0"
            >
              CG Envelope
            </a>
            <a
              href="#calculator"
              className="hover:text-[#FF7900] transition-colors whitespace-nowrap shrink-0"
            >
              Calculator
            </a>
            <a
              href="#aircraft-specs"
              className="hover:text-[#FF7900] transition-colors whitespace-nowrap shrink-0"
            >
              Specifications
            </a>
            <a
              href="#data-validation"
              className="hover:text-[#FF7900] transition-colors whitespace-nowrap shrink-0"
            >
              Validation
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2 text-xs font-semibold text-[#FFFFFF] bg-[#FF7900] hover:bg-[#E86D00] rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset Load
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Aircraft Header & Key Telemetry Strip */}
        <section className="space-y-5">
          <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-2xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(38,55,70,0.04)] flex flex-wrap items-end justify-between gap-5">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#64748B]">
                Cessna Aircraft Company · Original Model 210 (1960) · Continental IO-470-E · FAA TCDS No. 3A21
              </p>
              <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-[#263746] text-balance">
                Weight and Balance Engineering Simulator
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs font-mono">
              <div className="bg-[#FFFFFF] border border-[#E9EDF0] rounded-xl px-3.5 py-2 shadow-2xs">
                <span className="text-[#64748B] block font-sans text-[11px]">Registration</span>
                <span className="text-sm font-semibold text-[#263746]">{specs.registration}</span>
              </div>
              <div className="bg-[#FFFFFF] border border-[#E9EDF0] rounded-xl px-3.5 py-2 shadow-2xs">
                <span className="text-[#64748B] block font-sans text-[11px]">Takeoff Weight</span>
                <span
                  className={`text-sm font-semibold ${
                    result.takeoffWeight > result.maxAllowableWeight
                      ? 'text-red-600'
                      : 'text-[#FF7900]'
                  }`}
                >
                  {result.takeoffWeight.toFixed(0)} / 2,900 lbs
                </span>
              </div>
              <div className="bg-[#FFFFFF] border border-[#E9EDF0] rounded-xl px-3.5 py-2 shadow-2xs">
                <span className="text-[#64748B] block font-sans text-[11px]">Center of Gravity</span>
                <span
                  className={`text-sm font-semibold ${
                    result.envelopeStatus === 'OUTSIDE_LIMITS'
                      ? 'text-red-600'
                      : result.envelopeStatus === 'APPROACHING_LIMITS'
                        ? 'text-[#FF7900]'
                        : 'text-emerald-600'
                  }`}
                >
                  +{result.takeoffCg.toFixed(2)}&quot; aft datum
                </span>
              </div>
              <div className="bg-[#FFFFFF] border border-[#E9EDF0] rounded-xl px-3.5 py-2 shadow-2xs">
                <span className="text-[#64748B] block font-sans text-[11px]">Useful Load Rem.</span>
                <span
                  className={`text-sm font-semibold ${
                    result.remainingUsefulLoad < 0 ? 'text-red-600' : 'text-[#263746]'
                  }`}
                >
                  {result.remainingUsefulLoad >= 0 ? '+' : ''}
                  {result.remainingUsefulLoad.toFixed(0)} lbs
                </span>
              </div>
            </div>
          </div>

          {/* Section 8 & 10: Status/Warnings & Testing Scenarios */}
          <StatusAndScenarios
            result={result}
            activeScenarioId={activeScenarioId}
            onApplyScenario={handleApplyScenario}
          />
        </section>

        {/* Section 2, 3, 7: Synchronized 3D Model + 2D Side View & Attitude Indicator */}
        <section
          id="aircraft-display"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          <div className="lg:col-span-7 flex flex-col">
            <Cessna3DViewer
              result={result}
              weights={weights}
              registration={specs.registration}
              gearRetracted={ops.gearRetracted}
              maxEngineRpm={specs.maxEngineRpm}
              idleEngineRpm={specs.idleEngineRpm}
              onToggleGear={() =>
                setOps((prev) => ({ ...prev, gearRetracted: !prev.gearRetracted }))
              }
            />
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <AircraftSideView2D
              result={result}
              weights={weights}
              gearRetracted={ops.gearRetracted}
              registration={specs.registration}
            />
          </div>
        </section>

        {/* Section 4: Interactive Weight Loading Stations */}
        <section>
          <WeightLoadingPanel
            weights={weights}
            result={result}
            fuelWeightPerGallon={specs.fuelWeightPerGallon}
            onUpdateStation={handleUpdateStation}
            onAddStationWeight={handleAddStationWeight}
            onResetWeights={handleReset}
          />
        </section>

        {/* Section 5, 6, 9: CG Envelope Graph + Automatic W&B Calculator & Summary */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6">
            <CgEnvelopeChart result={result} specs={specs} history={history} />
          </div>
          <div className="lg:col-span-6">
            <WeightBalanceCalculator
              result={result}
              ops={ops}
              onChangeOps={(next) => setOps(next)}
            />
          </div>
        </section>

        {/* Section 1 & 7 (Specs): Editable Aircraft Information & TCDS Specifications */}
        <section>
          <AircraftSpecsPanel specs={specs} onChangeSpecs={setSpecs} />
        </section>

        {/* Aircraft Data Validation & Accuracy Audit */}
        <section>
          <AircraftDataValidationPanel specs={specs} result={result} ops={ops} />
        </section>
      </main>

      <footer className="bg-[#F8FAFC] border-t border-[#E9EDF0] px-4 sm:px-8 py-6 text-xs text-[#64748B]">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <p>
            Original 1960 Cessna 210 Centurion Weight &amp; Balance Simulator · Reference: FAA Type Certificate Data Sheet No. 3A21 (Model 210, S/N 57001–57575)
          </p>
          <p>
            Educational simulation only — always verify actual airframe empty weight and equipment records before flight.
          </p>
        </div>
      </footer>
    </div>
  );
}

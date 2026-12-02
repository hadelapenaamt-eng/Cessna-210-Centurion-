import React from 'react';
import { RotateCcw } from 'lucide-react';
import {
  AircraftSpecs,
  DEFAULT_1960_CESSNA_210_SPECS,
} from '../data/cessna210Specs';

interface AircraftSpecsPanelProps {
  specs: AircraftSpecs;
  onChangeSpecs: (next: AircraftSpecs) => void;
}

export const AircraftSpecsPanel: React.FC<AircraftSpecsPanelProps> = ({
  specs,
  onChangeSpecs,
}) => {
  const bewArm = specs.basicEmptyWeight > 0 ? specs.basicEmptyMoment / specs.basicEmptyWeight : 0;

  return (
    <div id="aircraft-specs" className="bg-[#FFFFFF] border border-[#E9EDF0] rounded-2xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(38,55,70,0.05)] space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#263746]">
            Aircraft Information &amp; Type Certificate Specifications
          </h2>
          <p className="text-xs text-[#64748B]">
            {specs.tcdsNumber} · Eligible S/N {specs.serialRange} · Datum: {specs.datumReference}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChangeSpecs({ ...DEFAULT_1960_CESSNA_210_SPECS })}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FF7900] hover:bg-[#E86D00] text-[#FFFFFF] rounded-lg shadow-2xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#FFFFFF]" />
          Restore 1960 Baseline
        </button>
      </div>

      {/* Editable Airframe Identity & Illustrative Sample Empty Weight */}
      <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#263746]">
            Airframe Weight &amp; Balance Record (Editable)
          </p>
          <p className="text-[11px] font-medium text-[#FF7900]">
            Sample BEW/Moment reflects 1960 Cessna 210 Owner&apos;s Manual sample airframe (illustrative)
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-[#64748B] mb-1" htmlFor="reg-input">
              Aircraft Registration
            </label>
            <input
              id="reg-input"
              type="text"
              maxLength={10}
              value={specs.registration}
              onChange={(e) =>
                onChangeSpecs({ ...specs, registration: e.target.value.toUpperCase() })
              }
              className="w-full bg-[#FFFFFF] border border-[#CBD5E1] focus:border-[#FF7900] focus:outline-none rounded-lg px-2.5 py-1.5 text-sm font-mono font-semibold text-[#263746]"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#64748B] mb-1" htmlFor="sn-input">
              Serial Number (1960: 57001–57575)
            </label>
            <input
              id="sn-input"
              type="text"
              maxLength={12}
              value={specs.serialNumber}
              onChange={(e) => onChangeSpecs({ ...specs, serialNumber: e.target.value })}
              className="w-full bg-[#FFFFFF] border border-[#CBD5E1] focus:border-[#FF7900] focus:outline-none rounded-lg px-2.5 py-1.5 text-sm font-mono font-semibold text-[#263746]"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#64748B] mb-1" htmlFor="bew-input">
              Basic Empty Weight (lbs · Illustrative)
            </label>
            <input
              id="bew-input"
              type="number"
              min={1200}
              max={2400}
              step={1}
              value={specs.basicEmptyWeight}
              onChange={(e) => {
                const nextW = Math.max(1200, Math.min(2500, Number(e.target.value) || 1839));
                onChangeSpecs({ ...specs, basicEmptyWeight: nextW });
              }}
              className="w-full bg-[#FFFFFF] border border-[#CBD5E1] focus:border-[#FF7900] focus:outline-none rounded-lg px-2.5 py-1.5 text-sm font-mono font-semibold text-[#263746]"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#64748B] mb-1" htmlFor="bew-moment-input">
              Basic Empty Moment (in.-lbs · Arm +{bewArm.toFixed(2)}&quot;)
            </label>
            <input
              id="bew-moment-input"
              type="number"
              min={40000}
              max={110000}
              step={50}
              value={specs.basicEmptyMoment}
              onChange={(e) => {
                const nextM = Math.max(30000, Math.min(120000, Number(e.target.value) || 65914));
                onChangeSpecs({ ...specs, basicEmptyMoment: nextM });
              }}
              className="w-full bg-[#FFFFFF] border border-[#CBD5E1] focus:border-[#FF7900] focus:outline-none rounded-lg px-2.5 py-1.5 text-sm font-mono font-semibold text-[#263746]"
            />
          </div>
        </div>
      </div>

      {/* Verified 1960 Cessna 210 Specifications Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3">
          <p className="text-[#64748B]">Aircraft Model &amp; Variant</p>
          <p className="font-semibold text-[#263746] mt-0.5">{specs.model}</p>
          <p className="text-[#64748B] mt-0.5">{specs.variant} · {specs.referenceYear}</p>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3">
          <p className="text-[#64748B]">Powerplant &amp; Propeller</p>
          <p className="font-semibold text-[#263746] mt-0.5">{specs.engine}</p>
          <p className="text-[#64748B] mt-0.5">{specs.propeller}</p>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3">
          <p className="text-[#64748B]">Max Takeoff Weight (TCDS 3A21)</p>
          <p className="font-mono font-semibold text-[#FF7900] mt-0.5">
            {specs.maxTakeoffWeight.toLocaleString()} lbs
          </p>
          <p className="text-[#64748B] mt-0.5">
            Max Baggage: {specs.maxBaggageWeight} lbs @ +95.0&quot;
          </p>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3">
          <p className="text-[#64748B]">Approved CG Limits (Gear Down)</p>
          <p className="font-mono font-semibold text-[#263746] mt-0.5">
            Fwd: +{specs.cgFwdAt2550}&quot; to +{specs.cgFwdAt2900}&quot;
          </p>
          <p className="font-mono text-[#64748B] mt-0.5">
            Aft: +{specs.cgAftLimit.toFixed(1)}&quot; aft of datum
          </p>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3">
          <p className="text-[#64748B]">Wing Fuel Capacity (TCDS 3A21)</p>
          <p className="font-mono font-semibold text-[#263746] mt-0.5">
            {specs.fuelTotalGallons.toFixed(1)} gal total · {specs.fuelUsableGallons.toFixed(1)} gal usable
          </p>
          <p className="text-[#64748B] mt-0.5">
            {(specs.fuelUsableGallons * specs.fuelWeightPerGallon).toFixed(0)} lbs usable @ +48.0&quot;
          </p>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3">
          <p className="text-[#64748B]">Airframe Configuration</p>
          <p className="font-semibold text-[#263746] mt-0.5">Strut-Braced High-Wing</p>
          <p className="text-[#64748B] mt-0.5">Retractable tricycle gear · Swept tail</p>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3">
          <p className="text-[#64748B]">Dimensions</p>
          <p className="font-mono font-semibold text-[#263746] mt-0.5">
            Span {specs.wingspanFtIn} · Len {specs.lengthFtIn}
          </p>
          <p className="text-[#64748B] mt-0.5">Height {specs.heightFtIn}</p>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3">
          <p className="text-[#64748B]">Oil &amp; Gear Moment Reference</p>
          <p className="font-mono font-semibold text-[#263746] mt-0.5">
            Oil: 12 qt @ -19.4&quot; (in BEW)
          </p>
          <p className="text-[#64748B] mt-0.5">
            Gear Retraction: +{specs.gearRetractionMomentDelta.toLocaleString()} in.-lbs
          </p>
        </div>
      </div>
    </div>
  );
};

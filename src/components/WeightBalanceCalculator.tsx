import React from 'react';
import {
  OperationalFuelSettings,
  WeightBalanceResult,
} from '../data/cessna210Specs';

interface WeightBalanceCalculatorProps {
  result: WeightBalanceResult;
  ops: OperationalFuelSettings;
  onChangeOps: (next: OperationalFuelSettings) => void;
}

export const WeightBalanceCalculator: React.FC<WeightBalanceCalculatorProps> = ({
  result,
  ops,
  onChangeOps,
}) => {
  const statusColor =
    result.envelopeStatus === 'OUTSIDE_LIMITS'
      ? 'text-red-600'
      : result.envelopeStatus === 'APPROACHING_LIMITS'
        ? 'text-[#FF7900]'
        : 'text-emerald-600';

  const summaryItems = [
    { label: 'Basic Empty Weight (BEW)', value: `${result.basicEmptyWeight.toLocaleString('en-US', { maximumFractionDigits: 1 })} lbs` },
    { label: 'Pilot Weight', value: `${result.pilotWeight.toFixed(1)} lbs` },
    { label: 'Passenger Weight', value: `${result.passengerWeight.toFixed(1)} lbs` },
    { label: 'Fuel Loaded (Ramp)', value: `${result.fuelWeight.toFixed(1)} lbs (${result.fuelGallons.toFixed(1)} gal)` },
    { label: 'Remaining Fuel (Takeoff)', value: `${result.takeoffFuelWeight.toFixed(1)} lbs (${(result.takeoffFuelWeight / 6).toFixed(1)} gal)` },
    { label: 'Remaining Fuel (Landing)', value: `${result.landingFuelWeight.toFixed(1)} lbs (${(result.landingFuelWeight / 6).toFixed(1)} gal)` },
    { label: 'Baggage Weight', value: `${result.baggageWeight.toFixed(1)} lbs` },
    { label: 'Total Payload', value: `${result.totalPayload.toFixed(1)} lbs` },
    { label: 'Zero Fuel Weight (ZFW)', value: `${result.zeroFuelWeight.toFixed(1)} lbs @ +${result.zeroFuelCg.toFixed(2)}"` },
    { label: 'Ramp Weight', value: `${result.rampWeight.toFixed(1)} lbs` },
    { label: 'Takeoff Weight (TOW)', value: `${result.takeoffWeight.toFixed(1)} lbs`, highlight: true },
    { label: 'Landing Weight (LDG)', value: `${result.landingWeight.toFixed(1)} lbs @ +${result.landingCg.toFixed(2)}"` },
    { label: 'Total Moment', value: `${result.takeoffMoment.toLocaleString('en-US', { maximumFractionDigits: 0 })} in.-lbs`, highlight: true },
    { label: 'Center of Gravity (CG)', value: `+${result.takeoffCg.toFixed(2)} in.`, highlight: true },
    { label: 'Maximum Allowable Weight', value: `${result.maxAllowableWeight.toLocaleString()} lbs` },
    { label: 'Useful Load', value: `${result.usefulLoad.toFixed(1)} lbs` },
    {
      label: 'Remaining Useful Load',
      value: `${result.remainingUsefulLoad >= 0 ? '+' : ''}${result.remainingUsefulLoad.toFixed(1)} lbs`,
      negative: result.remainingUsefulLoad < 0,
    },
  ];

  return (
    <div id="calculator" className="bg-[#FFFFFF] border border-[#E9EDF0] rounded-2xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(38,55,70,0.05)] space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#263746]">
            Automatic Weight &amp; Balance Calculator
          </h2>
          <p className="text-xs text-[#64748B]">
            Moment = Weight × Arm · Total Weight = Σ Weights · Center of Gravity = Total Moment ÷ Total Weight
          </p>
        </div>

        {/* Live Equation Readout */}
        <div className="bg-[#FFF4E8] border border-[#FFA64D] rounded-xl px-3 py-2 text-xs font-mono">
          <span className="text-[#64748B]">CG = </span>
          <span className="text-[#263746] font-semibold">{result.takeoffMoment.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
          <span className="text-[#64748B]"> ÷ </span>
          <span className="text-[#263746] font-semibold">{result.takeoffWeight.toFixed(1)}</span>
          <span className="text-[#64748B]"> = </span>
          <span className={`font-bold ${statusColor}`}>+{result.takeoffCg.toFixed(2)}&quot;</span>
        </div>
      </div>

      {/* Station-by-Station Moment Table */}
      <div className="overflow-x-auto border border-[#E9EDF0] rounded-xl">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E9EDF0] text-[#64748B] font-medium">
              <th className="py-2.5 px-3">Loading Station</th>
              <th className="py-2.5 px-3 text-right">Weight (lbs)</th>
              <th className="py-2.5 px-3 text-right">Arm (in.)</th>
              <th className="py-2.5 px-3 text-right">Moment (in.-lbs)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E9EDF0] font-mono">
            <tr className="bg-[#FFFFFF]">
              <td className="py-2 px-3 font-sans text-[#263746] font-medium">
                Basic Empty Weight (BEW)
              </td>
              <td className="py-2 px-3 text-right text-[#263746]">
                {result.basicEmptyWeight.toFixed(1)}
              </td>
              <td className="py-2 px-3 text-right text-[#64748B]">
                +{result.basicEmptyArm.toFixed(2)}
              </td>
              <td className="py-2 px-3 text-right text-[#263746]">
                {result.basicEmptyMoment.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </td>
            </tr>

            {result.stationRows.map((row) => (
              <tr
                key={row.id}
                className={row.limitExceeded ? 'bg-[#FEF2F2]' : 'hover:bg-[#F8FAFC]'}
              >
                <td className="py-2 px-3 font-sans text-[#263746]">
                  {row.label}
                  {row.gallons !== undefined && (
                    <span className="ml-1.5 text-[11px] font-mono text-[#64748B]">
                      ({row.gallons.toFixed(1)} gal)
                    </span>
                  )}
                </td>
                <td className={`py-2 px-3 text-right ${row.limitExceeded ? 'text-red-600 font-semibold' : 'text-[#263746]'}`}>
                  {row.weight.toFixed(1)}
                </td>
                <td className="py-2 px-3 text-right text-[#64748B]">
                  +{row.arm.toFixed(1)}
                </td>
                <td className="py-2 px-3 text-right text-[#263746]">
                  {row.moment.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </td>
              </tr>
            ))}

            {ops.taxiBurnLbs > 0 && (
              <tr className="text-[#FF7900] bg-[#FFF4E8]/50">
                <td className="py-2 px-3 font-sans">Less Taxi / Run-Up Fuel Burn</td>
                <td className="py-2 px-3 text-right">-{Math.min(ops.taxiBurnLbs, result.fuelWeight).toFixed(1)}</td>
                <td className="py-2 px-3 text-right">+48.0</td>
                <td className="py-2 px-3 text-right">
                  -{(Math.min(ops.taxiBurnLbs, result.fuelWeight) * 48).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </td>
              </tr>
            )}

            {ops.gearRetracted && (
              <tr className="text-[#FF7900] bg-[#FFF4E8]/50">
                <td className="py-2 px-3 font-sans">Landing Gear Retraction Delta (TCDS 3A21)</td>
                <td className="py-2 px-3 text-right">0.0</td>
                <td className="py-2 px-3 text-right">—</td>
                <td className="py-2 px-3 text-right">+2,456</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="bg-[#F8FAFC] border-t border-[#CBD5E1] font-mono font-semibold">
              <td className="py-2.5 px-3 font-sans text-[#263746]">
                Total Loaded Condition (Takeoff)
              </td>
              <td className={`py-2.5 px-3 text-right ${result.takeoffWeight > result.maxAllowableWeight ? 'text-red-600' : 'text-[#FF7900]'}`}>
                {result.takeoffWeight.toFixed(1)}
              </td>
              <td className={`py-2.5 px-3 text-right ${statusColor}`}>
                +{result.takeoffCg.toFixed(2)}
              </td>
              <td className="py-2.5 px-3 text-right text-[#263746]">
                {result.takeoffMoment.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Operational Fuel Burn Controls for Ramp vs Takeoff vs Landing */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3">
        <div>
          <label className="block text-[11px] text-[#64748B] mb-1" htmlFor="taxi-burn-input">
            Taxi / Run-Up Fuel Burn (lbs)
          </label>
          <input
            id="taxi-burn-input"
            type="number"
            min={0}
            max={36}
            step={1}
            value={ops.taxiBurnLbs}
            onChange={(e) =>
              onChangeOps({
                ...ops,
                taxiBurnLbs: Math.max(0, Number(e.target.value) || 0),
              })
            }
            className="w-full bg-[#FFFFFF] border border-[#CBD5E1] focus:border-[#FF7900] focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-[#263746]"
          />
        </div>
        <div>
          <label className="block text-[11px] text-[#64748B] mb-1" htmlFor="trip-burn-input">
            Estimated Trip Fuel Burn (lbs)
          </label>
          <input
            id="trip-burn-input"
            type="number"
            min={0}
            max={330}
            step={6}
            value={ops.tripBurnLbs}
            onChange={(e) =>
              onChangeOps({
                ...ops,
                tripBurnLbs: Math.max(0, Number(e.target.value) || 0),
              })
            }
            className="w-full bg-[#FFFFFF] border border-[#CBD5E1] focus:border-[#FF7900] focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-[#263746]"
          />
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => onChangeOps({ ...ops, gearRetracted: !ops.gearRetracted })}
            className={`w-full px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              ops.gearRetracted
                ? 'bg-[#FF7900] text-[#FFFFFF] border-[#FF7900] font-semibold'
                : 'bg-[#FFFFFF] text-[#263746] border-[#CBD5E1] hover:border-[#FFA64D]'
            }`}
          >
            {ops.gearRetracted
              ? 'Gear: Retracted (+2,456 in.-lbs)'
              : 'Gear: Extended (Takeoff / Landing)'}
          </button>
        </div>
      </div>

      {/* Weight & Balance Summary Grid (Section 9) */}
      <div>
        <h3 className="text-xs font-semibold text-[#263746] mb-2.5">
          Weight and Balance Summary
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {summaryItems.map((item) => (
            <div
              key={item.label}
              className={`border rounded-xl p-2.5 ${
                item.highlight
                  ? 'bg-[#FFF4E8]/70 border-[#FFA64D]/60'
                  : 'bg-[#F8FAFC] border-[#E9EDF0]'
              }`}
            >
              <p className="text-[11px] text-[#64748B] truncate">{item.label}</p>
              <p
                className={`text-xs sm:text-sm font-mono font-semibold mt-0.5 ${
                  item.negative
                    ? 'text-red-600'
                    : item.highlight
                      ? 'text-[#FF7900]'
                      : 'text-[#263746]'
                }`}
              >
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

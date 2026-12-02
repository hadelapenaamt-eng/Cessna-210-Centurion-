import React from 'react';
import {
  EnvelopeStatus,
  StationWeights,
  WeightBalanceResult,
} from '../data/cessna210Specs';

interface AircraftSideView2DProps {
  result: WeightBalanceResult;
  weights: StationWeights;
  gearRetracted: boolean;
  registration: string;
}

// Map station inches (-35" nose to +305" tail) onto SVG X coordinates (40 to 600)
const SVG_DATUM_X = 115; // Station 0.0" (front face of firewall)
const PX_PER_INCH = 1.56;

function stX(stationInches: number): number {
  return SVG_DATUM_X + stationInches * PX_PER_INCH;
}

export const AircraftSideView2D: React.FC<AircraftSideView2DProps> = ({
  result,
  weights,
  gearRetracted,
  registration,
}) => {
  const pivotX = stX(60.0); // Main landing gear ground contact / axle station
  const pivotY = 205; // Ground line Y

  const statusColor =
    result.envelopeStatus === 'OUTSIDE_LIMITS'
      ? '#DC2626'
      : result.envelopeStatus === 'APPROACHING_LIMITS'
        ? '#FF7900'
        : '#16A34A';

  const fwdX = stX(result.forwardCgLimit);
  const aftX = stX(result.aftCgLimit);
  const cgX = Math.max(stX(-20), Math.min(stX(130), stX(result.takeoffCg)));

  const attitudeLabel =
    result.attitudeCondition === 'TAIL_DOWN'
      ? 'TAIL-DOWN / NOSE-UP'
      : result.attitudeCondition === 'NOSE_DOWN'
        ? 'NOSE-DOWN / TAIL-UP'
        : 'BALANCED ATTITUDE';

  const statusText =
    result.envelopeStatus === 'OUTSIDE_LIMITS'
      ? 'OUTSIDE APPROVED LIMITS'
      : result.envelopeStatus === 'APPROACHING_LIMITS'
        ? 'APPROACHING LIMITS'
        : 'WITHIN APPROVED LIMITS';

  return (
    <div className="bg-[#FFFFFF] border border-[#E9EDF0] rounded-2xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(38,55,70,0.05)] space-y-4 h-full flex flex-col justify-between">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#263746]">
            2D Side Profile &amp; Attitude Synchronizer
          </h2>
          <p className="text-xs text-[#64748B]">
            Datum 0.0&quot; at firewall · Nose left, tail right · Synchronized 1:1 with 3D model
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <span
            className="inline-flex items-center gap-1.5 font-semibold"
            style={{ color: statusColor }}
          >
            <span
              className="w-2 h-2 rounded-xs inline-block"
              style={{ backgroundColor: statusColor }}
            />
            {attitudeLabel} ({result.attitudeAngleDeg > 0 ? `+${result.attitudeAngleDeg.toFixed(1)}` : result.attitudeAngleDeg.toFixed(1)}°)
          </span>
        </div>
      </div>

      {/* Engineering 2D SVG Profile */}
      <div className="relative bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl overflow-hidden">
        <svg
          viewBox="0 0 640 245"
          className="w-full h-auto block"
          role="img"
          aria-label={`1960 Cessna 210 side profile showing ${attitudeLabel} at ${result.attitudeAngleDeg.toFixed(1)} degrees`}
        >
          {/* Subtle Engineering Grid */}
          <defs>
            <pattern id="engGrid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="0.8"
              />
            </pattern>
          </defs>
          <rect width="640" height="245" fill="url(#engGrid)" />

          {/* Runway / Hangar Apron Ground Line */}
          <line
            x1="20"
            y1={pivotY}
            x2="620"
            y2={pivotY}
            stroke="#94A3B8"
            strokeWidth="1.5"
          />
          <text x="26" y={pivotY + 15} fill="#64748B" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
            GROUND REFERENCE
          </text>

          {/* Firewall Datum Vertical Line */}
          <line
            x1={stX(0)}
            y1="26"
            x2={stX(0)}
            y2={pivotY + 20}
            stroke="#FF7900"
            strokeWidth="1.2"
            strokeDasharray="4 3"
            opacity="0.85"
          />
          <text
            x={stX(0)}
            y="20"
            textAnchor="middle"
            fill="#FF7900"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            DATUM 0.0&quot;
          </text>

          {/* Station Ticks along ground */}
          {[
            { st: 36, label: '+36" FRONT' },
            { st: 48, label: '+48" FUEL' },
            { st: 70, label: '+70" REAR' },
            { st: 95, label: '+95" BAG' },
          ].map((item) => (
            <g key={item.st}>
              <line
                x1={stX(item.st)}
                y1={pivotY - 4}
                x2={stX(item.st)}
                y2={pivotY + 5}
                stroke="#64748B"
                strokeWidth="1"
              />
              <text
                x={stX(item.st)}
                y={pivotY + 16}
                textAnchor="middle"
                fill="#64748B"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {item.label}
              </text>
            </g>
          ))}

          {/* Rotating Aircraft Group around Main Gear Pivot (pivotX, pivotY) */}
          <g
            style={{
              transform: `rotate(${result.attitudeAngleDeg}deg)`,
              transformOrigin: `${pivotX}px ${pivotY}px`,
              transition: 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {/* Landing Gear */}
            {!gearRetracted ? (
              <g>
                {/* Nose Gear (St -12.0", 72" wheelbase forward of St +60.0" mains) */}
                <line
                  x1={stX(-10)}
                  y1={164}
                  x2={stX(-12)}
                  y2={197}
                  stroke="#64748B"
                  strokeWidth="3"
                />
                <circle cx={stX(-12)} cy={197} r="8" fill="#263746" stroke="#64748B" strokeWidth="2.5" />
                <circle cx={stX(-12)} cy={197} r="3" fill="#FFFFFF" />

                {/* Main Gear */}
                <path
                  d={`M ${stX(54)} 162 Q ${stX(57)} 180 ${pivotX} ${pivotY - 10}`}
                  fill="none"
                  stroke="#475569"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <circle cx={pivotX} cy={pivotY - 10} r="10" fill="#263746" stroke="#64748B" strokeWidth="3" />
                <circle cx={pivotX} cy={pivotY - 10} r="4" fill="#FFFFFF" />
              </g>
            ) : (
              <g opacity="0.8">
                <text
                  x={pivotX}
                  y={180}
                  textAnchor="middle"
                  fill="#FF7900"
                  fontSize="9"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  GEAR RETRACTED (+2,456 IN-LBS)
                </text>
              </g>
            )}

            {/* Horizontal Stabilizer & Elevator */}
            <path
              d={`M ${stX(252)} 135 L ${stX(292)} 135 L ${stX(298)} 141 L ${stX(254)} 142 Z`}
              fill="#E2E8F0"
              stroke="#263746"
              strokeWidth="1.2"
            />

            {/* 1960 Swept Vertical Stabilizer & Rudder */}
            <path
              d={`M ${stX(244)} 135 L ${stX(296)} 135 L ${stX(310)} 74 L ${stX(282)} 74 L ${stX(244)} 124 Z`}
              fill="#FFFFFF"
              stroke="#263746"
              strokeWidth="1.3"
            />
            {/* Orange Fin Cap */}
            <path
              d={`M ${stX(282)} 74 L ${stX(310)} 74 L ${stX(307)} 84 L ${stX(277)} 84 Z`}
              fill="#FF7900"
            />

            {/* Main Fuselage Silhouette (1960 Cessna 210) */}
            <path
              d={`
                M ${stX(-26)} 142
                C ${stX(-24)} 128, ${stX(-12)} 122, ${stX(4)} 122
                L ${stX(24)} 102
                L ${stX(76)} 102
                L ${stX(104)} 120
                L ${stX(250)} 128
                L ${stX(298)} 136
                L ${stX(298)} 144
                L ${stX(108)} 162
                C ${stX(60)} 167, ${stX(10)} 167, ${stX(-22)} 156
                Z
              `}
              fill="#FFFFFF"
              stroke="#263746"
              strokeWidth="1.5"
            />

            {/* Classic 1960 Cessna Orange Speed Cheatline */}
            <path
              d={`M ${stX(-22)} 146 L ${stX(290)} 139 L ${stX(290)} 142 L ${stX(-21)} 151 Z`}
              fill="#FF7900"
            />
            <path
              d={`M ${stX(-20)} 153 L ${stX(106)} 160 L ${stX(250)} 146 L ${stX(290)} 143 L ${stX(106)} 162 L ${stX(-19)} 156 Z`}
              fill="#263746"
            />

            {/* Registration N-Number */}
            <text
              x={stX(165)}
              y={139}
              fill="#263746"
              fontSize="10"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {(registration || 'N7342E').toUpperCase()}
            </text>

            {/* Cabin Windows & Windshield */}
            <polygon
              points={`${stX(5)},122 ${stX(25)},105 ${stX(31)},105 ${stX(17)},123`}
              fill="#334155"
              stroke="#263746"
              strokeWidth="0.9"
            />
            <rect
              x={stX(27)}
              y="108"
              width={stX(51) - stX(27)}
              height="16"
              rx="2"
              fill="#334155"
              stroke="#263746"
              strokeWidth="0.9"
            />
            <rect
              x={stX(56)}
              y="109"
              width={stX(76) - stX(56)}
              height="15"
              rx="2"
              fill="#334155"
              stroke="#263746"
              strokeWidth="0.9"
            />

            {/* High-Wing Cross-Section & Diagonal Wing Strut (1960 Model 210) */}
            <path
              d={`M ${stX(26)} 101 Q ${stX(48)} 93 ${stX(84)} 102 L ${stX(26)} 104 Z`}
              fill="#E2E8F0"
              stroke="#263746"
              strokeWidth="1.3"
            />
            <line
              x1={stX(46)}
              y1="158"
              x2={stX(50)}
              y2="103"
              stroke="#475569"
              strokeWidth="2.8"
            />

            {/* McCauley Spinner & 2-Blade Propeller */}
            <path
              d={`M ${stX(-26)} 137 L ${stX(-36)} 144 L ${stX(-26)} 152 Z`}
              fill="#CBD5E1"
              stroke="#263746"
              strokeWidth="1.1"
            />
            <rect
              x={stX(-31)}
              y="106"
              width="3.5"
              height="76"
              rx="1.5"
              fill="#263746"
              stroke="#475569"
              strokeWidth="0.8"
            />
            <rect x={stX(-31)} y="106" width="3.5" height="8" fill="#FF7900" />
            <rect x={stX(-31)} y="174" width="3.5" height="8" fill="#FF7900" />

            {/* Live Station Payload Dots inside aircraft */}
            {weights.pilot + weights.frontPassenger > 0 && (
              <circle cx={stX(36)} cy="130" r="4.5" fill="#FF7900" opacity="0.95" />
            )}
            {weights.rearLeft + weights.rearRight > 0 && (
              <circle cx={stX(70)} cy="130" r="4.5" fill="#0284C7" opacity="0.95" />
            )}
            {weights.leftFuel + weights.rightFuel > 0 && (
              <rect x={stX(48) - 4} y="96" width="8" height="4" rx="1" fill="#EAB308" stroke="#263746" strokeWidth="0.5" />
            )}
            {weights.baggage > 0 && (
              <rect x={stX(95) - 4} y="128" width="8" height="8" rx="1" fill="#64748B" />
            )}

            {/* Approved CG Bracket Range along Fuselage */}
            <rect
              x={fwdX}
              y="168"
              width={Math.max(4, aftX - fwdX)}
              height="4"
              rx="1"
              fill="#16A34A"
              opacity="0.85"
            />

            {/* Live CG Diamond & Plumb Line */}
            <line
              x1={cgX}
              y1="92"
              x2={cgX}
              y2="180"
              stroke={statusColor}
              strokeWidth="1.6"
              strokeDasharray="3 2"
            />
            <polygon
              points={`${cgX},163 ${cgX + 6},170 ${cgX},177 ${cgX - 6},170`}
              fill={statusColor}
              stroke="#FFFFFF"
              strokeWidth="1.2"
            />
            <text
              x={cgX}
              y="87"
              textAnchor="middle"
              fill={statusColor}
              fontSize="9.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              CG +{result.takeoffCg.toFixed(2)}&quot;
            </text>
          </g>
        </svg>
      </div>

      {/* Aircraft Attitude Indicator + Instant Status Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
        <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3 flex items-center gap-3">
          {/* Artificial Horizon / Pitch Inclinometer Dial */}
          <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0">
            <circle cx="32" cy="32" r="29" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
            <clipPath id="horizonClip">
              <circle cx="32" cy="32" r="25" />
            </clipPath>
            <g clipPath="url(#horizonClip)">
              <g
                style={{
                  transform: `translateY(${result.attitudeAngleDeg * 1.15}px)`,
                  transition: 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                <rect x="0" y="-20" width="64" height="52" fill="#E0F2FE" />
                <rect x="0" y="32" width="64" height="52" fill="#F1E6D8" />
                <line x1="4" y1="32" x2="60" y2="32" stroke="#263746" strokeWidth="1.4" />
              </g>
            </g>
            {/* Fixed miniature aircraft symbol */}
            <path
              d="M 16 32 L 26 32 L 29 35 L 32 32 L 35 35 L 38 32 L 48 32"
              fill="none"
              stroke="#FF7900"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="32" cy="32" r="2" fill="#FF7900" />
          </svg>

          <div className="min-w-0">
            <p className="text-[11px] text-[#64748B]">Aircraft Attitude</p>
            <p className="text-sm font-semibold text-[#263746] truncate">{attitudeLabel}</p>
            <p className="text-xs font-mono font-semibold" style={{ color: statusColor }}>
              {result.attitudeAngleDeg > 0
                ? `+${result.attitudeAngleDeg.toFixed(1)}° Pitch`
                : `${result.attitudeAngleDeg.toFixed(1)}° Pitch`}
            </p>
          </div>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3">
          <p className="text-[11px] text-[#64748B]">Approved CG Envelope</p>
          <p className="text-sm font-mono font-semibold text-[#263746] mt-0.5">
            +{result.forwardCgLimit.toFixed(2)}&quot; to +{result.aftCgLimit.toFixed(2)}&quot;
          </p>
          <p className="text-xs font-mono text-[#64748B] mt-1">
            Current: <span className="text-[#263746] font-semibold">+{result.takeoffCg.toFixed(2)}&quot;</span>
          </p>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3">
          <p className="text-[11px] text-[#64748B]">Loading Envelope Status</p>
          <p className="text-sm font-semibold mt-0.5" style={{ color: statusColor }}>
            {statusText}
          </p>
          <p className="text-xs font-mono text-[#64748B] mt-1">
            {result.takeoffWeight.toFixed(0)} / {result.maxAllowableWeight.toLocaleString()} lbs
          </p>
        </div>
      </div>
    </div>
  );
};

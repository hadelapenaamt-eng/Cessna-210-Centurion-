import React, { useState } from 'react';
import { GripVertical, Minus, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  CESSNA_210_STATIONS,
  DRAGGABLE_WEIGHT_OBJECTS,
  DraggableWeightObject,
  StationCategory,
  StationDefinition,
  StationId,
  StationWeights,
  WeightBalanceResult,
} from '../data/cessna210Specs';

interface WeightLoadingPanelProps {
  weights: StationWeights;
  result: WeightBalanceResult;
  fuelWeightPerGallon: number;
  onUpdateStation: (id: StationId, valueLbs: number) => void;
  onAddStationWeight: (id: StationId, deltaLbs: number) => void;
  onResetWeights: () => void;
}

const CATEGORIES: StationCategory[] = ['FRONT CABIN', 'REAR CABIN', 'FUEL', 'BAGGAGE'];

export const WeightLoadingPanel: React.FC<WeightLoadingPanelProps> = ({
  weights,
  result,
  fuelWeightPerGallon,
  onUpdateStation,
  onAddStationWeight,
  onResetWeights,
}) => {
  const [draggingObj, setDraggingObj] = useState<DraggableWeightObject | null>(null);
  const [dragOverStation, setDragOverStation] = useState<StationId | null>(null);
  const [selectedObject, setSelectedObject] = useState<DraggableWeightObject | null>(null);

  const handleDragStart = (e: React.DragEvent, obj: DraggableWeightObject) => {
    setDraggingObj(obj);
    e.dataTransfer.setData('application/json', JSON.stringify(obj));
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleDragEnd = () => {
    setDraggingObj(null);
    setDragOverStation(null);
  };

  const handleDrop = (e: React.DragEvent, stationId: StationId) => {
    e.preventDefault();
    setDragOverStation(null);
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (raw) {
        const parsed = JSON.parse(raw) as DraggableWeightObject;
        onAddStationWeight(stationId, parsed.weightLbs);
        return;
      }
    } catch {
      // Fallback to state ref
    }
    if (draggingObj) {
      onAddStationWeight(stationId, draggingObj.weightLbs);
    }
  };

  const renderStationCard = (station: StationDefinition) => {
    const row = result.stationRows.find((r) => r.id === station.id);
    const weight = weights[station.id] || 0;
    const moment = row?.moment ?? weight * station.arm;
    const isDragOver = dragOverStation === station.id;
    const limitExceeded = Boolean(row?.limitExceeded);
    const pct = Math.min(100, (weight / station.sliderMax) * 100);

    return (
      <div
        key={station.id}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          if (dragOverStation !== station.id) setDragOverStation(station.id);
        }}
        onDragLeave={() => {
          if (dragOverStation === station.id) setDragOverStation(null);
        }}
        onDrop={(e) => handleDrop(e, station.id)}
        onClick={() => {
          if (selectedObject) {
            onAddStationWeight(station.id, selectedObject.weightLbs);
          }
        }}
        className={`rounded-xl border p-3.5 transition-all ${
          isDragOver
            ? 'bg-[#FFF4E8] border-[#FF7900] shadow-xs'
            : limitExceeded
              ? 'bg-[#FEF2F2] border-red-300'
              : selectedObject
                ? 'bg-[#FFF4E8] border-[#FFA64D] hover:border-[#FF7900] cursor-pointer'
                : weight > 0
                  ? 'bg-[#FFF4E8]/60 border-[#FFA64D]/70'
                  : 'bg-[#F8FAFC] border-[#E9EDF0]'
        }`}
      >
        <div className="flex items-start justify-between gap-2 mb-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-semibold text-[#263746] truncate">{station.label}</h4>
            </div>
            <p className="text-[11px] font-mono text-[#64748B]">
              Arm +{station.arm.toFixed(1)}&quot; · Moment {moment.toLocaleString('en-US', { maximumFractionDigits: 0 })} in.-lbs
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUpdateStation(station.id, 0);
            }}
            title="Clear station weight"
            aria-label={`Clear ${station.label} weight`}
            className="p-1.5 text-[#64748B] hover:text-[#FF7900] hover:bg-[#FFFFFF] rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Weight Numeric Input + Plus/Minus Controls */}
        <div className="flex items-center gap-1.5 mb-2.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => onAddStationWeight(station.id, -10)}
            className="px-2 py-1.5 text-xs font-mono bg-[#FFFFFF] hover:bg-[#FFF4E8] border border-[#E9EDF0] hover:border-[#FFA64D] rounded-lg text-[#263746] transition-colors cursor-pointer shrink-0"
            aria-label={`Decrease ${station.label} by 10 lbs`}
          >
            -10
          </button>
          <button
            type="button"
            onClick={() => onAddStationWeight(station.id, -1)}
            className="p-1.5 bg-[#FFFFFF] hover:bg-[#FFF4E8] border border-[#E9EDF0] hover:border-[#FFA64D] rounded-lg text-[#263746] transition-colors cursor-pointer shrink-0"
            aria-label={`Decrease ${station.label} by 1 lb`}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <div className="relative flex-1 min-w-[82px]">
            <input
              type="number"
              min={0}
              max={600}
              step={1}
              value={Number(weight.toFixed(1))}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onUpdateStation(station.id, Number.isFinite(val) ? Math.max(0, val) : 0);
              }}
              aria-label={`${station.label} weight in pounds`}
              className="w-full bg-[#FFFFFF] border border-[#CBD5E1] focus:border-[#FF7900] focus:outline-none rounded-lg px-2.5 py-1.5 pr-9 text-sm font-mono font-semibold text-[#263746] text-right"
            />
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-[#64748B]">
              lbs
            </span>
          </div>

          <button
            type="button"
            onClick={() => onAddStationWeight(station.id, 1)}
            className="p-1.5 bg-[#FFFFFF] hover:bg-[#FFF4E8] border border-[#E9EDF0] hover:border-[#FFA64D] rounded-lg text-[#263746] transition-colors cursor-pointer shrink-0"
            aria-label={`Increase ${station.label} by 1 lb`}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onAddStationWeight(station.id, 10)}
            className="px-2 py-1.5 text-xs font-mono bg-[#FFFFFF] hover:bg-[#FFF4E8] border border-[#E9EDF0] hover:border-[#FFA64D] rounded-lg text-[#263746] transition-colors cursor-pointer shrink-0"
            aria-label={`Increase ${station.label} by 10 lbs`}
          >
            +10
          </button>
        </div>

        {/* Range Slider */}
        <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
          <input
            type="range"
            min={0}
            max={station.sliderMax}
            step={station.isFuel ? 3 : 1}
            value={Math.min(station.sliderMax, weight)}
            onChange={(e) => onUpdateStation(station.id, Number(e.target.value))}
            aria-label={`${station.label} slider`}
            className="w-full avi-slider"
          />
          <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
            <span>
              {station.isFuel
                ? `${(weight / fuelWeightPerGallon).toFixed(1)} gal (usable max 27.5 gal)`
                : station.description}
            </span>
            <span>{pct.toFixed(0)}%</span>
          </div>
        </div>

        {limitExceeded && row?.limitNote && (
          <p className="mt-2 text-xs font-medium text-red-600">
            Limit Exceeded: {row.limitNote}
          </p>
        )}

        {isDragOver && (
          <p className="mt-2 text-xs font-medium text-[#FF7900]">
            Drop to add +{draggingObj?.weightLbs} lbs to {station.label}
          </p>
        )}
      </div>
    );
  };

  return (
    <div id="loading-stations" className="bg-[#FFFFFF] border border-[#E9EDF0] rounded-2xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(38,55,70,0.05)] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#263746]">
            Weight Loading Stations
          </h2>
          <p className="text-xs text-[#64748B]">
            Drag and drop weight objects onto any station, click an object then click a station, or enter weights directly in lbs
          </p>
        </div>

        <button
          type="button"
          onClick={onResetWeights}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FF7900] hover:bg-[#E86D00] text-[#FFFFFF] rounded-lg shadow-2xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#FFFFFF]" />
          Reset All Stations
        </button>
      </div>

      {/* Draggable Weight Objects Palette */}
      <div className="bg-[#F8FAFC] border border-[#E9EDF0] rounded-xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#263746]">
            Drag-and-Drop Weight Objects
          </p>
          {selectedObject ? (
            <button
              type="button"
              onClick={() => setSelectedObject(null)}
              className="text-xs font-medium text-[#FF7900] hover:text-[#E86D00] cursor-pointer"
            >
              Tap-Load Active: {selectedObject.label} (+{selectedObject.weightLbs} lb) · Cancel
            </button>
          ) : (
            <p className="text-[11px] text-[#64748B]">
              Drag onto any station card below, or click to select for tap-loading
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {DRAGGABLE_WEIGHT_OBJECTS.map((obj) => {
            const isSelected = selectedObject?.id === obj.id;
            return (
              <button
                key={obj.id}
                type="button"
                draggable
                onDragStart={(e) => handleDragStart(e, obj)}
                onDragEnd={handleDragEnd}
                onClick={() => setSelectedObject(isSelected ? null : obj)}
                className={`group flex flex-col items-start text-left p-2.5 rounded-xl border transition-all cursor-grab active:cursor-grabbing ${
                  isSelected
                    ? 'bg-[#FFF4E8] border-[#FF7900] text-[#263746] shadow-2xs'
                    : 'bg-[#FFFFFF] border-[#E9EDF0] hover:border-[#FFA64D] text-[#263746]'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-1">
                  <span className="text-xs font-semibold truncate">{obj.label}</span>
                  <GripVertical className="w-3.5 h-3.5 text-[#64748B] group-hover:text-[#FF7900] shrink-0" />
                </div>
                <span className="text-[11px] font-mono text-[#FF7900] font-semibold">
                  +{obj.weightLbs} lbs
                </span>
                <span className="text-[10px] text-[#64748B] truncate w-full">{obj.subtitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Station Groups */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {CATEGORIES.map((category) => {
          const stations = CESSNA_210_STATIONS.filter((s) => s.category === category);
          const categoryLabel =
            category === 'FRONT CABIN'
              ? 'Front Cabin (+36.0 in.)'
              : category === 'REAR CABIN'
                ? 'Rear Cabin (+70.0 in.)'
                : category === 'FUEL'
                  ? 'Wing Fuel Tanks (+48.0 in.)'
                  : 'Baggage Compartment (+95.0 in.)';

          return (
            <div key={category} className="space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#E9EDF0] pb-1.5">
                <h3 className="text-xs font-semibold tracking-wide text-[#263746]">
                  {categoryLabel}
                </h3>
                <span className="text-[11px] font-mono text-[#64748B]">
                  {stations.length} {stations.length === 1 ? 'station' : 'stations'}
                </span>
              </div>
              <div className="space-y-3">{stations.map(renderStationCard)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

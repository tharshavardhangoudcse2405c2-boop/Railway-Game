import React, { useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  Camera,
  CheckCircle2,
  Compass,
  GitBranch,
  HelpCircle,
  Maximize2,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { KZJ_ROUTES } from '../data/indianRailwaysData';
import {
  InterlockingRoomState,
  OperatingMode,
  StationTier,
  WorldTrainState,
} from '../types/railway';

interface LiveTrackDiagramProps {
  interlocking: InterlockingRoomState;
  trains: WorldTrainState[];
  selectedTier: StationTier;
  operatingMode: OperatingMode;
  selectedTrainId: string | null;
  selectedPlatformId: string | null;
  selectedSignalId: string | null;
  platformAllocations: Record<string, string>;
  routeFeedback: {
    type: 'SUCCESS' | 'ERROR' | 'INFO';
    text: string;
    steps?: string[];
  } | null;
  show3dPreview: boolean;
  onToggle3dPreview: () => void;
  onSelectTrain: (trainId: string) => void;
  onSelectPlatform: (platformId: string) => void;
  onSelectSignal: (signalId: string) => void;
  onTogglePoint: (pointId: string) => void;
  onOneClickSignal: (train: WorldTrainState, routeId: string, platformId?: string) => void;
  onCancelRoute: (routeId: string) => void;
  onRequestRouteLock: (train: WorldTrainState, routeId: string, platformId?: string) => void;
  onRequestSignalClearance: (signalId: string) => void;
  onSetSignalDanger: (signalId: string) => void;
  onAuthorizeCallingOn: (routeId: string) => void;
  onRepairSignalFault: (signalId: string) => void;
  onRepairPointFault: (pointId: string) => void;
  onContactDriver: (train: WorldTrainState) => void;
}

const Y_UP_LOOP = 78;
const Y_UP_MAIN = 142;
const Y_DN_MAIN = 266;
const Y_DN_LOOP = 330;

const CIRCUIT_GEOMETRY: Record<
  string,
  { x1: number; y1: number; x2: number; y2: number; labelX: number; labelY: number; beginnerName: string }
> = {
  T_UP_APP: { x1: 28, y1: Y_UP_MAIN, x2: 205, y2: Y_UP_MAIN, labelX: 116, labelY: 122, beginnerName: 'West Exit Track' },
  T_DN_APP: { x1: 28, y1: Y_DN_MAIN, x2: 205, y2: Y_DN_MAIN, labelX: 116, labelY: 288, beginnerName: 'West Arrival Track' },
  T_THROAT_NW: { x1: 205, y1: Y_UP_MAIN, x2: 375, y2: Y_UP_MAIN, labelX: 290, labelY: 122, beginnerName: 'West Exit Switch' },
  T_THROAT_W: { x1: 205, y1: Y_DN_MAIN, x2: 375, y2: Y_DN_MAIN, labelX: 290, labelY: 288, beginnerName: 'West Entry Switch' },
  T_PF1: { x1: 375, y1: Y_UP_LOOP, x2: 745, y2: Y_UP_LOOP, labelX: 560, labelY: 56, beginnerName: 'Platform 1 Track' },
  T_PF2: { x1: 375, y1: Y_UP_MAIN, x2: 745, y2: Y_UP_MAIN, labelX: 560, labelY: 122, beginnerName: 'Platform 2 Track' },
  T_PF3: { x1: 375, y1: Y_DN_MAIN, x2: 745, y2: Y_DN_MAIN, labelX: 560, labelY: 288, beginnerName: 'Platform 3 Track' },
  T_PF4: { x1: 375, y1: Y_DN_LOOP, x2: 745, y2: Y_DN_LOOP, labelX: 560, labelY: 352, beginnerName: 'Platform 4 Track' },
  T_THROAT_NE: { x1: 745, y1: Y_UP_MAIN, x2: 915, y2: Y_UP_MAIN, labelX: 830, labelY: 122, beginnerName: 'East Entry Switch' },
  T_THROAT_E: { x1: 745, y1: Y_DN_MAIN, x2: 915, y2: Y_DN_MAIN, labelX: 830, labelY: 288, beginnerName: 'East Exit Switch' },
  T_UP_DEP: { x1: 915, y1: Y_UP_MAIN, x2: 1092, y2: Y_UP_MAIN, labelX: 1004, labelY: 122, beginnerName: 'East Arrival Track' },
  T_DN_DEP: { x1: 915, y1: Y_DN_MAIN, x2: 1092, y2: Y_DN_MAIN, labelX: 1004, labelY: 288, beginnerName: 'East Exit Track' },
};

const SIGNAL_POSITIONS: Record<
  string,
  { x: number; y: number; dir: 'RIGHT' | 'LEFT'; beginnerShort: string }
> = {
  S1: { x: 196, y: Y_DN_MAIN + 26, dir: 'RIGHT', beginnerShort: 'Home Signal' },
  S2: { x: 924, y: Y_UP_MAIN - 26, dir: 'LEFT', beginnerShort: 'Home Signal' },
  S3: { x: 732, y: Y_DN_MAIN + 26, dir: 'RIGHT', beginnerShort: 'PF 3 Signal' },
  S4: { x: 732, y: Y_DN_LOOP + 26, dir: 'RIGHT', beginnerShort: 'PF 4 Signal' },
  S5: { x: 388, y: Y_UP_MAIN - 26, dir: 'LEFT', beginnerShort: 'PF 2 Signal' },
  S6: { x: 388, y: Y_UP_LOOP - 26, dir: 'LEFT', beginnerShort: 'PF 1 Signal' },
  SH1: { x: 344, y: Y_DN_LOOP + 24, dir: 'RIGHT', beginnerShort: 'Yard Signal' },
  SH2: { x: 776, y: Y_UP_LOOP - 24, dir: 'LEFT', beginnerShort: 'Yard Signal' },
};

const POINT_POSITIONS: Record<
  string,
  { x: number; y: number; divergeX: number; divergeY: number; beginnerShort: string }
> = {
  P101: { x: 285, y: Y_UP_MAIN, divergeX: 375, divergeY: Y_UP_LOOP, beginnerShort: 'West Switch' },
  P102: { x: 285, y: Y_DN_MAIN, divergeX: 375, divergeY: Y_DN_LOOP, beginnerShort: 'West Switch' },
  P103: { x: 835, y: Y_DN_MAIN, divergeX: 745, divergeY: Y_DN_LOOP, beginnerShort: 'East Switch' },
  P104: { x: 835, y: Y_UP_MAIN, divergeX: 745, divergeY: Y_UP_LOOP, beginnerShort: 'East Switch' },
};

const BEGINNER_GLOSSARY = [
  {
    term: 'Give Entry Signal',
    desc: 'Click one button to automatically check the track, line up the switches, and turn the Home Signal green or yellow so an arriving train can enter.',
  },
  {
    term: 'Send Train',
    desc: 'When a train at a platform is ready to leave, click Send Train to check the exit track and turn the Departure Signal green.',
  },
  {
    term: 'Home Signal & Platform Signals',
    desc: 'Home Signals guard the entrance to the station. Platform Signals let stopped trains depart onto the main line.',
  },
  {
    term: 'Side Loop Platforms (PF 1 & 4)',
    desc: 'Use Platforms 1 and 4 to park slower freight or passenger trains so fast Vande Bharat or Express trains can pass smoothly on Platforms 2 and 3.',
  },
];

function computeTrainDiagramPos(train: WorldTrainState, stationKm: number) {
  const relKm = train.distanceKm - stationKm;
  const x = Math.max(48, Math.min(1072, 560 + relKm * 128));
  let y = train.direction === 'DOWN' ? Y_DN_MAIN : Y_UP_MAIN;

  if (train.lane === 'DOWN_LOOP') {
    if (x >= 375 && x <= 745) {
      y = Y_DN_LOOP;
    } else if (x > 285 && x < 375) {
      const t = (x - 285) / 90;
      y = Y_DN_MAIN + (Y_DN_LOOP - Y_DN_MAIN) * t;
    } else if (x > 745 && x < 835) {
      const t = 1 - (x - 745) / 90;
      y = Y_DN_MAIN + (Y_DN_LOOP - Y_DN_MAIN) * t;
    }
  } else if (train.lane === 'UP_LOOP') {
    if (x >= 375 && x <= 745) {
      y = Y_UP_LOOP;
    } else if (x > 285 && x < 375) {
      const t = (x - 285) / 90;
      y = Y_UP_MAIN + (Y_UP_LOOP - Y_UP_MAIN) * t;
    } else if (x > 745 && x < 835) {
      const t = 1 - (x - 745) / 90;
      y = Y_UP_MAIN + (Y_UP_LOOP - Y_UP_MAIN) * t;
    }
  }

  return { x, y, relKm };
}

export const LiveTrackDiagram: React.FC<LiveTrackDiagramProps> = ({
  interlocking,
  trains,
  selectedTier,
  operatingMode,
  selectedTrainId,
  selectedPlatformId,
  selectedSignalId,
  platformAllocations,
  routeFeedback,
  show3dPreview,
  onToggle3dPreview,
  onSelectTrain,
  onSelectPlatform,
  onSelectSignal,
  onTogglePoint,
  onOneClickSignal,
  onCancelRoute,
  onRequestRouteLock,
  onRequestSignalClearance,
  onSetSignalDanger,
  onAuthorizeCallingOn,
  onRepairSignalFault,
  onRepairPointFault,
  onContactDriver,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showGlossary, setShowGlossary] = useState(false);

  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const diagramTrains = useMemo(() => {
    return trains
      .filter((t) => Math.abs(t.distanceKm - selectedTier.km) <= 4.2)
      .sort((a, b) => a.priority - b.priority);
  }, [trains, selectedTier.km]);

  const selectedTrain = useMemo(
    () => trains.find((t) => t.id === selectedTrainId) || null,
    [trains, selectedTrainId]
  );

  const selectedSignal = useMemo(
    () => interlocking.signals.find((s) => s.id === selectedSignalId) || null,
    [interlocking.signals, selectedSignalId]
  );

  const faultedPoint = useMemo(
    () => interlocking.points.find((p) => p.faulted || p.detectionVerified === false) || null,
    [interlocking.points]
  );

  const lockedRoutesCount = useMemo(
    () => interlocking.signals.filter((s) => s.lockedRouteId || s.activeRouteId).length,
    [interlocking.signals]
  );

  const getCircuitVisual = (tcId: string) => {
    const tc = interlocking.circuits.find((c) => c.id === tcId);
    if (!tc) {
      return {
        stroke: '#10B981',
        statusText: operatingMode === 'BEGINNER' ? 'Free' : 'FREE',
        width: 5,
        dashed: false,
      };
    }
    if (tc.blockedForMaintenance) {
      return {
        stroke: '#64748B',
        statusText: operatingMode === 'BEGINNER' ? 'Closed' : 'BLOCKED',
        width: 6,
        dashed: true,
      };
    }
    if (tc.occupiedBy) {
      return {
        stroke: '#EF4444',
        statusText: operatingMode === 'BEGINNER' ? 'Track in Use' : 'OCC',
        width: 8,
        dashed: false,
      };
    }
    if (tc.lockedRouteId) {
      return {
        stroke: '#F59E0B',
        statusText: operatingMode === 'BEGINNER' ? 'Path Ready' : 'LOCKED',
        width: 7,
        dashed: false,
      };
    }
    return {
      stroke: '#10B981',
      statusText: operatingMode === 'BEGINNER' ? 'Free' : 'FREE',
      width: 5,
      dashed: false,
    };
  };

  const isSelectedAtPlatform = useMemo(() => {
    if (!selectedTrain) return false;
    return Math.abs(selectedTrain.distanceKm - selectedTier.km) <= 0.25;
  }, [selectedTrain, selectedTier.km]);

  const compatibleRoutesForSelected = useMemo(() => {
    if (!selectedTrain) return [];
    if (isSelectedAtPlatform) {
      const pf = platformAllocations[selectedTrain.id] || selectedTrain.assignedPlatform;
      if (pf === 'PF-1') return KZJ_ROUTES.filter((r) => r.id === 'R_UP_START_PF1');
      if (pf === 'PF-2') return KZJ_ROUTES.filter((r) => r.id === 'R_UP_START_PF2');
      if (pf === 'PF-4') return KZJ_ROUTES.filter((r) => r.id === 'R_DN_START_PF4');
      return KZJ_ROUTES.filter((r) => r.id === 'R_DN_START_PF3');
    }
    return KZJ_ROUTES.filter(
      (r) => r.direction === selectedTrain.direction && Boolean(r.platform) && !r.isShunt
    );
  }, [selectedTrain, isSelectedAtPlatform, platformAllocations]);

  // Primary route matching the selected train's assigned platform
  const primaryRouteForSelected = useMemo(() => {
    if (!selectedTrain || compatibleRoutesForSelected.length === 0) return null;
    const assignedPf = platformAllocations[selectedTrain.id] || selectedTrain.assignedPlatform;
    return (
      compatibleRoutesForSelected.find((r) => r.platform === assignedPf) ||
      compatibleRoutesForSelected[0]
    );
  }, [selectedTrain, compatibleRoutesForSelected, platformAllocations]);

  const lockedAwaitingSignals = useMemo(
    () => interlocking.signals.filter((s) => s.lockedRouteId && s.aspect === 'RED'),
    [interlocking.signals]
  );

  return (
    <div className="flex flex-col h-full bg-[#090E18] border border-slate-800/90 rounded-xl overflow-hidden">
      {/* Diagram Toolbar + Track Colour Legend */}
      <div className="px-4 py-2 bg-[#0E1523]/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-amber-400" />
            <span className="font-display text-base font-bold tracking-wide text-slate-50">
              {selectedTier.stationName} · Track Map
            </span>
          </div>

          <div className="hidden xl:flex items-center gap-3 text-[11px] font-medium text-slate-300 border-l border-slate-800 pl-3">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-emerald-500" />
              <span>Track Free</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-red-500" />
              <span>{operatingMode === 'BEGINNER' ? 'Track in Use' : 'Track Occupied'}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-amber-400" />
              <span>{operatingMode === 'BEGINNER' ? 'Train Path Ready' : 'Route Locked'}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-slate-500" />
              <span>Closed</span>
            </span>
          </div>
        </div>

        {/* Help, 3D Camera Toggle, Zoom/Pan */}
        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setShowGlossary((g) => !g)}
            className={`px-2.5 py-1.5 rounded-lg border font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              showGlossary
                ? 'bg-sky-600 border-sky-500 text-white'
                : 'bg-[#121B2D] border-slate-700 text-slate-200 hover:border-slate-500'
            }`}
            title="How to Play Guide"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">How to Play</span>
          </button>

          <button
            type="button"
            onClick={onToggle3dPreview}
            className={`px-2.5 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              show3dPreview
                ? 'bg-amber-500 border-amber-400 text-slate-950 font-semibold'
                : 'bg-[#121B2D] border-slate-700 text-slate-200 hover:border-slate-500'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{show3dPreview ? 'Hide 3D View' : '3D Station'}</span>
          </button>

          <div className="flex items-center bg-[#0A101B] border border-slate-700/80 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 rounded hover:bg-slate-800 text-slate-300"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-mono tabular-nums text-[11px] text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.1, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 rounded hover:bg-slate-800 text-slate-300"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="p-1.5 rounded hover:bg-slate-800 text-slate-300"
              title="Reset Map View"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Interactive SVG Canvas Area */}
      <div
        className="relative flex-1 min-h-[320px] overflow-hidden bg-[#060A12] cursor-grab active:cursor-grabbing select-none"
        onWheel={(e) => {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.1 : -0.1;
          setZoom((z) => Math.max(0.75, Math.min(2.1, Number((z + delta).toFixed(2)))));
        }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('[data-interactive="true"]')) return;
          dragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            origX: pan.x,
            origY: pan.y,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          setPan({
            x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
            y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
          });
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerLeave={() => {
          dragRef.current.active = false;
        }}
      >
        <div
          className="w-full h-full flex items-center justify-center transition-transform duration-75"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          <svg viewBox="0 0 1120 415" className="w-full h-full max-h-full">
            <defs>
              <pattern id="gridPattern" width="40" height="40" patternUnits="userSpaceOnUse">
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke="#131C2E"
                  strokeWidth="0.7"
                />
              </pattern>
            </defs>

            <rect width="1120" height="415" fill="url(#gridPattern)" />

            {/* Zone Dividers & Headers */}
            <line x1="205" y1="24" x2="205" y2="390" stroke="#1E293B" strokeDasharray="4 4" />
            <line x1="375" y1="24" x2="375" y2="390" stroke="#1E293B" strokeDasharray="4 4" />
            <line x1="745" y1="24" x2="745" y2="390" stroke="#1E293B" strokeDasharray="4 4" />
            <line x1="915" y1="24" x2="915" y2="390" stroke="#1E293B" strokeDasharray="4 4" />

            <text x="116" y="22" textAnchor="middle" fill="#64748B" fontSize="10" fontWeight="600">
              {operatingMode === 'BEGINNER' ? 'WEST APPROACH' : 'WEST BLOCK SECTION'}
            </text>
            <text x="290" y="22" textAnchor="middle" fill="#64748B" fontSize="10" fontWeight="600">
              {operatingMode === 'BEGINNER' ? 'WEST SWITCHES' : 'WEST POINTS & CROSSOVER'}
            </text>
            <text x="560" y="22" textAnchor="middle" fill="#94A3B8" fontSize="11" fontWeight="700">
              {selectedTier.stationName.toUpperCase()} PLATFORMS
            </text>
            <text x="830" y="22" textAnchor="middle" fill="#64748B" fontSize="10" fontWeight="600">
              {operatingMode === 'BEGINNER' ? 'EAST SWITCHES' : 'EAST POINTS & CROSSOVER'}
            </text>
            <text x="1004" y="22" textAnchor="middle" fill="#64748B" fontSize="10" fontWeight="600">
              {operatingMode === 'BEGINNER' ? 'EAST APPROACH' : 'EAST BLOCK SECTION'}
            </text>

            {/* Line Naming & Direction Indicators */}
            <text x="44" y="102" fill="#38BDF8" fontSize="10" fontWeight="600">
              {operatingMode === 'BEGINNER' ? '← TRAINS GOING WEST' : '← MAIN LINE 1 (UP LINE)'}
            </text>
            <text x="44" y="314" fill="#F59E0B" fontSize="10" fontWeight="600">
              {operatingMode === 'BEGINNER' ? 'TRAINS GOING EAST →' : 'MAIN LINE 2 (DOWN LINE) →'}
            </text>

            {/* Interactive Platform Structures */}
            {[
              {
                id: 'PF-1',
                y: 42,
                h: 24,
                label: operatingMode === 'BEGINNER' ? 'PLATFORM 1 (SIDE LOOP)' : 'PF-1 · UP LOOP',
              },
              {
                id: 'PF-2',
                y: 158,
                h: 28,
                label: operatingMode === 'BEGINNER' ? 'PLATFORM 2 (MAIN LINE)' : 'PF-2 · UP MAIN',
              },
              {
                id: 'PF-3',
                y: 218,
                h: 28,
                label: operatingMode === 'BEGINNER' ? 'PLATFORM 3 (MAIN LINE)' : 'PF-3 · DN MAIN',
              },
              {
                id: 'PF-4',
                y: 344,
                h: 24,
                label: operatingMode === 'BEGINNER' ? 'PLATFORM 4 (SIDE LOOP)' : 'PF-4 · DN LOOP',
              },
            ].map((pf) => {
              const isSel = selectedPlatformId === pf.id;
              return (
                <g
                  key={pf.id}
                  data-interactive="true"
                  onClick={() => onSelectPlatform(pf.id)}
                  className="cursor-pointer"
                >
                  <rect
                    x="390"
                    y={pf.y}
                    width="340"
                    height={pf.h}
                    rx="4"
                    fill={isSel ? '#1E3A5F' : '#162032'}
                    stroke={isSel ? '#38BDF8' : '#2D3A52'}
                    strokeWidth={isSel ? 2 : 1}
                  />
                  <text
                    x="560"
                    y={pf.y + pf.h / 2 + 4}
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {pf.label}
                  </text>
                </g>
              );
            })}

            {/* Crossover / Diverging Lead Tracks */}
            {Object.entries(POINT_POSITIONS).map(([ptId, pos]) => {
              const pt = interlocking.points.find((p) => p.id === ptId);
              const isRev = pt?.position === 'REVERSE';
              const isLocked = Boolean(pt?.lockedByRouteId);
              const isFaulted = Boolean(pt?.faulted || pt?.detectionVerified === false);
              const strokeColor = isFaulted
                ? '#EA580C'
                : isLocked
                ? '#F59E0B'
                : isRev
                ? '#10B981'
                : '#334155';
              return (
                <line
                  key={`lead-${ptId}`}
                  x1={pos.x}
                  y1={pos.y}
                  x2={pos.divergeX}
                  y2={pos.divergeY}
                  stroke={strokeColor}
                  strokeWidth={isRev || isLocked ? 6 : 3.5}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Track Circuits */}
            {Object.entries(CIRCUIT_GEOMETRY).map(([tcId, g]) => {
              const tc = interlocking.circuits.find((c) => c.id === tcId);
              const vis = getCircuitVisual(tcId);
              const titleLabel =
                operatingMode === 'BEGINNER' ? g.beginnerName : tc?.label || tcId;
              return (
                <g key={tcId}>
                  <line
                    x1={g.x1}
                    y1={g.y1}
                    x2={g.x2}
                    y2={g.y2}
                    stroke={vis.stroke}
                    strokeWidth={vis.width}
                    strokeDasharray={vis.dashed ? '9 6' : undefined}
                    strokeLinecap="round"
                  />
                  <text
                    x={g.labelX}
                    y={g.labelY}
                    textAnchor="middle"
                    fill={
                      tc?.blockedForMaintenance
                        ? '#94A3B8'
                        : tc?.occupiedBy
                        ? '#FCA5A5'
                        : tc?.lockedRouteId
                        ? '#FCD34D'
                        : '#94A3B8'
                    }
                    fontSize="9"
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {titleLabel} · {vis.statusText}
                  </text>
                </g>
              );
            })}

            {/* Interactive Track Switches / Points */}
            {interlocking.points.map((pt) => {
              const pos = POINT_POSITIONS[pt.id];
              if (!pos) return null;
              const isRev = pt.position === 'REVERSE';
              const isLocked = Boolean(pt.lockedByRouteId);
              const isFaulted = Boolean(pt.faulted || pt.detectionVerified === false);
              return (
                <g
                  key={pt.id}
                  data-interactive="true"
                  onClick={() => onTogglePoint(pt.id)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r="11.5"
                    fill="#0B1220"
                    stroke={
                      isFaulted ? '#EA580C' : isLocked ? '#F59E0B' : isRev ? '#38BDF8' : '#10B981'
                    }
                    strokeWidth="2.5"
                  />
                  <text
                    x={pos.x}
                    y={pos.y + 3.5}
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize="8.5"
                    fontWeight="bold"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {isFaulted ? '!' : isRev ? 'LOOP' : 'STR'}
                  </text>
                  <text
                    x={pos.x}
                    y={pos.y + (pos.y < 200 ? 22 : -16)}
                    textAnchor="middle"
                    fill={isFaulted ? '#FB923C' : '#CBD5E1'}
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {operatingMode === 'BEGINNER'
                      ? isFaulted
                        ? 'Needs Fix'
                        : pos.beginnerShort
                      : `${pt.id} ${isFaulted ? 'FAULT' : isRev ? '(DIV)' : '(STR)'}`}
                  </text>
                </g>
              );
            })}

            {/* Interactive Signals with Plain-English Names & Clear Colours */}
            {interlocking.signals.map((sig) => {
              const pos = SIGNAL_POSITIONS[sig.id];
              if (!pos) return null;
              const isSelected = selectedSignalId === sig.id;
              const awaitingClear = Boolean(
                sig.lockedRouteId && sig.aspect === 'RED' && !sig.faulted
              );
              const isShunt = sig.type === 'SHUNT';
              const aspectFill = sig.faulted
                ? '#EA580C'
                : sig.aspect === 'GREEN'
                ? '#10B981'
                : sig.aspect === 'RED'
                ? '#EF4444'
                : sig.aspect === 'CALLING_ON' || sig.aspect === 'SHUNT_PROCEED'
                ? '#38BDF8'
                : '#F59E0B';

              const shortText =
                operatingMode === 'BEGINNER'
                  ? sig.faulted
                    ? 'NEEDS FIX'
                    : sig.aspect === 'GREEN'
                    ? 'GREEN'
                    : sig.aspect === 'RED'
                    ? 'RED'
                    : sig.aspect === 'CALLING_ON'
                    ? 'SLOW'
                    : sig.aspect === 'SHUNT_PROCEED'
                    ? 'YARD'
                    : 'YELLOW'
                  : sig.faulted
                  ? 'FAULT'
                  : sig.aspect === 'DOUBLE_YELLOW'
                  ? 'DBL YEL'
                  : sig.aspect === 'CALLING_ON'
                  ? 'C-ON'
                  : sig.aspect === 'SHUNT_PROCEED'
                  ? 'SHUNT'
                  : awaitingClear
                  ? 'LOCKED·RED'
                  : sig.aspect;

              const sigLabel =
                operatingMode === 'BEGINNER'
                  ? `${pos.beginnerShort} · ${shortText}`
                  : `${sig.id} · ${shortText}`;

              return (
                <g
                  key={sig.id}
                  data-interactive="true"
                  onClick={() => onSelectSignal(sig.id)}
                  className="cursor-pointer"
                >
                  <rect
                    x={pos.x - 19}
                    y={pos.y - 12}
                    width={isShunt ? 30 : 38}
                    height="24"
                    rx="6"
                    fill="#0F172A"
                    stroke={isSelected ? '#38BDF8' : awaitingClear ? '#F59E0B' : '#475569'}
                    strokeWidth={isSelected || awaitingClear ? 2.2 : 1.2}
                  />
                  <circle cx={pos.x - 7} cy={pos.y} r="5.2" fill={aspectFill} />
                  {sig.aspect === 'DOUBLE_YELLOW' && (
                    <circle cx={pos.x + 7} cy={pos.y} r="5.2" fill="#F59E0B" />
                  )}
                  {sig.callingOnActive && (
                    <circle cx={pos.x + 7} cy={pos.y} r="3.8" fill="#FFFFFF" />
                  )}
                  {sig.aspect !== 'DOUBLE_YELLOW' && !sig.callingOnActive && !isShunt && (
                    <circle cx={pos.x + 7} cy={pos.y} r="3.5" fill="#1E293B" />
                  )}
                  <text
                    x={pos.x}
                    y={pos.y + 22}
                    textAnchor="middle"
                    fill={
                      sig.faulted
                        ? '#FB923C'
                        : sig.aspect === 'GREEN'
                        ? '#6EE7B7'
                        : sig.aspect === 'RED'
                        ? '#FCA5A5'
                        : '#FCD34D'
                    }
                    fontSize="8.8"
                    fontWeight="bold"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {sigLabel}
                  </text>
                </g>
              );
            })}

            {/* Live Moving AI Train Icons */}
            {diagramTrains.map((tr) => {
              const { x, y } = computeTrainDiagramPos(tr, selectedTier.km);
              const isSel = tr.id === selectedTrainId;
              const isDown = tr.direction === 'DOWN';
              const bodyColor =
                tr.priority === 1
                  ? '#E2E8F0'
                  : tr.category === 'Freight'
                  ? '#94A3B8'
                  : tr.category === 'MEMU' || tr.category === 'DEMU'
                  ? '#38BDF8'
                  : '#F59E0B';
              const statusColor =
                tr.status === 'SIGNAL_WAIT'
                  ? '#EF4444'
                  : tr.status === 'STATION_HALT' || tr.status === 'LOOP_HOLD_OVERTAKE'
                  ? '#F59E0B'
                  : '#10B981';
              const w = tr.category === 'Freight' ? 78 : 66;
              const xLeft = x - w / 2;

              return (
                <g
                  key={tr.id}
                  data-interactive="true"
                  onClick={() => onSelectTrain(tr.id)}
                  className="cursor-pointer"
                >
                  {isSel && (
                    <rect
                      x={xLeft - 5}
                      y={y - 16}
                      width={w + 10}
                      height="32"
                      rx="7"
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth="2"
                    />
                  )}
                  <rect
                    x={xLeft}
                    y={y - 11}
                    width={w}
                    height="22"
                    rx="4"
                    fill="#0F172A"
                    stroke={statusColor}
                    strokeWidth="2"
                  />
                  <rect
                    x={isDown ? xLeft + w - 12 : xLeft}
                    y={y - 11}
                    width="12"
                    height="22"
                    rx="3"
                    fill={bodyColor}
                  />
                  <text
                    x={isDown ? x - 5 : x + 5}
                    y={y + 3.5}
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize="10"
                    fontWeight="bold"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tr.trainNumber}
                  </text>
                  <text
                    x={x}
                    y={y - 17}
                    textAnchor="middle"
                    fill={statusColor}
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {isDown ? '→' : '←'}{' '}
                    {tr.speedKmh < 2
                      ? tr.status === 'SIGNAL_WAIT'
                        ? operatingMode === 'BEGINNER'
                          ? 'NEEDS SIGNAL'
                          : 'WAIT SIG'
                        : 'STOPPED'
                      : `${Math.round(tr.speedKmh)} km/h`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Top-Left Calm Summary & One-Click Repair Buttons */}
        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
          <div className="bg-[#0B1220]/90 border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono">
            {operatingMode === 'BEGINNER' ? 'Active Paths:' : 'Locked Routes:'}{' '}
            <strong className="text-amber-400">{lockedRoutesCount}</strong> · Trains Nearby:{' '}
            <strong className="text-emerald-400">{diagramTrains.length}</strong>
          </div>
          {selectedSignal?.faulted && (
            <button
              type="button"
              onClick={() => onRepairSignalFault(selectedSignal.id)}
              className="pointer-events-auto px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>{operatingMode === 'BEGINNER' ? 'Fix Signal' : `Repair ${selectedSignal.id}`}</span>
            </button>
          )}
          {faultedPoint && (
            <button
              type="button"
              onClick={() => onRepairPointFault(faultedPoint.id)}
              className="pointer-events-auto px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>
                {operatingMode === 'BEGINNER'
                  ? 'Fix Track Switch'
                  : `Repair Point ${faultedPoint.id}`}
              </span>
            </button>
          )}
        </div>

        {/* Friendly Guide Popover */}
        {showGlossary && (
          <div className="pointer-events-auto absolute top-3 right-3 w-80 bg-[#0D1525]/95 backdrop-blur-md border border-slate-700 rounded-xl p-3.5 shadow-2xl space-y-2 z-20 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
              <span className="font-bold text-slate-100">Easy Station Master Guide</span>
              <button
                type="button"
                onClick={() => setShowGlossary(false)}
                className="text-slate-400 hover:text-white text-xs"
              >
                Close
              </button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {BEGINNER_GLOSSARY.map((item) => (
                <div key={item.term}>
                  <div className="font-semibold text-amber-400">{item.term}</div>
                  <div className="text-[11px] text-slate-300 leading-snug">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Bar: Ultra-Simple One-Click in Beginner Mode, 2-Stage in Advanced Mode */}
      <div className="px-4 py-2.5 bg-[#0E1523] border-t border-slate-800 space-y-2">
        {operatingMode === 'BEGINNER' ? (
          /* RELAXING ONE-CLICK BEGINNER BAR */
          <div className="flex flex-wrap items-center justify-between gap-3">
            {selectedTrain ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-amber-400">
                    {selectedTrain.trainNumber}
                  </span>
                  <span className="text-slate-100 font-semibold">{selectedTrain.name}</span>
                  <span className="text-slate-400">
                    · To {selectedTrain.destinationName} ·{' '}
                    {(platformAllocations[selectedTrain.id] || selectedTrain.assignedPlatform).replace(
                      'PF-',
                      'Platform '
                    )}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {compatibleRoutesForSelected.map((rt) => {
                    const sig = interlocking.signals.find((s) => s.id === rt.signalId);
                    const isCleared = sig?.activeRouteId === rt.id && sig.aspect !== 'RED';
                    const isPrimary = primaryRouteForSelected?.id === rt.id;
                    const pfReadable = rt.platform
                      ? rt.platform.replace('PF-', 'Platform ')
                      : (platformAllocations[selectedTrain.id] || selectedTrain.assignedPlatform).replace(
                          'PF-',
                          'Platform '
                        );

                    return (
                      <React.Fragment key={rt.id}>
                        <button
                          type="button"
                          onClick={() => onOneClickSignal(selectedTrain, rt.id, rt.platform)}
                          className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                            isCleared
                              ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                              : isPrimary
                              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                              : 'bg-[#152035] border border-slate-700 hover:border-emerald-500 text-slate-100'
                          }`}
                        >
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>
                            {isSelectedAtPlatform
                              ? isCleared
                                ? `Departure Signal Green (${pfReadable})`
                                : `Send Train (${pfReadable})`
                              : isCleared
                              ? `Entry Signal Given (${pfReadable})`
                              : `Give Entry Signal (${pfReadable})`}
                          </span>
                        </button>

                        {isCleared && (
                          <button
                            type="button"
                            onClick={() => onCancelRoute(rt.id)}
                            className="px-2.5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                          >
                            Stop / Red
                          </button>
                        )}
                      </React.Fragment>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => onContactDriver(selectedTrain)}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <PhoneCall className="w-3.5 h-3.5 text-amber-400" />
                    <span>Contact Train Driver</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Click any train on the map to Give Entry Signal or Send Train.</span>
              </div>
            )}
          </div>
        ) : (
          /* ADVANCED MODE TWO-STAGE INTERLOCKING WORKFLOW BAR */
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {selectedTrain ? (
              <div className="flex flex-wrap items-center gap-2">
                <div className="text-xs mr-1">
                  <span className="text-slate-400">Train </span>
                  <strong className="text-amber-400 font-mono">{selectedTrain.trainNumber}</strong>{' '}
                  <span className="text-slate-100 font-semibold">{selectedTrain.name}</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {compatibleRoutesForSelected.map((rt) => {
                    const sig = interlocking.signals.find((s) => s.id === rt.signalId);
                    const isLocked = sig?.lockedRouteId === rt.id;
                    const isCleared = sig?.activeRouteId === rt.id;
                    const faulted = Boolean(sig?.faulted);
                    const pfName = rt.platform || rt.signalId;

                    return (
                      <React.Fragment key={rt.id}>
                        <button
                          type="button"
                          onClick={() => onRequestRouteLock(selectedTrain, rt.id, rt.platform)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                            isCleared
                              ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                              : isLocked
                              ? 'bg-amber-500/25 border border-amber-500 text-amber-200 hover:bg-amber-500/35'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold'
                          }`}
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                          <span>
                            {isLocked || isCleared
                              ? `Cancel Route (${pfName})`
                              : rt.platform
                              ? `Lock Route → ${pfName}`
                              : `Lock Departure (${pfName})`}
                          </span>
                        </button>

                        {isLocked && !isCleared && sig && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectSignal(sig.id);
                              onRequestSignalClearance(sig.id);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Clear {sig.name}</span>
                          </button>
                        )}

                        {isCleared && sig && (
                          <button
                            type="button"
                            onClick={() => onSetSignalDanger(sig.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                          >
                            Set {sig.id} to Danger
                          </button>
                        )}

                        {faulted && !isCleared && sig?.type === 'HOME' && (
                          <button
                            type="button"
                            onClick={() => onAuthorizeCallingOn(rt.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                          >
                            Calling-On ({pfName})
                          </button>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  Select any AI train to lock its route, then select its signal on the diagram to Request Signal Clearance.
                </span>
              </div>
            )}

            {lockedAwaitingSignals.length > 0 && (
              <div className="flex items-center gap-1.5">
                {lockedAwaitingSignals.slice(0, 2).map((sig) => (
                  <button
                    key={sig.id}
                    type="button"
                    onClick={() => onSelectSignal(sig.id)}
                    className="px-2.5 py-1 rounded-lg bg-sky-600/20 border border-sky-500/60 hover:bg-sky-600/35 text-sky-200 text-[11px] font-semibold"
                  >
                    Inspect {sig.id} (Route Locked)
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Friendly Feedback Banner */}
        {routeFeedback && (
          <div
            className={`px-3 py-2 rounded-lg border text-xs ${
              routeFeedback.type === 'ERROR'
                ? 'bg-red-950/60 border-red-700/80 text-red-100'
                : routeFeedback.type === 'SUCCESS'
                ? 'bg-emerald-950/60 border-emerald-700/80 text-emerald-100'
                : 'bg-[#121926] border-slate-700 text-slate-200'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              {routeFeedback.type === 'ERROR' ? (
                <AlertOctagon className="w-4 h-4 text-red-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>{routeFeedback.text}</span>
            </div>
            {routeFeedback.steps && routeFeedback.steps.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-emerald-200/90 font-mono">
                {routeFeedback.steps.map((st, i) => (
                  <span key={i}>✓ {st}</span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

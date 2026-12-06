import React, { useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  Camera,
  CheckCircle2,
  Compass,
  GitBranch,
  Maximize2,
  RotateCcw,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { KZJ_ROUTES } from '../data/indianRailwaysData';
import {
  InterlockingRoomState,
  StationTier,
  WorldTrainState,
} from '../types/railway';

interface LiveTrackDiagramProps {
  interlocking: InterlockingRoomState;
  trains: WorldTrainState[];
  selectedTier: StationTier;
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
  onRequestDirectRoute: (train: WorldTrainState, routeId: string, platformId?: string) => void;
  onAuthorizeCallingOn: (routeId: string) => void;
  onRepairSignalFault: (signalId: string) => void;
}

const Y_UP_LOOP = 78;
const Y_UP_MAIN = 142;
const Y_DN_MAIN = 266;
const Y_DN_LOOP = 330;

// Map a circuit ID to its geometric SVG coordinates inside viewBox 0..1120 x 0..410
const CIRCUIT_GEOMETRY: Record<
  string,
  { x1: number; y1: number; x2: number; y2: number; labelX: number; labelY: number }
> = {
  T_UP_APP: { x1: 28, y1: Y_UP_MAIN, x2: 205, y2: Y_UP_MAIN, labelX: 116, labelY: 122 },
  T_DN_APP: { x1: 28, y1: Y_DN_MAIN, x2: 205, y2: Y_DN_MAIN, labelX: 116, labelY: 288 },
  T_THROAT_NW: { x1: 205, y1: Y_UP_MAIN, x2: 375, y2: Y_UP_MAIN, labelX: 290, labelY: 122 },
  T_THROAT_W: { x1: 205, y1: Y_DN_MAIN, x2: 375, y2: Y_DN_MAIN, labelX: 290, labelY: 288 },
  T_PF1: { x1: 375, y1: Y_UP_LOOP, x2: 745, y2: Y_UP_LOOP, labelX: 560, labelY: 56 },
  T_PF2: { x1: 375, y1: Y_UP_MAIN, x2: 745, y2: Y_UP_MAIN, labelX: 560, labelY: 122 },
  T_PF3: { x1: 375, y1: Y_DN_MAIN, x2: 745, y2: Y_DN_MAIN, labelX: 560, labelY: 288 },
  T_PF4: { x1: 375, y1: Y_DN_LOOP, x2: 745, y2: Y_DN_LOOP, labelX: 560, labelY: 352 },
  T_THROAT_NE: { x1: 745, y1: Y_UP_MAIN, x2: 915, y2: Y_UP_MAIN, labelX: 830, labelY: 122 },
  T_THROAT_E: { x1: 745, y1: Y_DN_MAIN, x2: 915, y2: Y_DN_MAIN, labelX: 830, labelY: 288 },
  T_UP_DEP: { x1: 915, y1: Y_UP_MAIN, x2: 1092, y2: Y_UP_MAIN, labelX: 1004, labelY: 122 },
  T_DN_DEP: { x1: 915, y1: Y_DN_MAIN, x2: 1092, y2: Y_DN_MAIN, labelX: 1004, labelY: 288 },
};

const SIGNAL_POSITIONS: Record<string, { x: number; y: number; dir: 'RIGHT' | 'LEFT' }> = {
  S1: { x: 196, y: Y_DN_MAIN + 24, dir: 'RIGHT' },
  S2: { x: 924, y: Y_UP_MAIN - 24, dir: 'LEFT' },
  S3: { x: 734, y: Y_DN_MAIN + 24, dir: 'RIGHT' },
  S4: { x: 734, y: Y_DN_LOOP + 24, dir: 'RIGHT' },
  S5: { x: 386, y: Y_UP_MAIN - 24, dir: 'LEFT' },
  S6: { x: 386, y: Y_UP_LOOP - 24, dir: 'LEFT' },
};

const POINT_POSITIONS: Record<
  string,
  { x: number; y: number; divergeX: number; divergeY: number }
> = {
  P101: { x: 285, y: Y_UP_MAIN, divergeX: 375, divergeY: Y_UP_LOOP },
  P102: { x: 285, y: Y_DN_MAIN, divergeX: 375, divergeY: Y_DN_LOOP },
  P103: { x: 835, y: Y_DN_MAIN, divergeX: 745, divergeY: Y_DN_LOOP },
  P104: { x: 835, y: Y_UP_MAIN, divergeX: 745, divergeY: Y_UP_LOOP },
};

function computeTrainDiagramPos(train: WorldTrainState, stationKm: number) {
  const relKm = train.distanceKm - stationKm;
  // Map [-4.0 km .. +4.0 km] onto SVG x [48 .. 1072], station center at 560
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
  onRequestDirectRoute,
  onAuthorizeCallingOn,
  onRepairSignalFault,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Trains visible in the live diagram corridor window (-4.2 km to +4.2 km) plus approaching preview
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

  const activeRoutes = useMemo(
    () =>
      interlocking.signals
        .filter((s) => s.activeRouteId)
        .map((s) => KZJ_ROUTES.find((r) => r.id === s.activeRouteId))
        .filter(Boolean),
    [interlocking.signals]
  );

  const getCircuitVisual = (tcId: string) => {
    const tc = interlocking.circuits.find((c) => c.id === tcId);
    if (!tc) {
      return { stroke: '#10B981', statusText: 'FREE', width: 5, dashed: false };
    }
    if (tc.blockedForMaintenance) {
      return { stroke: '#64748B', statusText: 'UNAVAILABLE', width: 6, dashed: true };
    }
    if (tc.occupiedBy) {
      return { stroke: '#EF4444', statusText: `OCCUPIED (${tc.occupiedBy})`, width: 8, dashed: false };
    }
    if (tc.lockedRouteId) {
      return { stroke: '#F59E0B', statusText: 'RESERVED / LOCKED', width: 7, dashed: false };
    }
    return { stroke: '#10B981', statusText: 'AVAILABLE', width: 5, dashed: false };
  };

  const compatibleRoutesForSelected = useMemo(() => {
    if (!selectedTrain) return [];
    const relKm = selectedTrain.distanceKm - selectedTier.km;
    const isAtPlatform = Math.abs(relKm) <= 0.25;
    if (isAtPlatform) {
      const pf = platformAllocations[selectedTrain.id] || selectedTrain.assignedPlatform;
      if (pf === 'PF-1') return KZJ_ROUTES.filter((r) => r.id === 'R_UP_START_PF1');
      if (pf === 'PF-2') return KZJ_ROUTES.filter((r) => r.id === 'R_UP_START_PF2');
      if (pf === 'PF-4') return KZJ_ROUTES.filter((r) => r.id === 'R_DN_START_PF4');
      return KZJ_ROUTES.filter((r) => r.id === 'R_DN_START_PF3');
    }
    return KZJ_ROUTES.filter(
      (r) => r.direction === selectedTrain.direction && Boolean(r.platform)
    );
  }, [selectedTrain, selectedTier.km, platformAllocations]);

  return (
    <div className="flex flex-col h-full bg-[#090E18] border border-slate-800/90 rounded-xl overflow-hidden">
      {/* Diagram Toolbar + Track Colour System Legend */}
      <div className="px-4 py-2.5 bg-[#0E1523]/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-amber-400" />
            <span className="font-display text-base font-bold tracking-wide text-slate-50">
              {selectedTier.stationName} ({selectedTier.stationCode}) · Live Interlocking Track Diagram
            </span>
          </div>

          {/* Track Colour System with Explicit Text Labels */}
          <div className="hidden xl:flex items-center gap-3 text-[11px] font-medium text-slate-300 border-l border-slate-800 pl-4">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-emerald-500" />
              <span>Available</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-red-500" />
              <span>Occupied / Danger</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-amber-400" />
              <span>Reserved / Restricted</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-slate-500" />
              <span>Unavailable / Blocked</span>
            </span>
          </div>
        </div>

        {/* Zoom, Pan Reset, and 3D Camera Toggle */}
        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={onToggle3dPreview}
            className={`px-2.5 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 transition-colors ${
              show3dPreview
                ? 'bg-amber-500 border-amber-400 text-slate-950 font-semibold'
                : 'bg-[#121B2D] border-slate-700 text-slate-200 hover:border-slate-500'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{show3dPreview ? 'Hide 3D Station' : '3D Station View'}</span>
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
              title="Reset Pan & Zoom"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Interactive SVG Canvas Area */}
      <div
        className="relative flex-1 min-h-[340px] overflow-hidden bg-[#060A12] cursor-grab active:cursor-grabbing select-none"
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
          <svg viewBox="0 0 1120 410" className="w-full h-full max-h-full">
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

            <rect width="1120" height="410" fill="url(#gridPattern)" />

            {/* Zone Dividers & Block Section Headers */}
            <line x1="205" y1="24" x2="205" y2="386" stroke="#1E293B" strokeDasharray="4 4" />
            <line x1="375" y1="24" x2="375" y2="386" stroke="#1E293B" strokeDasharray="4 4" />
            <line x1="745" y1="24" x2="745" y2="386" stroke="#1E293B" strokeDasharray="4 4" />
            <line x1="915" y1="24" x2="915" y2="386" stroke="#1E293B" strokeDasharray="4 4" />

            <text x="116" y="24" textAnchor="middle" fill="#64748B" fontSize="10" fontWeight="600">
              WEST BLOCK SECTION
            </text>
            <text x="290" y="24" textAnchor="middle" fill="#64748B" fontSize="10" fontWeight="600">
              WEST THROAT / POINTS
            </text>
            <text x="560" y="24" textAnchor="middle" fill="#94A3B8" fontSize="11" fontWeight="700">
              {selectedTier.stationName.toUpperCase()} ({selectedTier.stationCode}) PLATFORMS & YARD
            </text>
            <text x="830" y="24" textAnchor="middle" fill="#64748B" fontSize="10" fontWeight="600">
              EAST THROAT / POINTS
            </text>
            <text x="1004" y="24" textAnchor="middle" fill="#64748B" fontSize="10" fontWeight="600">
              EAST ADVANCE BLOCK
            </text>

            {/* Direction Indicators */}
            <text x="48" y="106" fill="#38BDF8" fontSize="10" fontWeight="600">
              ← UP LINE (TOWARDS ORIGIN)
            </text>
            <text x="48" y="308" fill="#F59E0B" fontSize="10" fontWeight="600">
              DOWN LINE (ONWARD) →
            </text>

            {/* Interactive Platform Structures */}
            {[
              { id: 'PF-1', y: 42, h: 24, label: 'PLATFORM 1 (UP LOOP)' },
              { id: 'PF-2', y: 158, h: 28, label: 'PLATFORM 2 (UP MAIN)' },
              { id: 'PF-3', y: 218, h: 28, label: 'PLATFORM 3 (DN MAIN)' },
              { id: 'PF-4', y: 344, h: 24, label: 'PLATFORM 4 (DN LOOP)' },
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
              const strokeColor = isLocked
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
                    fill={tc?.blockedForMaintenance ? '#94A3B8' : tc?.occupiedBy ? '#FCA5A5' : '#94A3B8'}
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tc?.label || tcId} · {tc?.blockedForMaintenance ? 'BLOCKED' : tc?.occupiedBy ? 'OCCUPIED' : tc?.lockedRouteId ? 'LOCKED' : 'FREE'}
                  </text>
                </g>
              );
            })}

            {/* Interactive Railway Points (P101-P104) */}
            {interlocking.points.map((pt) => {
              const pos = POINT_POSITIONS[pt.id];
              if (!pos) return null;
              const isRev = pt.position === 'REVERSE';
              const isLocked = Boolean(pt.lockedByRouteId);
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
                    r="11"
                    fill="#0B1220"
                    stroke={isLocked ? '#F59E0B' : isRev ? '#38BDF8' : '#10B981'}
                    strokeWidth="2.5"
                  />
                  <text
                    x={pos.x}
                    y={pos.y + 3.5}
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize="9"
                    fontWeight="bold"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {isRev ? 'R' : 'N'}
                  </text>
                  <text
                    x={pos.x}
                    y={pos.y + (pos.y < 200 ? 22 : -16)}
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {pt.id} ({pt.position === 'REVERSE' ? 'DIV' : 'STR'})
                  </text>
                </g>
              );
            })}

            {/* Interactive Indian Railways Signals (S1-S6) */}
            {interlocking.signals.map((sig) => {
              const pos = SIGNAL_POSITIONS[sig.id];
              if (!pos) return null;
              const isSelected = selectedSignalId === sig.id;
              const aspectFill = sig.faulted
                ? '#EA580C'
                : sig.aspect === 'GREEN'
                ? '#10B981'
                : sig.aspect === 'RED'
                ? '#EF4444'
                : sig.aspect === 'CALLING_ON'
                ? '#38BDF8'
                : '#F59E0B';
              return (
                <g
                  key={sig.id}
                  data-interactive="true"
                  onClick={() => onSelectSignal(sig.id)}
                  className="cursor-pointer"
                >
                  {/* Signal Mast & Head */}
                  <rect
                    x={pos.x - 16}
                    y={pos.y - 12}
                    width="32"
                    height="24"
                    rx="6"
                    fill="#0F172A"
                    stroke={isSelected ? '#F59E0B' : '#475569'}
                    strokeWidth={isSelected ? 2 : 1.2}
                  />
                  <circle cx={pos.x - 5} cy={pos.y} r="5.5" fill={aspectFill} />
                  {sig.callingOnActive && (
                    <circle cx={pos.x + 8} cy={pos.y} r="3.5" fill="#FFFFFF" />
                  )}
                  <text
                    x={pos.x}
                    y={pos.y + 22}
                    textAnchor="middle"
                    fill={sig.faulted ? '#FB923C' : '#E2E8F0'}
                    fontSize="9"
                    fontWeight="bold"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {sig.id} · {sig.faulted ? 'FAULT' : sig.aspect === 'CALLING_ON' ? 'C-ON' : sig.aspect}
                  </text>
                </g>
              );
            })}

            {/* Live Moving AI Train Icons (Synchronized in Real Time) */}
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
                  {/* Train consist hull */}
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
                  {/* Locomotive directional nose cap */}
                  <rect
                    x={isDown ? xLeft + w - 12 : xLeft}
                    y={y - 11}
                    width="12"
                    height="22"
                    rx="3"
                    fill={bodyColor}
                  />
                  {/* Train number inside train body */}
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
                  {/* Speed & Status tag */}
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
                        ? 'WAIT SIG'
                        : 'HALTED'
                      : `${Math.round(tr.speedKmh)} km/h`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Floating Active Routes Pill Summary (top-left of diagram) */}
        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
          <div className="bg-[#0B1220]/90 border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono">
            Active Routes: <strong className="text-emerald-400">{activeRoutes.length}</strong> · Yard Trains:{' '}
            <strong className="text-amber-400">{diagramTrains.length}</strong>
          </div>
          {selectedSignal?.faulted && (
            <button
              type="button"
              onClick={() => onRepairSignalFault(selectedSignal.id)}
              className="pointer-events-auto px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Repair {selectedSignal.id} Fault</span>
            </button>
          )}
        </div>
      </div>

      {/* Direct Route Control Bar (Anchored below diagram — Click Train -> Choose Destination -> 8-Step Interlocking) */}
      <div className="px-4 py-3 bg-[#0E1523] border-t border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {selectedTrain ? (
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-xs">
                <span className="text-slate-400">Direct Route Control: </span>
                <strong className="text-amber-400 font-mono">
                  {selectedTrain.trainNumber}
                </strong>{' '}
                <span className="text-slate-100 font-semibold">{selectedTrain.name}</span>
                <span className="text-slate-400 ml-2 font-mono">
                  ({selectedTrain.direction} · {Math.abs(selectedTrain.distanceKm - selectedTier.km).toFixed(1)} km)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {compatibleRoutesForSelected.map((rt) => {
                  const sig = interlocking.signals.find((s) => s.id === rt.signalId);
                  const active = sig?.activeRouteId === rt.id;
                  const faulted = Boolean(sig?.faulted);
                  return (
                    <React.Fragment key={rt.id}>
                      <button
                        type="button"
                        onClick={() => onRequestDirectRoute(selectedTrain, rt.id, rt.platform)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                          active
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold'
                        }`}
                      >
                        <GitBranch className="w-3.5 h-3.5" />
                        <span>
                          {active
                            ? `Cancel ${rt.platform || rt.signalId} Route`
                            : rt.platform
                            ? `Set Route → ${rt.platform}`
                            : `Clear ${rt.signalId} Departure`}
                        </span>
                      </button>

                      {faulted && !active && sig?.type === 'HOME' && (
                        <button
                          type="button"
                          onClick={() => onAuthorizeCallingOn(rt.id)}
                          className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
                        >
                          Calling-On ({rt.platform})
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
                Click any moving AI train, platform, signal, or point directly on the Live Track Diagram to inspect and set routes.
              </span>
            </div>
          )}
        </div>

        {/* 8-Step Safety Verification Receipt or Error Explanation */}
        {routeFeedback && (
          <div
            className={`px-3.5 py-2 rounded-lg border text-xs ${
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
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-emerald-200/90 font-mono">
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

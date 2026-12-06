import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  GitBranch,
  Layers,
  Lock,
  Megaphone,
  PhoneCall,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrainFront,
  Wrench,
} from 'lucide-react';
import {
  KZJ_ROUTES,
  SCENARIOS,
  STATION_TIERS,
  TRAINS,
} from '../data/indianRailwaysData';
import { StationMasterOfficeScene } from '../three/StationMasterOfficeScene';
import {
  CareerProfile,
  InterlockingRoomState,
  OperatingMode,
  RadioChannel,
  RadioMessage,
  ScenarioDef,
  SignallingSystemType,
  StaffVoiceRole,
  StationCameraView,
  StationTier,
  TimeOfDay,
  WeatherMode,
  WorldTrainState,
} from '../types/railway';
import { getFriendlyCircuitName } from '../engine/worldTrafficEngine';
import { formatAspectLabel, getFriendlySignalName, SignalControlPanel } from './SignalControlPanel';
import { WalkieTalkieRadio } from './WalkieTalkieRadio';

export interface SharedViewProps {
  interlocking: InterlockingRoomState;
  trains: WorldTrainState[];
  selectedTier: StationTier;
  career: CareerProfile;
  simClockSeconds: number;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  cameraView: StationCameraView;
  operatingMode: OperatingMode;
  platformAllocations: Record<string, string>;
  selectedTrainId: string | null;
  selectedSignalId: string;
  lastValidationMessage: { type: 'SUCCESS' | 'ERROR' | 'INFO'; text: string } | null;
  radioMessages: RadioMessage[];
  overtakeLog: string[];
  activeScenario: ScenarioDef | null;
  scenarioCompleted: boolean;
  onChangeCameraView: (v: StationCameraView) => void;
  onSelectTrain: (trainId: string) => void;
  onSelectSignal: (signalId: string) => void;
  onJumpToDiagram: (trainId?: string) => void;
  onJumpToSignalControl: (signalId?: string) => void;
  onOpenWalkieTalkie: (trainId?: string) => void;
  onAllocatePlatform: (trainId: string, platformId: string) => void;
  onOneClickAuthorize: (routeId: string) => void;
  onLockRoute: (routeId: string) => void;
  onClearSignal: (signalId: string) => void;
  onSetSignalDanger: (signalId: string) => void;
  onCancelRoute: (routeId: string) => void;
  onTogglePoint: (pointId: string) => void;
  onRepairPointFault: (pointId: string) => void;
  onAuthorizeCallingOn: (routeId: string) => void;
  onRepairSignalFault: (signalId: string) => void;
  onToggleCircuitBlock: (circuitId: string) => void;
  onSetSignallingSystem: (sys: SignallingSystemType) => void;
  onPlayAnnouncement: (trainNumber: string, trainName: string, platform: string) => void;
  onSendRadio: (
    channel: RadioChannel,
    text: string,
    priority?: 'NORMAL' | 'URGENT',
    targetTrainNumber?: string,
    targetRole?: StaffVoiceRole
  ) => void;
  onSelectTier: (tier: StationTier) => void;
  onStartScenario: (scn: ScenarioDef) => void;
}

const PLATFORM_SPECS = [
  {
    id: 'PF-1',
    circuitId: 'T_PF1',
    beginnerTitle: 'Platform 1 · Side Loop Line (Up)',
    advancedTitle: 'PF-1 · Up Loop Line',
    dir: 'UP' as const,
    homeId: 'S2',
    starterId: 'S6',
    entryRouteId: 'R_UP_HOME_PF1',
    exitRouteId: 'R_UP_START_PF1',
  },
  {
    id: 'PF-2',
    circuitId: 'T_PF2',
    beginnerTitle: 'Platform 2 · Main Line 1 (Up)',
    advancedTitle: 'PF-2 · Up Main Line',
    dir: 'UP' as const,
    homeId: 'S2',
    starterId: 'S5',
    entryRouteId: 'R_UP_HOME_PF2',
    exitRouteId: 'R_UP_START_PF2',
  },
  {
    id: 'PF-3',
    circuitId: 'T_PF3',
    beginnerTitle: 'Platform 3 · Main Line 2 (Down)',
    advancedTitle: 'PF-3 · Down Main Line',
    dir: 'DOWN' as const,
    homeId: 'S1',
    starterId: 'S3',
    entryRouteId: 'R_DN_HOME_PF3',
    exitRouteId: 'R_DN_START_PF3',
  },
  {
    id: 'PF-4',
    circuitId: 'T_PF4',
    beginnerTitle: 'Platform 4 · Side Loop Line (Down)',
    advancedTitle: 'PF-4 · Down Loop Line',
    dir: 'DOWN' as const,
    homeId: 'S1',
    starterId: 'S4',
    entryRouteId: 'R_DN_HOME_PF4',
    exitRouteId: 'R_DN_START_PF4',
  },
];

export const LiveOperationsView: React.FC<SharedViewProps> = ({
  interlocking,
  trains,
  selectedTier,
  simClockSeconds,
  weather,
  timeOfDay,
  cameraView,
  operatingMode,
  onChangeCameraView,
  onJumpToDiagram,
  onJumpToSignalControl,
}) => {
  const isBeginner = operatingMode === 'BEGINNER';
  const approaching = trains.filter(
    (t) =>
      Math.abs(t.distanceKm - selectedTier.km) <= 20 &&
      Math.abs(t.distanceKm - selectedTier.km) > 0.25
  );
  const atPlatforms = interlocking.circuits.filter((c) => c.id.startsWith('T_PF') && c.occupiedBy);
  const departing = interlocking.trains.filter((t) => t.status === 'DEPARTING');
  const occupiedTracks = interlocking.circuits.filter((c) => c.occupiedBy);
  const availablePlatforms = interlocking.circuits.filter(
    (c) => c.id.startsWith('T_PF') && !c.occupiedBy && !c.blockedForMaintenance
  );
  const lockedRoutes = interlocking.signals.filter((s) => s.lockedRouteId || s.activeRouteId);
  const clearedSignals = interlocking.signals.filter((s) => s.aspect !== 'RED' && !s.faulted);
  const delayed = trains.filter((t) => t.delayMin > 0);

  const kpis = [
    { label: isBeginner ? 'Approaching Trains' : 'Approaching Trains (20 km)', value: String(approaching.length), tone: 'text-amber-400' },
    { label: 'Trains at Platforms', value: `${atPlatforms.length} / 4`, tone: 'text-sky-400' },
    { label: isBeginner ? 'Leaving Station' : 'Departing Yard', value: String(departing.length), tone: 'text-emerald-400' },
    {
      label: isBeginner ? 'Tracks in Use' : 'Occupied Track Circuits',
      value: `${occupiedTracks.length} / ${interlocking.circuits.length}`,
      tone: 'text-red-400',
    },
    { label: 'Free Platforms', value: `${availablePlatforms.length} Free`, tone: 'text-emerald-400' },
    {
      label: isBeginner ? 'Active Train Paths' : 'Locked Routes / Cleared Signals',
      value: isBeginner ? `${lockedRoutes.length} Ready · ${clearedSignals.length} Green` : `${lockedRoutes.length} Locked · ${clearedSignals.length} Clear`,
      tone: 'text-amber-300',
    },
    {
      label: isBeginner ? 'Delayed Trains' : 'Delayed Network Trains',
      value: String(delayed.length),
      tone: delayed.length > 0 ? 'text-orange-400' : 'text-emerald-400',
    },
    {
      label: isBeginner ? 'Safety & On-Time' : 'Station Safety & Punctuality',
      value: `${interlocking.safetyScore}% Safe · ${interlocking.punctualityScore}%`,
      tone: 'text-emerald-300',
    },
  ];

  return (
    <div className="space-y-4 h-full overflow-y-auto pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-50">
            Live Operations · {selectedTier.stationName} ({selectedTier.stationCode})
          </h2>
          <p className="text-xs text-slate-400">
            {isBeginner
              ? 'Live overview of trains around your station and 3D platform camera view.'
              : 'Real-time station traffic overview paired with live 3D Indian Railways platform observation.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onJumpToSignalControl()}
            className="px-3.5 py-2 rounded-lg bg-[#121B2D] border border-slate-700 hover:border-amber-500 text-slate-100 text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Signal Control</span>
          </button>
          <button
            type="button"
            onClick={() => onJumpToDiagram()}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <span>{isBeginner ? 'Open Track Map' : 'Open Track Diagram'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Dynamic 8-KPI Operations Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <div key={k.label} className="bg-[#0E1523] border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">{k.label}</div>
            <div className={`font-mono tabular-nums text-base sm:text-lg font-bold mt-1 ${k.tone}`}>
              {k.value}
            </div>
          </div>
        ))}
      </div>

      {/* Live 3D Indian Railway Station Viewport */}
      <div className="bg-[#0B111C] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-[#0F1624] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-200 flex items-center gap-2">
            <Eye className="w-4 h-4 text-sky-400" />
            <span>Live 3D Station & Platform Environment (OHE, Signals & AI Rakes)</span>
          </div>
          <div className="flex items-center gap-1">
            {(['DESK', 'WINDOW', 'PLATFORM', 'SIGNAL_YARD'] as StationCameraView[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onChangeCameraView(v)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap shrink-0 ${
                  cameraView === v
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {v.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
        <div className="relative h-[360px] w-full">
          <StationMasterOfficeScene
            interlocking={interlocking}
            selectedTier={selectedTier}
            simClockSeconds={simClockSeconds}
            viewFocus={cameraView}
            weather={weather}
            timeOfDay={timeOfDay}
          />
        </div>
      </div>
    </div>
  );
};

export const SignalControlView: React.FC<SharedViewProps> = ({
  interlocking,
  operatingMode,
  selectedSignalId,
  lastValidationMessage,
  onSelectSignal,
  onOneClickAuthorize,
  onLockRoute,
  onClearSignal,
  onSetSignalDanger,
  onCancelRoute,
  onAuthorizeCallingOn,
  onRepairSignalFault,
  onSetSignallingSystem,
}) => {
  const isBeginner = operatingMode === 'BEGINNER';

  return (
    <div className="space-y-4 h-full flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-50 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <span>
              {isBeginner
                ? 'Signals & Safety · 1-Click Signal Desk'
                : 'Signal Control & Interlocking Desk'}
            </span>
          </h2>
          <p className="text-xs text-slate-400">
            {isBeginner
              ? 'Select a signal and click Give Entry Signal or Send Train. Tracks and switches are checked automatically before turning green.'
              : 'Stage 1 locks routes and proves points while keeping signals at RED. Stage 2 explicitly clears each signal only if interlocking rules pass.'}
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#0E1523] border border-slate-700 rounded-lg p-1 text-xs shrink-0">
          <button
            type="button"
            onClick={() => onSetSignallingSystem('MACL_4_ASPECT')}
            className={`px-3 py-1 rounded-md font-medium whitespace-nowrap ${
              interlocking.signallingSystem === 'MACL_4_ASPECT'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300'
            }`}
          >
            {isBeginner ? 'Modern 4-Light' : '4-Aspect Colour Light'}
          </button>
          <button
            type="button"
            onClick={() => onSetSignallingSystem('ABSOLUTE_BLOCK')}
            className={`px-3 py-1 rounded-md font-medium whitespace-nowrap ${
              interlocking.signallingSystem === 'ABSOLUTE_BLOCK'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300'
            }`}
          >
            {isBeginner ? 'Classic 2-Light' : 'Absolute Block'}
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden">
        {/* Left Signal Selector List */}
        <div className="lg:col-span-5 overflow-y-auto space-y-2 pr-1">
          {interlocking.signals.map((sig) => {
            const isSel = sig.id === selectedSignalId;
            const awaitingClear = Boolean(sig.lockedRouteId && sig.aspect === 'RED' && !sig.faulted);
            const isCleared = sig.aspect !== 'RED' && !sig.faulted;
            const activeRt = KZJ_ROUTES.find(
              (r) => r.id === (sig.activeRouteId || sig.lockedRouteId)
            );
            const friendlyName = getFriendlySignalName(sig, operatingMode);
            const plainRole =
              sig.type === 'HOME'
                ? 'Station Entry Signal'
                : sig.type === 'STARTER'
                ? 'Platform Departure Signal'
                : 'Yard Signal';

            return (
              <button
                key={sig.id}
                type="button"
                onClick={() => onSelectSignal(sig.id)}
                className={`w-full text-left rounded-xl border p-3 transition-colors flex items-center justify-between gap-3 ${
                  isSel
                    ? 'bg-[#152035] border-amber-500'
                    : 'bg-[#0E1523] border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {!isBeginner && (
                      <span className="font-mono font-bold text-amber-400 text-xs">{sig.id}</span>
                    )}
                    <span className="text-sm font-semibold text-slate-100 truncate">
                      {friendlyName}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {isBeginner
                      ? `${plainRole}${
                          activeRt
                            ? ` · Path: ${activeRt.beginnerLabel || activeRt.label}`
                            : ' · No Train Path Set'
                        }`
                      : `${sig.locationLabel || sig.type}${
                          sig.lockedRouteId ? ` · Route: ${sig.lockedRouteId}` : ' · No Route Locked'
                        }`}
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <div
                    className={`font-mono text-xs font-bold ${
                      sig.faulted
                        ? 'text-orange-400'
                        : sig.aspect === 'GREEN'
                        ? 'text-emerald-400'
                        : sig.aspect === 'RED'
                        ? awaitingClear
                          ? 'text-amber-300'
                          : 'text-red-400'
                        : sig.aspect === 'CALLING_ON' || sig.aspect === 'SHUNT_PROCEED'
                        ? 'text-sky-300'
                        : 'text-amber-400'
                    }`}
                  >
                    {sig.faulted
                      ? isBeginner
                        ? 'NEEDS FIX'
                        : 'FAULTED'
                      : awaitingClear
                      ? isBeginner
                        ? 'PATH READY'
                        : 'LOCKED · RED'
                      : isBeginner
                      ? sig.aspect === 'GREEN'
                        ? 'GREEN'
                        : sig.aspect === 'RED'
                        ? 'RED'
                        : 'YELLOW'
                      : sig.aspect.replace(/_/g, ' ')}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {sig.faulted
                      ? isBeginner
                        ? 'Tap to Fix'
                        : 'S&T Required'
                      : isCleared
                      ? isBeginner
                        ? 'Signal Open'
                        : 'Cleared'
                      : awaitingClear
                      ? isBeginner
                        ? 'Ready'
                        : 'Ready to Clear'
                      : isBeginner
                      ? 'Stopped (Red)'
                      : 'At Danger'}
                  </div>
                </div>
              </button>
            );
          })}

          {/* Signal Aspect Legend */}
          <div className="bg-[#0B111C] border border-slate-800 rounded-xl p-3 space-y-1.5 text-[11px]">
            <div className="font-semibold text-slate-200">
              {isBeginner ? 'Simple Signal Light Guide' : 'Indian Railways Signal Aspect Rules'}
            </div>
            <div className="text-slate-400">
              <strong className="text-red-400">{isBeginner ? 'RED (Stop):' : 'RED (Danger):'}</strong>{' '}
              {isBeginner
                ? 'Trains must stop here. Default safe setting.'
                : 'Stop dead before signal. Default fail-safe state.'}
            </div>
            <div className="text-slate-400">
              <strong className="text-amber-400">YELLOW (Caution):</strong>{' '}
              {isBeginner
                ? 'Train can enter slowly (such as into a side loop platform).'
                : 'Proceed cautiously; next stop signal is RED (or diverging loop turnout).'}
            </div>
            {!isBeginner && (
              <div className="text-slate-400">
                <strong className="text-amber-300">DOUBLE YELLOW (Attention):</strong> 4-Aspect signal; next signal ahead is YELLOW.
              </div>
            )}
            <div className="text-slate-400">
              <strong className="text-emerald-400">GREEN (Clear to Go):</strong>{' '}
              {isBeginner
                ? 'Main track ahead is completely free and safe.'
                : 'Main line route locked and advance block section clear.'}
            </div>
          </div>
        </div>

        {/* Right Detailed Signal Control Panel */}
        <div className="lg:col-span-7 overflow-y-auto pr-1">
          <SignalControlPanel
            interlocking={interlocking}
            signalId={selectedSignalId}
            operatingMode={operatingMode}
            compact={false}
            lastValidationMessage={lastValidationMessage}
            onOneClickAuthorize={onOneClickAuthorize}
            onLockRoute={onLockRoute}
            onClearSignal={onClearSignal}
            onSetSignalDanger={onSetSignalDanger}
            onCancelRoute={onCancelRoute}
            onAuthorizeCallingOn={onAuthorizeCallingOn}
            onRepairSignalFault={onRepairSignalFault}
          />
        </div>
      </div>
    </div>
  );
};

export const PointControlView: React.FC<SharedViewProps> = ({
  interlocking,
  operatingMode,
  onTogglePoint,
  onRepairPointFault,
}) => {
  const isBeginner = operatingMode === 'BEGINNER';

  return (
    <div className="space-y-4 h-full overflow-y-auto pr-1">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-50 flex items-center gap-2">
          <GitBranch className="w-5 h-5 text-amber-400" />
          <span>{isBeginner ? 'Track Direction & Switches' : 'Point & Turnout Control Desk'}</span>
        </h2>
        <p className="text-xs text-slate-400">
          {isBeginner
            ? 'Send trains straight on the Main Line or turn them onto a Side Loop platform. Note: Give Entry Signal automatically sets these for you!'
            : 'Switch railway points between Straight (Normal) and Diverging (Reverse). Locked, occupied, or faulted points are fail-safe protected.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {interlocking.points.map((pt) => {
          const dep = interlocking.circuits.find((c) => c.id === pt.dependentTrackId);
          const isFaulted = Boolean(pt.faulted || pt.detectionVerified === false);
          const isLocked = Boolean(pt.lockedByRouteId);
          const isOccupied = Boolean(dep?.occupiedBy);
          const friendlyDep = getFriendlyCircuitName(pt.dependentTrackId, dep?.label || pt.dependentTrackId);

          return (
            <div
              key={pt.id}
              className={`rounded-xl border p-4 space-y-3 ${
                isFaulted
                  ? 'bg-orange-950/25 border-orange-700/80'
                  : 'bg-[#0E1523] border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  {!isBeginner && (
                    <div className="font-mono text-xs text-amber-400 font-bold">{pt.id}</div>
                  )}
                  <h3 className="font-display text-lg font-bold text-slate-50">
                    {isBeginner && pt.beginnerLabel ? pt.beginnerLabel : pt.name}
                  </h3>
                </div>
                <span
                  className={`font-mono text-xs font-bold ${
                    isFaulted ? 'text-orange-400' : 'text-emerald-400'
                  }`}
                >
                  {isFaulted
                    ? isBeginner
                      ? 'Needs Repair'
                      : 'DETECTION FAULT'
                    : isBeginner
                    ? 'Working Normally'
                    : 'PROVED · DETECTED'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 bg-[#090E18] border border-slate-800 rounded-lg p-3 text-xs">
                <div>
                  <div className="text-slate-400">
                    {isBeginner ? 'Current Direction' : 'Current Position'}
                  </div>
                  <div className="font-mono font-bold text-amber-300 mt-0.5">
                    {pt.position === 'NORMAL'
                      ? isBeginner
                        ? 'Straight (Main Line)'
                        : 'Straight (Normal · Main)'
                      : isBeginner
                      ? 'Turn to Loop Line'
                      : 'Diverging (Reverse · Loop)'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">
                    {isBeginner ? 'Safety Lock' : 'Route Lock Status'}
                  </div>
                  <div className="font-mono text-slate-100 mt-0.5 flex items-center gap-1">
                    {isLocked ? (
                      <>
                        <Lock className="w-3 h-3 text-amber-400" />
                        <span>
                          {isBeginner ? 'In Use (Protected)' : `Locked (${pt.lockedByRouteId})`}
                        </span>
                      </>
                    ) : (
                      <span>{isBeginner ? 'Ready to Switch' : 'Unlocked'}</span>
                    )}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-slate-400">
                    {isBeginner ? 'Track Section' : 'Dependent Track Circuit'}
                  </div>
                  <div className="font-mono text-slate-200 mt-0.5">
                    {isBeginner ? friendlyDep : dep?.label || pt.dependentTrackId} ·{' '}
                    {isOccupied ? (
                      <span className="text-red-400 font-bold">
                        {isBeginner ? `Track in Use by ${dep?.occupiedBy}` : `Occupied by ${dep?.occupiedBy}`}
                      </span>
                    ) : (
                      <span className="text-emerald-400">
                        {isBeginner ? 'Track Free' : 'Clear'}
                      </span>
                    )}
                  </div>
                </div>
                {isFaulted && pt.faultReason && (
                  <div className="col-span-2 text-orange-300 text-[11px]">
                    {isBeginner
                      ? 'This track switch cannot move until maintenance repairs it.'
                      : pt.faultReason}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {isFaulted && (
                  <button
                    type="button"
                    onClick={() => onRepairPointFault(pt.id)}
                    className="flex-1 py-2 px-3 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>
                      {isBeginner ? 'Fix Track Switch' : `Dispatch S&T Repair (${pt.id})`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={isLocked || isOccupied || isFaulted}
                  onClick={() => onTogglePoint(pt.id)}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    isLocked || isOccupied || isFaulted
                      ? 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
                      : 'bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-100'
                  }`}
                >
                  {isBeginner
                    ? `Change to ${
                        pt.position === 'NORMAL' ? 'Turn (Loop Line)' : 'Straight (Main Line)'
                      }`
                    : `Switch to ${
                        pt.position === 'NORMAL' ? 'Diverging (Reverse)' : 'Straight (Normal)'
                      }`}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const TrainManagementView: React.FC<SharedViewProps> = ({
  trains,
  selectedTier,
  operatingMode,
  selectedTrainId,
  platformAllocations,
  onSelectTrain,
  onAllocatePlatform,
  onOneClickAuthorize,
  onLockRoute,
  onJumpToDiagram,
  onOpenWalkieTalkie,
}) => {
  const isBeginner = operatingMode === 'BEGINNER';
  const [query, setQuery] = useState('');
  const [dirFilter, setDirFilter] = useState<'ALL' | 'DOWN' | 'UP'>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trains
      .filter((t) => (dirFilter === 'ALL' ? true : t.direction === dirFilter))
      .filter(
        (t) =>
          !q ||
          t.trainNumber.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
      )
      .sort(
        (a, b) =>
          Math.abs(a.distanceKm - selectedTier.km) - Math.abs(b.distanceKm - selectedTier.km)
      );
  }, [trains, dirFilter, query, selectedTier.km]);

  const activeTrain = trains.find((t) => t.id === selectedTrainId) || filtered[0] || null;

  const getArrivalRouteId = (tr: WorldTrainState) => {
    const pf = platformAllocations[tr.id] || tr.assignedPlatform;
    return tr.direction === 'DOWN'
      ? pf === 'PF-4'
        ? 'R_DN_HOME_PF4'
        : 'R_DN_HOME_PF3'
      : pf === 'PF-1'
      ? 'R_UP_HOME_PF1'
      : 'R_UP_HOME_PF2';
  };

  const getDepartureRouteId = (tr: WorldTrainState) => {
    const pf = platformAllocations[tr.id] || tr.assignedPlatform;
    return pf === 'PF-1'
      ? 'R_UP_START_PF1'
      : pf === 'PF-2'
      ? 'R_UP_START_PF2'
      : pf === 'PF-4'
      ? 'R_DN_START_PF4'
      : 'R_DN_START_PF3';
  };

  return (
    <div className="space-y-3 h-full flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-50">
            {isBeginner
              ? `Trains (${trains.length} Active Services)`
              : `Train Management (${trains.length} Unique AI Services)`}
          </h2>
          <p className="text-xs text-slate-400">
            {isBeginner
              ? 'Assign a platform, give an entry or departure signal in one click, or contact the Train Driver.'
              : 'Assign platforms, lock arrival/departure routes, or call Loco Pilots directly on VHF radio.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#0E1523] border border-slate-800 rounded-lg p-0.5 text-xs">
            {(['ALL', 'DOWN', 'UP'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDirFilter(d)}
                className={`px-2.5 py-1 rounded-md font-medium ${
                  dirFilter === d ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300'
                }`}
              >
                {isBeginner
                  ? d === 'ALL'
                    ? 'All'
                    : d === 'DOWN'
                    ? 'Eastbound'
                    : 'Westbound'
                  : d}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter train # or name..."
              className="bg-[#0E1523] border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100"
            />
          </div>
        </div>
      </div>

      {/* Selected Train Quick Dispatch Bar */}
      {activeTrain && (
        <div className="shrink-0 bg-[#0E1523] border border-slate-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-mono font-bold text-amber-400 mr-2">{activeTrain.trainNumber}</span>
            <span className="font-semibold text-slate-100">{activeTrain.name}</span>
            <span className="text-slate-400 ml-2">
              · {isBeginner ? `Driver ${activeTrain.locoPilotName}` : activeTrain.locoPilotName} ·{' '}
              {(platformAllocations[activeTrain.id] || activeTrain.assignedPlatform).replace(
                'PF-',
                'Platform '
              )}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(activeTrain.direction === 'DOWN' ? ['PF-3', 'PF-4'] : ['PF-2', 'PF-1']).map(
              (pfId) => (
                <button
                  key={pfId}
                  type="button"
                  onClick={() => onAllocatePlatform(activeTrain.id, pfId)}
                  className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap ${
                    (platformAllocations[activeTrain.id] || activeTrain.assignedPlatform) === pfId
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  {isBeginner ? pfId.replace('PF-', 'Platform ') : `Assign ${pfId}`}
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => {
                const rt = getArrivalRouteId(activeTrain);
                if (isBeginner) onOneClickAuthorize(rt);
                else onLockRoute(rt);
              }}
              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold whitespace-nowrap"
            >
              {isBeginner ? 'Give Entry Signal' : 'Lock Arrival Route'}
            </button>
            <button
              type="button"
              onClick={() => {
                const rt = getDepartureRouteId(activeTrain);
                if (isBeginner) onOneClickAuthorize(rt);
                else onLockRoute(rt);
              }}
              className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold whitespace-nowrap"
            >
              {isBeginner ? 'Send Train' : 'Lock Departure Route'}
            </button>
            <button
              type="button"
              onClick={() => onOpenWalkieTalkie(activeTrain.id)}
              className="px-2.5 py-1 rounded-lg bg-[#152035] border border-slate-700 hover:border-amber-500 text-slate-100 font-semibold whitespace-nowrap flex items-center gap-1"
            >
              <Radio className="w-3.5 h-3.5 text-amber-400" />
              <span>{isBeginner ? 'Contact Train Driver' : 'Call Crew'}</span>
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto border border-slate-800 rounded-xl bg-[#0B111C]">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 bg-[#101827] border-b border-slate-800 text-slate-400">
            <tr>
              <th className="py-2.5 px-3">Train</th>
              <th className="py-2.5 px-3">Type</th>
              <th className="py-2.5 px-3">Journey</th>
              <th className="py-2.5 px-3">Distance</th>
              <th className="py-2.5 px-3">Speed</th>
              <th className="py-2.5 px-3">Platform</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((tr) => {
              const dist = Math.abs(tr.distanceKm - selectedTier.km);
              const pf = platformAllocations[tr.id] || tr.assignedPlatform;
              return (
                <tr
                  key={tr.id}
                  onClick={() => onSelectTrain(tr.id)}
                  className={`border-b border-slate-800/60 cursor-pointer transition-colors ${
                    selectedTrainId === tr.id ? 'bg-amber-500/10' : 'hover:bg-[#111A2B]'
                  }`}
                >
                  <td className="py-2.5 px-3">
                    <div className="font-mono font-bold text-amber-400">
                      {tr.trainNumber} {!tr.isVerifiedRealData ? '(Sim)' : ''}
                    </div>
                    <div className="text-slate-100 font-medium">{tr.name}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">
                    {isBeginner ? tr.category : `${tr.category} (P${tr.priority})`}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-300">
                    {tr.originCode} → {tr.destinationCode}{' '}
                    {!isBeginner && `(${tr.direction})`}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-200">
                    {dist.toFixed(1)} km
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-300">
                    {Math.round(tr.speedKmh)} km/h
                  </td>
                  <td className="py-2.5 px-3 font-mono text-sky-300">
                    {isBeginner ? pf.replace('PF-', 'Platform ') : pf}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="text-slate-200 font-medium">
                      {tr.status.replace(/_/g, ' ')}
                    </span>
                    {tr.delayMin > 0 && (
                      <span className="text-amber-400 ml-1">(+{tr.delayMin}m)</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onJumpToDiagram(tr.id);
                      }}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-200 font-semibold whitespace-nowrap"
                    >
                      {isBeginner ? 'View Train' : 'Control on Diagram'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const PlatformManagementView: React.FC<SharedViewProps> = ({
  interlocking,
  trains,
  selectedTier,
  operatingMode,
  platformAllocations,
  onAllocatePlatform,
  onOneClickAuthorize,
  onLockRoute,
  onClearSignal,
  onJumpToSignalControl,
  onToggleCircuitBlock,
  onPlayAnnouncement,
}) => {
  const isBeginner = operatingMode === 'BEGINNER';
  const [selectedCandidateTrainId, setSelectedCandidateTrainId] = useState<string>('');
  const approaching = useMemo(
    () =>
      trains
        .filter((t) => Math.abs(t.distanceKm - selectedTier.km) <= 18)
        .sort(
          (a, b) =>
            Math.abs(a.distanceKm - selectedTier.km) - Math.abs(b.distanceKm - selectedTier.km)
        ),
    [trains, selectedTier.km]
  );

  return (
    <div className="space-y-4 h-full overflow-y-auto pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-50 flex items-center gap-2">
            <Layers className="w-5 h-5 text-sky-400" />
            <span>
              {isBeginner
                ? `Platforms · ${selectedTier.stationName}`
                : `Platform Management · ${selectedTier.stationName}`}
            </span>
          </h2>
          <p className="text-xs text-slate-400">
            {isBeginner
              ? 'Assign platforms to arriving trains, or give entry and departure signals in one click.'
              : 'Allocate platforms, lock entry/exit routes, and clear Home or Starter signals explicitly.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedCandidateTrainId || approaching[0]?.id || ''}
            onChange={(e) => setSelectedCandidateTrainId(e.target.value)}
            className="bg-[#0E1523] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100"
          >
            {approaching.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.trainNumber} — {tr.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PLATFORM_SPECS.map((pf) => {
          const tc = interlocking.circuits.find((c) => c.id === pf.circuitId);
          const occupantNum = tc?.occupiedBy || null;
          const occupantTrain = occupantNum
            ? trains.find((t) => t.trainNumber === occupantNum)
            : undefined;
          const blocked = Boolean(tc?.blockedForMaintenance);
          const nextArriving = approaching.find(
            (t) =>
              t.trainNumber !== occupantNum &&
              (platformAllocations[t.id] || t.assignedPlatform) === pf.id
          );
          const homeSig = interlocking.signals.find((s) => s.id === pf.homeId);
          const starterSig = interlocking.signals.find((s) => s.id === pf.starterId);
          const relevantSig = occupantNum ? starterSig : homeSig;
          const targetRouteId = occupantNum ? pf.exitRouteId : pf.entryRouteId;
          const isRouteLocked = relevantSig?.lockedRouteId === targetRouteId;
          const isSignalCleared = relevantSig?.activeRouteId === targetRouteId;

          const status = blocked
            ? isBeginner
              ? 'Closed'
              : 'UNAVAILABLE'
            : occupantNum
            ? isBeginner
              ? 'Track in Use'
              : 'OCCUPIED'
            : nextArriving
            ? isBeginner
              ? 'Train Coming'
              : 'RESERVED'
            : isBeginner
            ? 'Free'
            : 'AVAILABLE';
          const candidate =
            approaching.find((t) => t.id === selectedCandidateTrainId) || approaching[0];

          return (
            <div
              key={pf.id}
              className="bg-[#0E1523] border border-slate-800 rounded-xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-50">
                    {isBeginner ? pf.beginnerTitle : pf.advancedTitle}
                  </h3>
                  <div className="text-xs text-slate-400">
                    {isBeginner
                      ? `Departure Signal: ${formatAspectLabel(starterSig?.aspect || 'RED', operatingMode)}`
                      : `Starter: ${pf.starterId} (${formatAspectLabel(starterSig?.aspect || 'RED', 'ADVANCED')})`}
                  </div>
                </div>
                <span
                  className={`font-mono text-xs font-bold ${
                    blocked
                      ? 'text-slate-400'
                      : occupantNum
                      ? 'text-red-400'
                      : nextArriving
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                  }`}
                >
                  {status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs bg-[#090D16] border border-slate-800 rounded-lg p-3">
                <div>
                  <div className="text-slate-400">
                    {isBeginner ? 'Train at Platform' : 'Current Train'}
                  </div>
                  <div className="font-mono font-semibold text-slate-100 mt-0.5">
                    {occupantTrain
                      ? `${occupantTrain.trainNumber} · ${occupantTrain.name}`
                      : blocked
                      ? tc?.blockReason || 'Track Closed'
                      : isBeginner
                      ? 'Track Free'
                      : 'Clear'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Next Arriving</div>
                  <div className="font-mono font-semibold text-amber-400 mt-0.5">
                    {nextArriving
                      ? `${nextArriving.trainNumber} (${nextArriving.scheduledArrival})`
                      : 'None Assigned'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">
                    {isBeginner ? 'Arrival / Departure' : 'Expected Arr / Dep'}
                  </div>
                  <div className="font-mono tabular-nums text-slate-200 mt-0.5">
                    {occupantTrain
                      ? `${occupantTrain.scheduledArrival} / ${occupantTrain.scheduledDeparture}`
                      : nextArriving
                      ? `${nextArriving.scheduledArrival} / ${nextArriving.scheduledDeparture}`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">
                    {isBeginner ? 'Train Path' : 'Assigned Route'}
                  </div>
                  <div className="font-mono text-sky-300 mt-0.5">
                    {tc?.lockedRouteId
                      ? isBeginner
                        ? 'Train Path Ready'
                        : tc.lockedRouteId
                      : isBeginner
                      ? 'Not Set'
                      : 'None Locked'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {candidate && candidate.direction === pf.dir && !blocked && !occupantNum && (
                    <button
                      type="button"
                      onClick={() => onAllocatePlatform(candidate.id, pf.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold whitespace-nowrap"
                    >
                      Assign {candidate.trainNumber}
                    </button>
                  )}
                  {(occupantTrain || nextArriving) && (
                    <button
                      type="button"
                      onClick={() => {
                        const tr = occupantTrain || nextArriving!;
                        onPlayAnnouncement(tr.trainNumber, tr.name, pf.id);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs flex items-center gap-1 whitespace-nowrap"
                    >
                      <Megaphone className="w-3.5 h-3.5 text-amber-400" />
                      <span>Announce</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleCircuitBlock(pf.circuitId)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs whitespace-nowrap"
                  >
                    {blocked
                      ? isBeginner
                        ? 'Open Track'
                        : 'Clear Block'
                      : isBeginner
                      ? 'Close Track'
                      : 'Track Block'}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {isBeginner ? (
                    <button
                      type="button"
                      onClick={() => onOneClickAuthorize(targetRouteId)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                        isSignalCleared
                          ? 'bg-emerald-600/30 border border-emerald-500 text-emerald-200'
                          : occupantNum
                          ? 'bg-sky-600 hover:bg-sky-500 text-white'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      }`}
                    >
                      {isSignalCleared
                        ? 'Signal Green'
                        : occupantNum
                        ? 'Send Train'
                        : 'Give Entry Signal'}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onLockRoute(targetRouteId)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                          isRouteLocked
                            ? 'bg-amber-500/25 border border-amber-500 text-amber-200'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        }`}
                      >
                        {isRouteLocked
                          ? 'Route Locked'
                          : occupantNum
                          ? 'Lock Departure Route'
                          : 'Lock Arrival Route'}
                      </button>

                      {isRouteLocked && !isSignalCleared && relevantSig && (
                        <button
                          type="button"
                          onClick={() => onClearSignal(relevantSig.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap"
                        >
                          Clear {relevantSig.id}
                        </button>
                      )}
                    </>
                  )}

                  {relevantSig && (
                    <button
                      type="button"
                      onClick={() => onJumpToSignalControl(relevantSig.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold whitespace-nowrap"
                    >
                      {isBeginner ? 'Signal Details' : `Inspect ${relevantSig.id}`}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const TimetableView: React.FC<SharedViewProps> = () => {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TRAINS;
    return TRAINS.filter(
      (t) =>
        t.number.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="space-y-4 h-full flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-50 flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-400" />
            <span>24-Hour Indian Railways Master Timetable</span>
          </h2>
          <p className="text-xs text-slate-400">
            Verified Indian Railways train numbers & schedules (fictional freight & special extras marked as Simulation).
          </p>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search train # or name..."
            className="bg-[#0E1523] border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
        {filtered.map((tr) => (
          <div key={tr.number} className="bg-[#0E1523] border border-slate-800 rounded-xl p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-mono text-amber-400">
                  {tr.number} · {tr.category} · Priority P{tr.priority} · {tr.defaultLocoId} ·{' '}
                  {tr.category === 'Freight' ? 'Simulation Schedule' : 'Verified IR Train'}
                </div>
                <h3 className="text-base font-bold text-slate-50">{tr.name}</h3>
              </div>
              <div className="text-xs font-mono text-slate-300">
                {tr.originCode} → {tr.destinationCode}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-1 pr-4">Station</th>
                    <th className="py-1 pr-4">KM</th>
                    <th className="py-1 pr-4">Arrival</th>
                    <th className="py-1 pr-4">Departure</th>
                    <th className="py-1">Halt</th>
                  </tr>
                </thead>
                <tbody>
                  {tr.timetable.map((s) => (
                    <tr key={s.stationCode} className="border-b border-slate-800/40 text-slate-200">
                      <td className="py-1 pr-4">
                        {s.stationName} ({s.stationCode})
                      </td>
                      <td className="py-1 pr-4">{s.km}</td>
                      <td className="py-1 pr-4 text-sky-300">{s.arrivalTime}</td>
                      <td className="py-1 pr-4 text-emerald-300">{s.departureTime}</td>
                      <td className="py-1 text-slate-400">{s.haltMin}m</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const WalkieTalkieView: React.FC<SharedViewProps> = ({
  interlocking,
  trains,
  selectedTier,
  career,
  operatingMode,
  selectedTrainId,
  radioMessages,
  onSelectTrain,
  onSendRadio,
  onPlayAnnouncement,
}) => {
  const isBeginner = operatingMode === 'BEGINNER';
  const activeTrain = useMemo(
    () => trains.find((t) => t.id === selectedTrainId) || trains[0] || null,
    [trains, selectedTrainId]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 h-full overflow-y-auto pr-1">
      <div className="xl:col-span-5 space-y-3">
        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4 space-y-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-50">
              {isBeginner ? 'Contact Train Driver & Staff' : 'AI Staff Direct Call Console'}
            </h2>
            <p className="text-xs text-slate-400">
              {isBeginner
                ? 'Talk directly to the Train Driver, Guard, or Control Room using your station walkie-talkie.'
                : 'Separate persistent Indian English voices per role & train crew. Conversations stay isolated per train number.'}
            </p>
          </div>

          {activeTrain && (
            <div className="p-3 rounded-lg bg-[#090D16] border border-slate-800 text-xs space-y-1">
              <div className="font-mono font-bold text-amber-400">
                {activeTrain.trainNumber} – {activeTrain.name}
              </div>
              <div className="text-slate-300">
                {isBeginner ? 'Train Driver' : 'Loco Pilot'}: {activeTrain.locoPilotName} ·{' '}
                {activeTrain.guardName}
              </div>
              <div className="text-slate-400 font-mono">
                {activeTrain.originName} → {activeTrain.destinationName} ·{' '}
                {activeTrain.assignedPlatform.replace('PF-', 'Platform ')}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                activeTrain &&
                onSendRadio(
                  'CH-2 Loco Pilot VHF',
                  `SM ${selectedTier.stationCode} calling ${activeTrain.trainNumber} (${activeTrain.locoPilotName}): Confirm platform ${activeTrain.assignedPlatform} and signal aspect, over.`,
                  'NORMAL',
                  activeTrain.trainNumber,
                  'LOCO_PILOT'
                )
              }
              className="py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{isBeginner ? 'Contact Train Driver' : 'Call Loco Pilot'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                activeTrain &&
                onSendRadio(
                  'CH-2 Loco Pilot VHF',
                  `SM ${selectedTier.stationCode} calling Assistant Loco Pilot of ${activeTrain.trainNumber}: Verify caution orders and signal aspect callout, over.`,
                  'NORMAL',
                  activeTrain.trainNumber,
                  'ASSISTANT_LOCO_PILOT'
                )
              }
              className="py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5 text-amber-400" />
              <span>{isBeginner ? 'Contact Asst. Driver' : 'Call Asst. LP'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                activeTrain &&
                onSendRadio(
                  'CH-1 Platform-Guard',
                  `SM ${selectedTier.stationCode} calling ${activeTrain.guardName} (${activeTrain.trainNumber}): Confirm rear brake pressure and tail board, over.`,
                  'NORMAL',
                  activeTrain.trainNumber,
                  'GUARD'
                )
              }
              className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{isBeginner ? 'Contact Guard' : 'Call Guard'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onSendRadio(
                  'CH-3 Section Control',
                  `SM ${selectedTier.stationCode} to Control Room: Reporting live yard status (${interlocking.trainsHandled} handled, ${interlocking.overtakesCompleted} overtakes), over.`,
                  'NORMAL',
                  undefined,
                  'CONTROL_ROOM'
                )
              }
              className="py-2.5 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{isBeginner ? 'Contact Control Room' : 'Call Control Room'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onSendRadio(
                  'CH-3 Section Control',
                  `SM ${selectedTier.stationCode} calling Adjacent Station Master: Confirming Line Clear and block advance status, over.`,
                  'NORMAL',
                  undefined,
                  'ADJACENT_SM'
                )
              }
              className="py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5 text-sky-400" />
              <span>{isBeginner ? 'Contact Next Station' : 'Call Adjacent SM'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onSendRadio(
                  'CH-9 Emergency',
                  `SM ${selectedTier.stationCode} calling S&T Maintenance Staff: Requesting yard signal and point relay check, over.`,
                  'URGENT',
                  undefined,
                  'MAINTENANCE'
                )
              }
              className="py-2.5 px-3 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Call Maintenance</span>
            </button>
          </div>

          {activeTrain && (
            <button
              type="button"
              onClick={() =>
                onPlayAnnouncement(
                  activeTrain.trainNumber,
                  activeTrain.name,
                  activeTrain.assignedPlatform
                )
              }
              className="w-full py-2.5 px-3 rounded-lg bg-[#152035] border border-slate-700 hover:border-amber-500 text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Megaphone className="w-4 h-4 text-amber-400" />
              <span>
                {isBeginner
                  ? `Announce Train at Station (${activeTrain.trainNumber})`
                  : `Broadcast Station PA Announcement (${activeTrain.trainNumber})`}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="xl:col-span-7">
        <WalkieTalkieRadio
          messages={radioMessages}
          trains={trains}
          selectedTrainId={selectedTrainId}
          onSelectTrain={onSelectTrain}
          role="STATION_MASTER"
          callsign={career.callsign}
          stationName={selectedTier.stationName}
          stationCode={selectedTier.stationCode}
          onSend={onSendRadio}
        />
      </div>
    </div>
  );
};

export const IncidentsView: React.FC<SharedViewProps> = ({
  interlocking,
  trains,
  weather,
  career,
  operatingMode,
  activeScenario,
  scenarioCompleted,
  onRepairSignalFault,
  onRepairPointFault,
  onToggleCircuitBlock,
  onJumpToDiagram,
  onStartScenario,
}) => {
  const isBeginner = operatingMode === 'BEGINNER';
  const faultedSignals = interlocking.signals.filter((s) => s.faulted);
  const faultedPoints = interlocking.points.filter(
    (p) => p.faulted || p.detectionVerified === false
  );
  const blockedCircuits = interlocking.circuits.filter((c) => c.blockedForMaintenance);
  const delayedTrains = trains.filter((t) => t.delayMin > 0);
  const weatherHazard =
    weather === 'FOG' || weather === 'THUNDERSTORM' || weather === 'MONSOON';

  return (
    <div className="space-y-5 h-full overflow-y-auto pr-1">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-50 flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-amber-400" />
          <span>
            {isBeginner ? 'Incidents & Practice Drills' : 'Active Incidents & Operational Scenarios'}
          </span>
        </h2>
        <p className="text-xs text-slate-400">
          {isBeginner
            ? 'Fix any track switch or signal problems in one click, or try a relaxing practice scenario below.'
            : 'Resolve point detection failures, signal faults, and track blocks, or launch realistic Station Master emergency missions.'}
        </p>
      </div>

      {/* Active Incidents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {faultedPoints.map((pt) => (
          <div
            key={pt.id}
            className="bg-orange-950/30 border border-orange-700/70 rounded-xl p-4 space-y-2.5"
          >
            <div className="text-xs font-mono font-bold text-orange-400">
              {isBeginner ? 'TRACK SWITCH NEEDS FIX' : `POINT DETECTION FAILURE (${pt.id})`}
            </div>
            <h3 className="text-base font-bold text-slate-100">
              {isBeginner && pt.beginnerLabel ? pt.beginnerLabel : pt.name}
            </h3>
            <p className="text-xs text-slate-300">
              {isBeginner
                ? 'This track switch lost position feedback. Click Fix Track Switch so trains can pass safely.'
                : pt.faultReason ||
                  'Point detection lost. All routes using this turnout are locked at Danger until repaired.'}
            </p>
            <button
              type="button"
              onClick={() => onRepairPointFault(pt.id)}
              className="px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>
                {isBeginner ? 'Fix Track Switch' : `Dispatch S&T Point Repair (${pt.id})`}
              </span>
            </button>
          </div>
        ))}

        {faultedSignals.map((sig) => (
          <div
            key={sig.id}
            className="bg-orange-950/30 border border-orange-700/70 rounded-xl p-4 space-y-2.5"
          >
            <div className="text-xs font-mono font-bold text-orange-400">
              {isBeginner ? 'SIGNAL NEEDS FIX' : 'SIGNAL RELAY / LAMP FAULT'}
            </div>
            <h3 className="text-base font-bold text-slate-100">
              {getFriendlySignalName(sig, operatingMode)}
            </h3>
            <p className="text-xs text-slate-300">
              {isBeginner
                ? 'This signal lamp needs maintenance before it can turn green.'
                : sig.faultReason}
            </p>
            <button
              type="button"
              onClick={() => onRepairSignalFault(sig.id)}
              className="px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>{isBeginner ? 'Fix Signal' : 'Dispatch S&T Repair Now'}</span>
            </button>
          </div>
        ))}

        {blockedCircuits.map((tc) => (
          <div
            key={tc.id}
            className="bg-amber-950/30 border border-amber-700/70 rounded-xl p-4 space-y-2.5"
          >
            <div className="text-xs font-mono font-bold text-amber-400">
              {isBeginner ? 'TRACK CLOSED FOR WORK' : 'TRACK MAINTENANCE BLOCK'}
            </div>
            <h3 className="text-base font-bold text-slate-100">
              {isBeginner ? getFriendlyCircuitName(tc.id, tc.label) : tc.label}
            </h3>
            <p className="text-xs text-slate-300">
              {tc.blockReason || 'Track unavailable for train routing.'}
            </p>
            <button
              type="button"
              onClick={() => onToggleCircuitBlock(tc.id)}
              className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap"
            >
              {isBeginner ? 'Open Track' : 'Clear Maintenance Block'}
            </button>
          </div>
        ))}

        {weatherHazard && (
          <div className="bg-sky-950/30 border border-sky-700/60 rounded-xl p-4 space-y-2">
            <div className="text-xs font-mono font-bold text-sky-300">
              WEATHER CAUTION ADVISORY
            </div>
            <h3 className="text-base font-bold text-slate-100">
              Active {weather.replace('_', ' ')} Conditions
            </h3>
            <p className="text-xs text-slate-300">
              {isBeginner
                ? 'Trains need extra braking distance in this weather.'
                : 'Reduced visibility and wet rail braking distances in effect. Verify track circuits before clearing entry routes.'}
            </p>
          </div>
        )}

        {faultedPoints.length === 0 &&
          faultedSignals.length === 0 &&
          blockedCircuits.length === 0 &&
          !weatherHazard && (
            <div className="md:col-span-2 bg-[#0E1523] border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-slate-100">
                    {isBeginner
                      ? 'All Signals, Switches & Tracks Working Smoothly'
                      : 'All Signals, Points & Track Circuits Healthy'}
                  </div>
                  <p className="text-xs text-slate-400">
                    {delayedTrains.length} trains are running smoothly along the corridor. You can try a scenario drill below anytime.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onJumpToDiagram()}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold whitespace-nowrap"
              >
                {isBeginner ? 'Return to Track Map' : 'Return to Diagram'}
              </button>
            </div>
          )}
      </div>

      {/* Active Scenario Banner */}
      {activeScenario && (
        <div className="bg-[#0E1523] border border-amber-500/60 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-amber-400">
              {scenarioCompleted ? 'MISSION COMPLETED (+180 XP)' : 'ACTIVE MISSION'}
            </div>
            <div className="text-base font-bold text-slate-50">{activeScenario.title}</div>
          </div>
          <div className="text-xs font-mono text-slate-200">
            Handled: {interlocking.trainsHandled}/{activeScenario.targetTrainsHandled} · Overtakes:{' '}
            {interlocking.overtakesCompleted}/{activeScenario.targetOvertakes}
          </div>
        </div>
      )}

      {/* Scenario / Incident Missions */}
      <div className="space-y-2">
        <div className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          <span>Station Master Incident & Traffic Drills</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {SCENARIOS.map((scn) => {
            const done = career.completedScenarios.includes(scn.id);
            return (
              <div
                key={scn.id}
                className="bg-[#0E1523] border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="text-[11px] font-mono text-amber-400">
                    {scn.difficulty} · {scn.weather} / {scn.timeOfDay}
                    {done ? ' · COMPLETED' : ''}
                  </div>
                  <h3 className="text-base font-bold text-slate-50">{scn.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{scn.briefing}</p>
                  <ul className="space-y-0.5 text-[11px] text-slate-400 border-t border-slate-800 pt-2">
                    {scn.objectives.map((o, idx) => (
                      <li key={idx}>• {o}</li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => onStartScenario(scn)}
                  className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <span>Start Scenario</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const ReportsView: React.FC<SharedViewProps> = ({
  interlocking,
  career,
  selectedTier,
  overtakeLog,
  onSelectTier,
}) => {
  return (
    <div className="space-y-5 h-full overflow-y-auto pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-50 flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            <span>Station Performance Reports & Career Progression</span>
          </h2>
          <p className="text-xs text-slate-400">
            Shift audit for {selectedTier.stationName} ({selectedTier.stationCode}), safety scorecard, and Station Master posting tiers.
          </p>
        </div>
        <div className="text-xs font-mono text-emerald-400 font-bold">
          {career.smRank} · {career.xp} XP
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono tabular-nums">
        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Shift Safety Score</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {interlocking.safetyScore}%
          </div>
        </div>
        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Punctuality Score</div>
          <div className="text-2xl font-bold text-sky-400 mt-1">
            {interlocking.punctualityScore}%
          </div>
        </div>
        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Shift Trains / Overtakes</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">
            {interlocking.trainsHandled} / {interlocking.overtakesCompleted}
          </div>
        </div>
        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Safety Violations</div>
          <div
            className={`text-2xl font-bold mt-1 ${
              interlocking.safetyViolations === 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {interlocking.safetyViolations}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="text-sm font-semibold text-slate-100">Cumulative Career Record</div>
          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="text-slate-400">
              Rank: <span className="text-slate-100">{career.smRank}</span>
            </div>
            <div className="text-slate-400">
              Total XP: <span className="text-emerald-400">{career.xp} XP</span>
            </div>
            <div className="text-slate-400">
              Trains Handled:{' '}
              <span className="text-amber-400">
                {career.trainsHandled + interlocking.trainsHandled}
              </span>
            </div>
            <div className="text-slate-400">
              Overtakes:{' '}
              <span className="text-sky-400">
                {career.overtakesManaged + interlocking.overtakesCompleted}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="text-sm font-semibold text-slate-100">Operational Audit Log</div>
          <div className="space-y-1 max-h-36 overflow-y-auto text-xs text-slate-300">
            {overtakeLog.slice(-10).reverse().map((line, i) => (
              <div key={i}>• {line}</div>
            ))}
          </div>
        </div>
      </div>

      {/* Station Posting Tiers */}
      <div className="space-y-2">
        <div className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <TrainFront className="w-4 h-4 text-amber-400" />
          <span>Station Master Posting Progression</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {STATION_TIERS.map((tier) => {
            const unlocked = career.xp >= tier.requiredXp;
            const active = selectedTier.id === tier.id;
            return (
              <div
                key={tier.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                  active
                    ? 'bg-amber-500/15 border-amber-500'
                    : unlocked
                    ? 'bg-[#0E1523] border-slate-800'
                    : 'bg-[#090D15] border-slate-800/60 opacity-65'
                }`}
              >
                <div className="space-y-1">
                  <div className="text-[11px] font-mono text-amber-400">
                    L{tier.tierLevel} · {tier.stationCode}
                  </div>
                  <div className="text-sm font-bold text-slate-100">{tier.stationName}</div>
                  <div className="text-[11px] text-slate-400">{tier.trafficDensityLabel}</div>
                  <p className="text-[11px] text-slate-300 leading-snug">{tier.description}</p>
                </div>
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectTier(tier)}
                  className={`w-full py-1.5 rounded-lg text-xs font-bold ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : unlocked
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                      : 'bg-slate-900 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {active
                    ? 'Current Posting'
                    : unlocked
                    ? 'Assume Charge'
                    : `Requires ${tier.requiredXp} XP`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

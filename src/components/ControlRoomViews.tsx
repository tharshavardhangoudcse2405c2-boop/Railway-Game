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
  Megaphone,
  PhoneCall,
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
import { WalkieTalkieRadio } from './WalkieTalkieRadio';

interface SharedViewProps {
  interlocking: InterlockingRoomState;
  trains: WorldTrainState[];
  selectedTier: StationTier;
  career: CareerProfile;
  simClockSeconds: number;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  cameraView: StationCameraView;
  platformAllocations: Record<string, string>;
  selectedTrainId: string | null;
  radioMessages: RadioMessage[];
  overtakeLog: string[];
  activeScenario: ScenarioDef | null;
  scenarioCompleted: boolean;
  onChangeCameraView: (v: StationCameraView) => void;
  onSelectTrain: (trainId: string) => void;
  onJumpToDiagram: (trainId?: string) => void;
  onAllocatePlatform: (trainId: string, platformId: string) => void;
  onSetRoute: (routeId: string) => void;
  onTogglePoint: (pointId: string) => void;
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
  { id: 'PF-1', circuitId: 'T_PF1', label: 'Platform 1 (Up Loop)', dir: 'UP' as const, starterId: 'S6', entryRouteId: 'R_UP_HOME_PF1', exitRouteId: 'R_UP_START_PF1' },
  { id: 'PF-2', circuitId: 'T_PF2', label: 'Platform 2 (Up Main)', dir: 'UP' as const, starterId: 'S5', entryRouteId: 'R_UP_HOME_PF2', exitRouteId: 'R_UP_START_PF2' },
  { id: 'PF-3', circuitId: 'T_PF3', label: 'Platform 3 (Down Main)', dir: 'DOWN' as const, starterId: 'S3', entryRouteId: 'R_DN_HOME_PF3', exitRouteId: 'R_DN_START_PF3' },
  { id: 'PF-4', circuitId: 'T_PF4', label: 'Platform 4 (Down Loop)', dir: 'DOWN' as const, starterId: 'S4', entryRouteId: 'R_DN_HOME_PF4', exitRouteId: 'R_DN_START_PF4' },
];

export const OperationsOverviewView: React.FC<SharedViewProps> = ({
  interlocking,
  trains,
  selectedTier,
  simClockSeconds,
  weather,
  timeOfDay,
  cameraView,
  onChangeCameraView,
  onJumpToDiagram,
}) => {
  const approaching = trains.filter((t) => Math.abs(t.distanceKm - selectedTier.km) <= 20 && Math.abs(t.distanceKm - selectedTier.km) > 0.25);
  const atPlatforms = interlocking.circuits.filter((c) => c.id.startsWith('T_PF') && c.occupiedBy);
  const departing = interlocking.trains.filter((t) => t.status === 'DEPARTING');
  const occupiedTracks = interlocking.circuits.filter((c) => c.occupiedBy);
  const availablePlatforms = interlocking.circuits.filter((c) => c.id.startsWith('T_PF') && !c.occupiedBy && !c.blockedForMaintenance);
  const activeRoutes = interlocking.signals.filter((s) => s.activeRouteId);
  const delayed = trains.filter((t) => t.delayMin > 0);

  const kpis = [
    { label: 'Approaching Trains (20 km)', value: String(approaching.length), tone: 'text-amber-400' },
    { label: 'Trains at Platforms', value: `${atPlatforms.length} / 4`, tone: 'text-sky-400' },
    { label: 'Departing Yard', value: String(departing.length), tone: 'text-emerald-400' },
    { label: 'Occupied Track Circuits', value: `${occupiedTracks.length} / ${interlocking.circuits.length}`, tone: 'text-red-400' },
    { label: 'Available Platforms', value: `${availablePlatforms.length} Free`, tone: 'text-emerald-400' },
    { label: 'Active Locked Routes', value: String(activeRoutes.length), tone: 'text-amber-300' },
    { label: 'Delayed Network Trains', value: String(delayed.length), tone: delayed.length > 0 ? 'text-orange-400' : 'text-emerald-400' },
    { label: 'Station Performance', value: `${interlocking.safetyScore}% Safe · ${interlocking.punctualityScore}% On-Time`, tone: 'text-emerald-300' },
  ];

  return (
    <div className="space-y-4 h-full overflow-y-auto pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-50">
            Operations Overview · {selectedTier.stationName} ({selectedTier.stationCode})
          </h2>
          <p className="text-xs text-slate-400">
            Real-time simulation metrics paired with live 3D station platform observation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onJumpToDiagram()}
          className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
        >
          <span>Open Live Track Diagram</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Dynamic 8-KPI Operations Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <div key={k.label} className="bg-[#0E1523] border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">{k.label}</div>
            <div className={`font-mono tabular-nums text-lg font-bold mt-1 ${k.tone}`}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Live 3D Indian Railway Station Viewport */}
      <div className="bg-[#0B111C] border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-[#0F1624] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-200 flex items-center gap-2">
            <Eye className="w-4 h-4 text-sky-400" />
            <span>Live 3D Station & Platform Environment (Passengers, OHE, Signals & AI Rakes)</span>
          </div>
          <div className="flex items-center gap-1">
            {(['DESK', 'WINDOW', 'PLATFORM', 'SIGNAL_YARD'] as StationCameraView[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onChangeCameraView(v)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium ${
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

export const TrainMovementsView: React.FC<SharedViewProps> = ({
  trains,
  selectedTier,
  selectedTrainId,
  platformAllocations,
  onSelectTrain,
  onJumpToDiagram,
}) => {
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

  return (
    <div className="space-y-4 h-full flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-50">
            Active AI Train Movements ({trains.length} Unique Services)
          </h2>
          <p className="text-xs text-slate-400">
            Every active train carries a unique number, assigned crew, verified corridor route, and live signal authority.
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
                {d}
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

      <div className="flex-1 overflow-y-auto border border-slate-800 rounded-xl bg-[#0B111C]">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 bg-[#101827] border-b border-slate-800 text-slate-400">
            <tr>
              <th className="py-2.5 px-3">Train</th>
              <th className="py-2.5 px-3">Category</th>
              <th className="py-2.5 px-3">Route</th>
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
                  <td className="py-2.5 px-3 text-slate-300">{tr.category} (P{tr.priority})</td>
                  <td className="py-2.5 px-3 font-mono text-slate-300">
                    {tr.originCode} → {tr.destinationCode} ({tr.direction})
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-200">{dist.toFixed(1)} km</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-300">{Math.round(tr.speedKmh)} km/h</td>
                  <td className="py-2.5 px-3 font-mono text-sky-300">{pf}</td>
                  <td className="py-2.5 px-3">
                    <span className="text-slate-200 font-medium">{tr.status.replace(/_/g, ' ')}</span>
                    {tr.delayMin > 0 && <span className="text-amber-400 ml-1">(+{tr.delayMin}m)</span>}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onJumpToDiagram(tr.id);
                      }}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-200 font-semibold"
                    >
                      Control on Diagram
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
  platformAllocations,
  onAllocatePlatform,
  onSetRoute,
  onToggleCircuitBlock,
  onPlayAnnouncement,
}) => {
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
          <h2 className="font-display text-2xl font-bold text-slate-50">
            Platform Management · {selectedTier.stationName}
          </h2>
          <p className="text-xs text-slate-400">
            Inspect occupancy, assign compatible arriving trains, toggle track blocks, and broadcast station announcements.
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
                {tr.trainNumber} — {tr.name} ({tr.direction})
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
          const starterSig = interlocking.signals.find((s) => s.id === pf.starterId);
          const status = blocked
            ? 'UNAVAILABLE'
            : occupantNum
            ? 'OCCUPIED'
            : nextArriving
            ? 'RESERVED'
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
                  <h3 className="font-display text-xl font-bold text-slate-50">{pf.label}</h3>
                  <div className="text-xs text-slate-400">
                    Corridor: {pf.dir} Line · Starter: {pf.starterId} ({starterSig?.aspect || 'RED'})
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded text-xs font-mono font-bold ${
                    status === 'UNAVAILABLE'
                      ? 'bg-slate-700 text-slate-200'
                      : status === 'OCCUPIED'
                      ? 'bg-red-600 text-white'
                      : status === 'RESERVED'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  {status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs bg-[#090D16] border border-slate-800 rounded-lg p-3">
                <div>
                  <div className="text-slate-400">Current Train</div>
                  <div className="font-mono font-semibold text-slate-100 mt-0.5">
                    {occupantTrain
                      ? `${occupantTrain.trainNumber} · ${occupantTrain.name}`
                      : blocked
                      ? tc?.blockReason || 'Maintenance Block'
                      : 'Clear'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Next Arriving</div>
                  <div className="font-mono font-semibold text-amber-400 mt-0.5">
                    {nextArriving ? `${nextArriving.trainNumber} (${nextArriving.scheduledArrival})` : 'None Allocated'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Expected Arr / Dep</div>
                  <div className="font-mono tabular-nums text-slate-200 mt-0.5">
                    {occupantTrain
                      ? `${occupantTrain.scheduledArrival} / ${occupantTrain.scheduledDeparture}`
                      : nextArriving
                      ? `${nextArriving.scheduledArrival} / ${nextArriving.scheduledDeparture}`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Assigned Route</div>
                  <div className="font-mono text-sky-300 mt-0.5">
                    {tc?.lockedRouteId || 'None Locked'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {candidate && candidate.direction === pf.dir && !blocked && !occupantNum && (
                    <button
                      type="button"
                      onClick={() => onAllocatePlatform(candidate.id, pf.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold"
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
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs flex items-center gap-1"
                    >
                      <Megaphone className="w-3.5 h-3.5 text-amber-400" />
                      <span>Announce</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleCircuitBlock(pf.circuitId)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                  >
                    {blocked ? 'Clear Block' : 'Track Block'}
                  </button>
                </div>

                {occupantNum ? (
                  <button
                    type="button"
                    onClick={() => onSetRoute(pf.exitRouteId)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    Clear Departure Starter
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSetRoute(pf.entryRouteId)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                  >
                    Clear Arrival Route
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const SignalsAndPointsView: React.FC<SharedViewProps> = ({
  interlocking,
  onSetRoute,
  onTogglePoint,
  onAuthorizeCallingOn,
  onRepairSignalFault,
  onSetSignallingSystem,
}) => {
  return (
    <div className="space-y-5 h-full overflow-y-auto pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-50">
            Signals, Points & Interlocking Ruleset
          </h2>
          <p className="text-xs text-slate-400">
            Fail-safe point detection, route locking, Calling-On subsidiary aspects, and S&T fault clearance.
          </p>
        </div>
        <div className="flex items-center gap-1 bg-[#0E1523] border border-slate-700 rounded-lg p-1 text-xs">
          <button
            type="button"
            onClick={() => onSetSignallingSystem('MACL_4_ASPECT')}
            className={`px-3 py-1 rounded-md font-medium ${
              interlocking.signallingSystem === 'MACL_4_ASPECT'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300'
            }`}
          >
            4-Aspect Colour Light
          </button>
          <button
            type="button"
            onClick={() => onSetSignallingSystem('ABSOLUTE_BLOCK')}
            className={`px-3 py-1 rounded-md font-medium ${
              interlocking.signallingSystem === 'ABSOLUTE_BLOCK'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300'
            }`}
          >
            Absolute Block
          </button>
        </div>
      </div>

      {/* Points Section */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-amber-400" />
          <span>Railway Points & Switch Detection</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {interlocking.points.map((pt) => {
            const dep = interlocking.circuits.find((c) => c.id === pt.dependentTrackId);
            return (
              <div key={pt.id} className="bg-[#0E1523] border border-slate-800 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-100 text-xs">{pt.name}</span>
                  <span className="text-[11px] font-mono text-emerald-400">
                    {pt.detectionVerified !== false ? 'DETECTED' : 'UNPROVED'}
                  </span>
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  Position: <strong className="text-amber-400">{pt.position === 'NORMAL' ? 'Straight (N)' : 'Diverging (R)'}</strong>
                </div>
                <div className="text-[11px] text-slate-400">
                  Lock: {pt.lockedByRouteId ? `Locked (${pt.lockedByRouteId})` : 'Unlocked'} · Track: {dep?.occupiedBy ? `Occupied (${dep.occupiedBy})` : 'Clear'}
                </div>
                <button
                  type="button"
                  onClick={() => onTogglePoint(pt.id)}
                  className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-100 text-xs font-semibold transition-colors"
                >
                  Switch to {pt.position === 'NORMAL' ? 'Diverging (Reverse)' : 'Straight (Normal)'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Signals & Routes Section */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Station Signal Posts & Interlocked Routes</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {interlocking.signals.map((sig) => {
            const routes = KZJ_ROUTES.filter((r) => r.signalId === sig.id);
            return (
              <div key={sig.id} className="bg-[#0E1523] border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-slate-100 text-sm">{sig.name}</div>
                    <div className="text-xs text-slate-400">
                      {sig.type} · {sig.direction === 'RIGHT' ? 'DOWN' : 'UP'} {sig.routeIndicator ? `· Route Ind: ${sig.routeIndicator}` : ''}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded text-xs font-mono font-bold ${
                      sig.faulted
                        ? 'bg-orange-600 text-white'
                        : sig.aspect === 'GREEN'
                        ? 'bg-emerald-600 text-white'
                        : sig.aspect === 'RED'
                        ? 'bg-red-600 text-white'
                        : sig.aspect === 'CALLING_ON'
                        ? 'bg-sky-600 text-white'
                        : 'bg-amber-500 text-slate-950'
                    }`}
                  >
                    {sig.faulted ? 'FAULTED' : sig.aspect}
                  </span>
                </div>

                {sig.faulted && (
                  <button
                    type="button"
                    onClick={() => onRepairSignalFault(sig.id)}
                    className="w-full py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Dispatch S&T Repair ({sig.id})</span>
                  </button>
                )}

                <div className="space-y-2">
                  {routes.map((rt) => {
                    const active = sig.activeRouteId === rt.id;
                    return (
                      <div key={rt.id} className="flex flex-wrap items-center justify-between gap-2 bg-[#090D16] border border-slate-800 rounded-lg p-2.5 text-xs">
                        <span className="text-slate-200 font-medium">{rt.label}</span>
                        <div className="flex items-center gap-1.5">
                          {sig.type === 'HOME' && sig.faulted && !active && (
                            <button
                              type="button"
                              onClick={() => onAuthorizeCallingOn(rt.id)}
                              className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold"
                            >
                              Calling-On
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSetRoute(rt.id)}
                            className={`px-3 py-1 rounded font-semibold ${
                              active
                                ? 'bg-red-600 hover:bg-red-500 text-white'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            }`}
                          >
                            {active ? 'Set RED' : 'Clear Route'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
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
                      <td className="py-1 pr-4">{s.stationName} ({s.stationCode})</td>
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

export const CommunicationCentreView: React.FC<SharedViewProps> = ({
  interlocking,
  trains,
  selectedTier,
  career,
  selectedTrainId,
  radioMessages,
  onSelectTrain,
  onSendRadio,
  onPlayAnnouncement,
}) => {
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
              AI Staff Direct Call Console
            </h2>
            <p className="text-xs text-slate-400">
              Separate persistent Indian English voices per role & train crew. Conversations are strictly stored per train number.
            </p>
          </div>

          {activeTrain && (
            <div className="p-3 rounded-lg bg-[#090D16] border border-slate-800 text-xs space-y-1">
              <div className="font-mono font-bold text-amber-400">
                Target Train: {activeTrain.trainNumber} – {activeTrain.name}
              </div>
              <div className="text-slate-300">
                Loco Pilot: {activeTrain.locoPilotName} ({activeTrain.locoPilotShed}) · {activeTrain.guardName}
              </div>
              <div className="text-slate-400 font-mono">
                {activeTrain.originCode} → {activeTrain.destinationCode} · {activeTrain.direction} · Platform {activeTrain.assignedPlatform}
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
              className="py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Call Loco Pilot</span>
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
              className="py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <PhoneCall className="w-3.5 h-3.5 text-amber-400" />
              <span>Call Asst. LP</span>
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
              className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Call Guard</span>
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
              className="py-2.5 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Call Control Room</span>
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
              className="py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <PhoneCall className="w-3.5 h-3.5 text-sky-400" />
              <span>Call Adjacent SM</span>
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
              className="py-2.5 px-3 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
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
              className="w-full py-2.5 px-3 rounded-lg bg-[#152035] border border-slate-700 hover:border-amber-500 text-slate-100 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Megaphone className="w-4 h-4 text-amber-400" />
              <span>Broadcast Station PA Announcement ({activeTrain.trainNumber})</span>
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
  onRepairSignalFault,
  onToggleCircuitBlock,
  onJumpToDiagram,
}) => {
  const faultedSignals = interlocking.signals.filter((s) => s.faulted);
  const blockedCircuits = interlocking.circuits.filter((c) => c.blockedForMaintenance);
  const delayedTrains = trains.filter((t) => t.delayMin > 0);
  const weatherHazard = weather === 'FOG' || weather === 'THUNDERSTORM' || weather === 'MONSOON';

  return (
    <div className="space-y-4 h-full overflow-y-auto pr-1">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-50 flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-amber-400" />
          <span>Active Incidents & Operational Disruptions</span>
        </h2>
        <p className="text-xs text-slate-400">
          Resolve signal failures, manage blocked tracks, and keep delayed expresses moving safely.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {faultedSignals.map((sig) => (
          <div key={sig.id} className="bg-orange-950/30 border border-orange-700/70 rounded-xl p-4 space-y-2.5">
            <div className="text-xs font-mono font-bold text-orange-400">SIGNAL RELAY / LAMP FAULT</div>
            <h3 className="text-base font-bold text-slate-100">{sig.name}</h3>
            <p className="text-xs text-slate-300">{sig.faultReason}</p>
            <button
              type="button"
              onClick={() => onRepairSignalFault(sig.id)}
              className="px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Dispatch S&T Repair Now</span>
            </button>
          </div>
        ))}

        {blockedCircuits.map((tc) => (
          <div key={tc.id} className="bg-amber-950/30 border border-amber-700/70 rounded-xl p-4 space-y-2.5">
            <div className="text-xs font-mono font-bold text-amber-400">TRACK MAINTENANCE BLOCK</div>
            <h3 className="text-base font-bold text-slate-100">{tc.label}</h3>
            <p className="text-xs text-slate-300">{tc.blockReason || 'Track unavailable for train routing.'}</p>
            <button
              type="button"
              onClick={() => onToggleCircuitBlock(tc.id)}
              className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
            >
              Clear Maintenance Block
            </button>
          </div>
        ))}

        {weatherHazard && (
          <div className="bg-sky-950/30 border border-sky-700/60 rounded-xl p-4 space-y-2">
            <div className="text-xs font-mono font-bold text-sky-300">WEATHER CAUTION ADVISORY</div>
            <h3 className="text-base font-bold text-slate-100">Active {weather.replace('_', ' ')} Conditions</h3>
            <p className="text-xs text-slate-300">
              Reduced visibility and wet rail braking distances in effect. Verify track circuits before clearing entry routes.
            </p>
          </div>
        )}

        {faultedSignals.length === 0 && blockedCircuits.length === 0 && !weatherHazard && (
          <div className="md:col-span-2 bg-[#0E1523] border border-slate-800 rounded-xl p-6 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <div className="text-sm font-semibold text-slate-100">No Critical Station Incidents Active</div>
            <p className="text-xs text-slate-400">
              All signals, points, and platform tracks are healthy. {delayedTrains.length} network services are currently recovering schedule delays.
            </p>
            <button
              type="button"
              onClick={() => onJumpToDiagram()}
              className="mt-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold"
            >
              Return to Live Track Diagram
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const ReportsView: React.FC<SharedViewProps> = ({
  interlocking,
  career,
  selectedTier,
  overtakeLog,
}) => {
  return (
    <div className="space-y-4 h-full overflow-y-auto pr-1">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-50">
          Station Performance & Safety Audit Report
        </h2>
        <p className="text-xs text-slate-400">
          Shift metrics for {selectedTier.stationName} ({selectedTier.stationCode}) alongside cumulative Station Master career totals.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono tabular-nums">
        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Shift Safety Score</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{interlocking.safetyScore}%</div>
        </div>
        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Punctuality Score</div>
          <div className="text-2xl font-bold text-sky-400 mt-1">{interlocking.punctualityScore}%</div>
        </div>
        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Shift Trains / Overtakes</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">
            {interlocking.trainsHandled} / {interlocking.overtakesCompleted}
          </div>
        </div>
        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Safety Violations</div>
          <div className={`text-2xl font-bold mt-1 ${interlocking.safetyViolations === 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {interlocking.safetyViolations}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="text-sm font-semibold text-slate-100">Cumulative Career Record</div>
          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="text-slate-400">Rank: <span className="text-slate-100">{career.smRank}</span></div>
            <div className="text-slate-400">Total XP: <span className="text-emerald-400">{career.xp} XP</span></div>
            <div className="text-slate-400">Trains Handled: <span className="text-amber-400">{career.trainsHandled + interlocking.trainsHandled}</span></div>
            <div className="text-slate-400">Overtakes: <span className="text-sky-400">{career.overtakesManaged + interlocking.overtakesCompleted}</span></div>
          </div>
        </div>

        <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="text-sm font-semibold text-slate-100">Operational Audit Log</div>
          <div className="space-y-1 max-h-40 overflow-y-auto text-xs text-slate-300">
            {overtakeLog.slice(-10).reverse().map((line, i) => (
              <div key={i}>• {line}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const CareerModeView: React.FC<SharedViewProps> = ({
  career,
  selectedTier,
  activeScenario,
  scenarioCompleted,
  interlocking,
  onSelectTier,
  onStartScenario,
}) => {
  return (
    <div className="space-y-5 h-full overflow-y-auto pr-1">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-50 flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            <span>Station Master Career Progression & Missions</span>
          </h2>
          <p className="text-xs text-slate-400">
            Progress from small crossing stations to major metropolitan junctions, and complete operational missions.
          </p>
        </div>
        <div className="text-xs font-mono text-emerald-400 font-bold">
          {career.smRank} · {career.xp} XP
        </div>
      </div>

      {/* Station Posting Tiers */}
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
                {active ? 'Current Posting' : unlocked ? 'Assume Charge' : `Requires ${tier.requiredXp} XP`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Active Scenario Progress */}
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

      {/* Realistic Station Master Missions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {SCENARIOS.map((scn) => {
          const done = career.completedScenarios.includes(scn.id);
          return (
            <div key={scn.id} className="bg-[#0E1523] border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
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
                <span>Start Mission</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

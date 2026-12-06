import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  GitBranch,
  HelpCircle,
  Layers,
  LogOut,
  Pause,
  PhoneCall,
  Play,
  Radio,
  ShieldCheck,
  TrainFront,
  Volume2,
} from 'lucide-react';
import { railwayAudio } from '../audio/railwayAudio';
import { KZJ_ROUTES, STATION_TIERS, TRAINS } from '../data/indianRailwaysData';
import { formatRailwayClock } from '../engine/worldTrafficEngine';
import { StationMasterOfficeScene } from '../three/StationMasterOfficeScene';
import {
  CareerRole,
  InterlockingRoomState,
  RadioChannel,
  RadioMessage,
  StationMasterDifficulty,
  StationTier,
  WorldTrainState,
} from '../types/railway';
import { WalkieTalkieRadio } from './WalkieTalkieRadio';

type SmTab = 'INCOMING' | 'PLATFORMS' | 'SIGNALS' | 'ROUTES' | 'COMMUNICATION';

interface StationMasterConsoleProps {
  interlocking: InterlockingRoomState;
  worldTrains: WorldTrainState[];
  selectedTier: StationTier;
  careerXp: number;
  simClockSeconds: number;
  paused: boolean;
  callsign: string;
  radioMessages: RadioMessage[];
  onSelectTier: (tier: StationTier) => void;
  onTogglePoint: (pointId: string) => void;
  onSetRoute: (routeId: string) => void;
  onTogglePause: () => void;
  onSendRadio: (channel: RadioChannel, text: string, priority?: 'NORMAL' | 'URGENT') => void;
  onSwitchRole: (role: CareerRole) => void;
  onExit: () => void;
}

const TUTORIAL_STEPS = [
  '1. Open "Incoming Trains" and select an approaching train.',
  '2. Click an available compatible platform (Green = Free) to allocate it.',
  '3. Open "Railway Signals" and click "Request Route Clearance" to clear Entry Signal.',
  '4. Watch the train arrive safely outside your 3D office window.',
  '5. Once ready to depart, clear the Platform Starter Signal or call the Guard on VHF.',
];

export const StationMasterConsole: React.FC<StationMasterConsoleProps> = ({
  interlocking,
  worldTrains,
  selectedTier,
  careerXp,
  simClockSeconds,
  paused,
  callsign,
  radioMessages,
  onSelectTier,
  onTogglePoint,
  onSetRoute,
  onTogglePause,
  onSendRadio,
  onSwitchRole,
  onExit,
}) => {
  const [activeTab, setActiveTab] = useState<SmTab>('INCOMING');
  const [difficulty, setDifficulty] = useState<StationMasterDifficulty>('BEGINNER');
  const [officeFocus, setOfficeFocus] = useState<'DESK' | 'WINDOW'>('DESK');
  const [hideMonitor, setHideMonitor] = useState(false);

  const [selectedTrainId, setSelectedTrainId] = useState<string>('');
  const [platformAllocations, setPlatformAllocations] = useState<Record<string, string>>({});
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'SUCCESS' | 'ERROR' | 'INFO';
    text: string;
  } | null>(null);
  const [selectedSignalId, setSelectedSignalId] = useState<string>('S1');
  const [tutorialActive, setTutorialActive] = useState(true);
  const [tutorialStep, setTutorialStep] = useState(0);

  // Build approaching/active trains list near this station (or fallback from worldTrains)
  const approachingTrains = useMemo(() => {
    const near = worldTrains
      .filter((t) => Math.abs(t.distanceKm - selectedTier.km) <= 22)
      .sort(
        (a, b) =>
          Math.abs(a.distanceKm - selectedTier.km) - Math.abs(b.distanceKm - selectedTier.km)
      )
      .slice(0, 6);
    return near;
  }, [worldTrains, selectedTier.km]);

  const activeTrain =
    approachingTrains.find((t) => t.id === selectedTrainId) || approachingTrains[0] || null;

  const platformSpecs = useMemo(
    () => [
      {
        id: 'PF-1',
        circuitId: 'T_PF1',
        label: 'Platform 1 (Up Loop)',
        direction: 'UP' as const,
        starterId: 'S6',
        entryRouteId: 'R_UP_HOME_PF1',
        exitRouteId: 'R_UP_START_PF1',
      },
      {
        id: 'PF-2',
        circuitId: 'T_PF2',
        label: 'Platform 2 (Up Main)',
        direction: 'UP' as const,
        starterId: 'S5',
        entryRouteId: 'R_UP_HOME_PF2',
        exitRouteId: 'R_UP_START_PF2',
      },
      {
        id: 'PF-3',
        circuitId: 'T_PF3',
        label: 'Platform 3 (Down Main)',
        direction: 'DOWN' as const,
        starterId: 'S3',
        entryRouteId: 'R_DN_HOME_PF3',
        exitRouteId: 'R_DN_START_PF3',
      },
      {
        id: 'PF-4',
        circuitId: 'T_PF4',
        label: 'Platform 4 (Down Loop)',
        direction: 'DOWN' as const,
        starterId: 'S4',
        entryRouteId: 'R_DN_HOME_PF4',
        exitRouteId: 'R_DN_START_PF4',
      },
    ],
    []
  );

  const occupiedCount = platformSpecs.filter((p) => {
    const c = interlocking.circuits.find((tc) => tc.id === p.circuitId);
    return Boolean(c?.occupiedBy);
  }).length;

  const delayedCount = approachingTrains.filter((t) => t.delayMin > 0).length;
  const nextArriving = approachingTrains.find((t) => t.speedKmh > 2) || approachingTrains[0];
  const nextDeparting =
    interlocking.trains.find((t) => t.status === 'HALTED' || t.status === 'DEPARTING') ||
    approachingTrains[1];

  const handleAllocatePlatform = (train: WorldTrainState, pfId: string) => {
    const pf = platformSpecs.find((p) => p.id === pfId);
    if (!pf) return;

    if (pf.direction !== train.direction) {
      setActionFeedback({
        type: 'ERROR',
        text: `Cannot allocate ${pfId}: ${train.trainNumber} runs ${train.direction}, but ${pfId} serves ${pf.direction} direction traffic.`,
      });
      return;
    }

    const circuit = interlocking.circuits.find((c) => c.id === pf.circuitId);
    if (circuit?.occupiedBy && circuit.occupiedBy !== train.trainNumber) {
      setActionFeedback({
        type: 'ERROR',
        text: `Cannot allocate ${pfId}: Platform currently occupied by ${circuit.occupiedBy}.`,
      });
      return;
    }

    setPlatformAllocations((prev) => ({ ...prev, [train.id]: pfId }));
    setActionFeedback({
      type: 'SUCCESS',
      text: `Platform allocated successfully: Train ${train.trainNumber} assigned to ${pfId}.`,
    });
    if (tutorialActive && tutorialStep < 2) setTutorialStep(2);
  };

  const explainSignalBlockReason = (routeId: string): string => {
    const route = KZJ_ROUTES.find((r) => r.id === routeId);
    if (!route) return 'Route definition unavailable.';
    for (const cid of route.trackCircuits) {
      const c = interlocking.circuits.find((x) => x.id === cid);
      if (c?.occupiedBy) {
        return `Cannot clear signal: Track section (${c.label}) is occupied by ${c.occupiedBy}.`;
      }
      if (c?.lockedRouteId && c.lockedRouteId !== routeId) {
        return `Cannot clear signal: Conflicting route already locked over ${c.label}.`;
      }
    }
    return 'Route clear for safe interlocking.';
  };

  const handleRequestRouteClearance = (routeId: string) => {
    const route = KZJ_ROUTES.find((r) => r.id === routeId);
    if (!route) return;
    const sig = interlocking.signals.find((s) => s.id === route.signalId);
    const alreadyActive = sig?.activeRouteId === route.id;

    if (!alreadyActive) {
      for (const cid of route.trackCircuits) {
        const c = interlocking.circuits.find((x) => x.id === cid);
        if (c?.occupiedBy) {
          setActionFeedback({
            type: 'ERROR',
            text: `Cannot clear signal: Track section (${c.label}) occupied by ${c.occupiedBy}.`,
          });
          return;
        }
        if (c?.lockedRouteId) {
          setActionFeedback({
            type: 'ERROR',
            text: `Cannot clear signal: Conflicting movement already locked on ${c.label}.`,
          });
          return;
        }
      }
    }

    onSetRoute(routeId);
    setActionFeedback({
      type: 'SUCCESS',
      text: alreadyActive
        ? `Signal ${route.signalId} restored to RED (Stop).`
        : `Route verified & cleared: ${route.label} (${route.targetAspect}). Points aligned automatically.`,
    });
    if (tutorialActive && !alreadyActive && tutorialStep < 3) setTutorialStep(3);
  };

  const signalHumanLabel = (sigId: string) => {
    if (sigId === 'S1') return 'Down Entry Home Signal (Arrival)';
    if (sigId === 'S2') return 'Up Entry Home Signal (Arrival)';
    if (sigId === 'S3') return 'Platform 3 Departure Starter';
    if (sigId === 'S4') return 'Platform 4 Loop Departure Starter';
    if (sigId === 'S5') return 'Platform 2 Departure Starter';
    return 'Platform 1 Loop Departure Starter';
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#070B12] text-slate-100">
      {/* Full 3D Station Master Office Overlooking Live 3D Platforms & Trains */}
      <StationMasterOfficeScene
        interlocking={interlocking}
        selectedTier={selectedTier}
        simClockSeconds={simClockSeconds}
        viewFocus={officeFocus}
      />

      {/* Top Office Status Strip */}
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
        <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 bg-[#0B0F17]/94 border border-slate-700/80 rounded-xl px-4 py-2.5 shadow-2xl">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors shrink-0"
              title="Return to Dispatch Hub"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold text-slate-50 truncate">
                {selectedTier.stationName} ({selectedTier.stationCode}) · Station Master Office
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-300 font-mono tabular-nums">
                <span>{formatRailwayClock(simClockSeconds)} IST</span>
                <span aria-hidden="true">·</span>
                <span>Platforms {occupiedCount}/4 Occupied</span>
                <span aria-hidden="true">·</span>
                <span>
                  Next Arrival:{' '}
                  <strong className="text-amber-400">
                    {nextArriving ? nextArriving.trainNumber : 'None'}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Next Departure:{' '}
                  <strong className="text-emerald-400">
                    {nextDeparting ? nextDeparting.trainNumber : 'None'}
                  </strong>
                </span>
                {delayedCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300">{delayedCount} Delayed</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {/* Difficulty Switcher */}
            <div className="flex items-center bg-[#080C13] border border-slate-700 rounded-lg p-0.5">
              {(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as StationMasterDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`px-2 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
                    difficulty === d
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {d.charAt(0) + d.slice(1).toLowerCase()}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOfficeFocus((f) => (f === 'DESK' ? 'WINDOW' : 'DESK'))}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5 text-sky-400" />
              <span>{officeFocus === 'DESK' ? 'Look Out Window' : 'Sit at Desk'}</span>
            </button>

            <button
              type="button"
              onClick={() => setHideMonitor((h) => !h)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap"
            >
              {hideMonitor ? 'Show Computer Screen' : 'Inspect 3D Office'}
            </button>

            <button
              type="button"
              onClick={() => setTutorialActive((t) => !t)}
              className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1 whitespace-nowrap ${
                tutorialActive
                  ? 'bg-sky-500/25 border border-sky-400 text-sky-200'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Guide</span>
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100"
              title={paused ? 'Resume' : 'Pause'}
            >
              {paused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4 text-amber-400" />}
            </button>

            <button
              type="button"
              onClick={() => onSwitchRole('CONTROL_ROOM')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 whitespace-nowrap"
            >
              Control Room
            </button>

            <button
              type="button"
              onClick={() => onSwitchRole('LOCO_PILOT')}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold whitespace-nowrap"
            >
              Drive Train
            </button>
          </div>
        </header>

        {/* Simplified Interactive Station Master Computer Interface */}
        {!hideMonitor && (
          <div className="pointer-events-auto my-auto mx-auto w-full max-w-6xl bg-[#0B0F17]/94 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
            {/* Station Posting Tier Bar & Guided Tutorial Helper */}
            <div className="px-4 py-2.5 bg-[#0F1623] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {STATION_TIERS.map((tier) => {
                  const unlocked = careerXp >= tier.requiredXp;
                  const active = selectedTier.id === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onSelectTier(tier)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : unlocked
                          ? 'bg-slate-800/80 text-slate-300 hover:text-white'
                          : 'bg-slate-900 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      L{tier.tierLevel} · {tier.stationName}
                    </button>
                  );
                })}
              </div>

              {tutorialActive && (
                <div className="flex items-center gap-2 text-xs text-sky-200 bg-sky-950/60 border border-sky-700/60 rounded-lg px-3 py-1.5">
                  <span className="font-semibold text-sky-300">Guided Step:</span>
                  <span>{TUTORIAL_STEPS[tutorialStep]}</span>
                  <button
                    type="button"
                    onClick={() =>
                      railwayAudio.speakRadio(TUTORIAL_STEPS[tutorialStep], true)
                    }
                    className="p-1 rounded hover:bg-sky-800/60 text-sky-300"
                    title="Read Step Aloud"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTutorialStep((s) => (s + 1) % TUTORIAL_STEPS.length)
                    }
                    className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>

            {/* Five Large, Clearly Labelled Main Screen Controls */}
            <nav className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-3 bg-[#090D14] border-b border-slate-800">
              {(
                [
                  ['INCOMING', '1. Incoming Trains', TrainFront],
                  ['PLATFORMS', '2. Platforms', Layers],
                  ['SIGNALS', '3. Railway Signals', ShieldCheck],
                  ['ROUTES', '4. Track Routes', GitBranch],
                  ['COMMUNICATION', '5. Communication', Radio],
                ] as [SmTab, string, typeof TrainFront][]
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`py-3 px-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors border ${
                    activeTab === id
                      ? 'bg-amber-500 border-amber-400 text-slate-950 font-bold'
                      : 'bg-[#121926] border-slate-800 text-slate-200 hover:border-amber-500/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </nav>

            {/* Feedback Notification Strip */}
            {actionFeedback && (
              <div
                className={`mx-4 mt-3 px-4 py-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                  actionFeedback.type === 'ERROR'
                    ? 'bg-red-950/70 border-red-600/80 text-red-100'
                    : actionFeedback.type === 'SUCCESS'
                    ? 'bg-emerald-950/70 border-emerald-600/80 text-emerald-100'
                    : 'bg-[#121926] border-slate-700 text-slate-200'
                }`}
              >
                {actionFeedback.type === 'ERROR' ? (
                  <AlertOctagon className="w-4 h-4 text-red-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                <span className="font-medium">{actionFeedback.text}</span>
              </div>
            )}

            {/* Main Screen Content Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {/* TAB 1: INCOMING TRAINS */}
              {activeTab === 'INCOMING' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-6 space-y-2.5">
                    <h2 className="text-sm font-semibold text-slate-100">
                      Approaching & Yard Trains ({selectedTier.stationName})
                    </h2>
                    {approachingTrains.length === 0 ? (
                      <p className="text-xs text-slate-400 p-4 rounded-xl bg-[#121926] border border-slate-800">
                        No trains within 22 km right now. Traffic is continuously running on the 24-hour schedule.
                      </p>
                    ) : (
                      approachingTrains.map((tr) => {
                        const isSelected = activeTrain?.id === tr.id;
                        const distKm = Math.abs(tr.distanceKm - selectedTier.km);
                        const etaMin =
                          tr.speedKmh > 5
                            ? Math.max(1, Math.round((distKm / tr.speedKmh) * 60))
                            : 0;
                        const allocated = platformAllocations[tr.id] || tr.assignedPlatform;
                        return (
                          <button
                            key={tr.id}
                            type="button"
                            onClick={() => {
                              setSelectedTrainId(tr.id);
                              if (tutorialActive && tutorialStep === 0) setTutorialStep(1);
                            }}
                            className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                              isSelected
                                ? 'bg-amber-500/15 border-amber-500'
                                : 'bg-[#121926] border-slate-800 hover:border-slate-600'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-display text-base font-bold text-slate-50">
                                TRAIN {tr.trainNumber} – {tr.name.toUpperCase()}
                              </div>
                              <span className="text-xs font-mono text-amber-400 tabular-nums">
                                {tr.direction} · {distKm.toFixed(1)} km away
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-300 font-mono tabular-nums">
                              <span>{tr.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {tr.speedKmh < 3 ? 'Halted' : `ETA ${etaMin} min (${tr.speedKmh} km/h)`}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-400">Platform {allocated}</span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Selected Train Details & Guided Platform Allocation */}
                  <div className="lg:col-span-6 bg-[#121926] border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
                    {activeTrain ? (
                      <>
                        <div className="space-y-3">
                          <div className="text-xs font-mono text-amber-400">
                            Selected Train Details · Priority {activeTrain.priority}
                          </div>
                          <h3 className="font-display text-2xl font-bold text-slate-50">
                            TRAIN {activeTrain.trainNumber} – {activeTrain.name}
                          </h3>
                          {(() => {
                            const refTrain = TRAINS.find(
                              (t) => t.number === activeTrain.trainNumber
                            );
                            return (
                              <div className="grid grid-cols-2 gap-3 text-xs bg-[#0B0F17] border border-slate-800 rounded-xl p-3">
                                <div>
                                  <div className="text-slate-400">Origin / Destination</div>
                                  <div className="text-slate-100 font-semibold mt-0.5">
                                    {refTrain
                                      ? `${refTrain.originCode} → ${refTrain.destinationCode}`
                                      : `${activeTrain.direction} Corridor Service`}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-slate-400">Current Status</div>
                                  <div className="text-slate-100 font-semibold mt-0.5">
                                    {activeTrain.status.replace(/_/g, ' ')}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-slate-400">Distance & Speed</div>
                                  <div className="text-slate-100 font-mono tabular-nums mt-0.5">
                                    {Math.abs(activeTrain.distanceKm - selectedTier.km).toFixed(1)} km · {activeTrain.speedKmh} km/h
                                  </div>
                                </div>
                                <div>
                                  <div className="text-slate-400">Delay Status</div>
                                  <div className="text-slate-100 font-mono tabular-nums mt-0.5">
                                    {activeTrain.delayMin > 0
                                      ? `+${activeTrain.delayMin} min late`
                                      : 'On Time'}
                                  </div>
                                </div>
                              </div>
                            );
                          })()}

                          <div>
                            <div className="text-xs font-semibold text-slate-200 mb-2">
                              Choose a Compatible Available Platform:
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {platformSpecs.map((pf) => {
                                const tc = interlocking.circuits.find(
                                  (c) => c.id === pf.circuitId
                                );
                                const occupied = Boolean(tc?.occupiedBy);
                                const compatible = pf.direction === activeTrain.direction;
                                const isChosen =
                                  (platformAllocations[activeTrain.id] ||
                                    activeTrain.assignedPlatform) === pf.id;
                                return (
                                  <button
                                    key={pf.id}
                                    type="button"
                                    onClick={() => handleAllocatePlatform(activeTrain, pf.id)}
                                    className={`p-3 rounded-xl border text-left transition-colors ${
                                      isChosen
                                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-100'
                                        : !compatible
                                        ? 'bg-[#0B0F17] border-slate-800 text-slate-500'
                                        : occupied
                                        ? 'bg-red-950/30 border-red-800/60 text-red-200'
                                        : 'bg-[#0B0F17] border-slate-700 hover:border-amber-500 text-slate-100'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between text-xs font-bold">
                                      <span>{pf.id}</span>
                                      <span>
                                        {occupied
                                          ? 'OCCUPIED'
                                          : !compatible
                                          ? `${pf.direction} ONLY`
                                          : 'FREE'}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-slate-400 mt-0.5">
                                      {pf.label}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveTab('SIGNALS')}
                          className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2"
                        >
                          <span>Proceed to Railway Signals Clearance</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <p className="text-xs text-slate-400">Select an incoming train to manage.</p>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: PLATFORMS */}
              {activeTab === 'PLATFORMS' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {platformSpecs.map((pf) => {
                    const tc = interlocking.circuits.find((c) => c.id === pf.circuitId);
                    const occupant = tc?.occupiedBy;
                    const reservedBy = approachingTrains.find(
                      (t) => (platformAllocations[t.id] || t.assignedPlatform) === pf.id
                    );
                    const status: 'OCCUPIED' | 'RESERVED' | 'FREE' = occupant
                      ? 'OCCUPIED'
                      : reservedBy
                      ? 'RESERVED'
                      : 'FREE';

                    return (
                      <div
                        key={pf.id}
                        className="bg-[#121926] border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-display text-xl font-bold text-slate-50">
                              {pf.label}
                            </div>
                            <div className="text-xs text-slate-400">
                              Direction: {pf.direction} Corridor
                            </div>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold ${
                              status === 'OCCUPIED'
                                ? 'bg-red-600 text-white'
                                : status === 'RESERVED'
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-emerald-600 text-white'
                            }`}
                          >
                            {status}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-lg p-3">
                          <div>
                            <div className="text-slate-400">Current Train</div>
                            <div className="font-mono font-semibold text-slate-100 mt-0.5">
                              {occupant || 'Platform Clear'}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-400">Next Arriving</div>
                            <div className="font-mono font-semibold text-amber-400 mt-0.5">
                              {reservedBy ? `${reservedBy.trainNumber}` : 'None Scheduled'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-slate-400">
                            Departure Signal:{' '}
                            <strong className="text-slate-200">
                              {interlocking.signals.find((s) => s.id === pf.starterId)?.aspect}
                            </strong>
                          </span>
                          {occupant ? (
                            <button
                              type="button"
                              onClick={() => handleRequestRouteClearance(pf.exitRouteId)}
                              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                            >
                              Clear Departure Signal
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRequestRouteClearance(pf.entryRouteId)}
                              className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                            >
                              Request Arrival Clearance
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 3: RAILWAY SIGNALS */}
              {activeTab === 'SIGNALS' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 space-y-2">
                    <h2 className="text-sm font-semibold text-slate-100 mb-2">
                      Select Signal to Manage
                    </h2>
                    {interlocking.signals.map((sig) => {
                      const isSel = selectedSignalId === sig.id;
                      const dotColor =
                        sig.aspect === 'GREEN'
                          ? 'bg-emerald-500'
                          : sig.aspect === 'RED'
                          ? 'bg-red-500'
                          : 'bg-amber-400';
                      return (
                        <button
                          key={sig.id}
                          type="button"
                          onClick={() => setSelectedSignalId(sig.id)}
                          className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-colors ${
                            isSel
                              ? 'bg-amber-500/15 border-amber-500'
                              : 'bg-[#121926] border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-semibold text-slate-100">
                              {signalHumanLabel(sig.id)}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {sig.direction === 'RIGHT' ? 'Down Line' : 'Up Line'} · Aspect:{' '}
                              {sig.aspect}
                            </div>
                          </div>
                          <span className={`w-3.5 h-3.5 rounded-full ${dotColor}`} />
                        </button>
                      );
                    })}
                  </div>

                  <div className="lg:col-span-7 bg-[#121926] border border-slate-800 rounded-xl p-5 space-y-4">
                    {(() => {
                      const sig = interlocking.signals.find((s) => s.id === selectedSignalId);
                      const routes = KZJ_ROUTES.filter((r) => r.signalId === selectedSignalId);
                      if (!sig) return null;
                      return (
                        <>
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="text-xs text-amber-400 font-semibold">
                                Guided Signal Control
                              </div>
                              <h3 className="font-display text-2xl font-bold text-slate-50">
                                {signalHumanLabel(sig.id)}
                              </h3>
                            </div>
                            <span
                              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
                                sig.aspect === 'GREEN'
                                  ? 'bg-emerald-600 text-white'
                                  : sig.aspect === 'RED'
                                  ? 'bg-red-600 text-white'
                                  : 'bg-amber-500 text-slate-950'
                              }`}
                            >
                              {sig.aspect === 'RED' ? 'STOP (RED)' : `PROCEED (${sig.aspect})`}
                            </span>
                          </div>

                          <div className="space-y-3">
                            {routes.map((rt) => {
                              const isCleared = sig.activeRouteId === rt.id;
                              const checkMsg = explainSignalBlockReason(rt.id);
                              const isSafe = checkMsg.startsWith('Route clear');
                              return (
                                <div
                                  key={rt.id}
                                  className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 space-y-2.5"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                      <div className="text-sm font-semibold text-slate-100">
                                        {rt.platform
                                          ? `Route into ${rt.platform}`
                                          : 'Departure onto Main Corridor'}
                                      </div>
                                      <div className="text-xs text-slate-400 mt-0.5">
                                        Safety Check: {isCleared ? 'Route Locked & Cleared' : checkMsg}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleRequestRouteClearance(rt.id)}
                                      className={`px-4 py-2.5 rounded-lg text-xs font-bold transition-colors ${
                                        isCleared
                                          ? 'bg-red-600 hover:bg-red-500 text-white'
                                          : isSafe
                                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                      }`}
                                    >
                                      {isCleared
                                        ? 'Set Signal Back to Stop'
                                        : 'Request Route Clearance'}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* TAB 4: TRACK ROUTES (Clean Visual Schematic + Guided Setting) */}
              {activeTab === 'ROUTES' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-100">
                        Visual Station Track Diagram & Automatic Route Setting
                      </h2>
                      <p className="text-xs text-slate-400">
                        Choose a route below — interlocking points align automatically with fail-safe protection.
                      </p>
                    </div>
                  </div>

                  <div className="w-full overflow-x-auto bg-[#06090F] border border-slate-800 rounded-xl p-3">
                    <svg viewBox="0 0 980 320" className="w-full min-w-[680px] h-auto select-none">
                      {interlocking.circuits.map((tc) => {
                        const stroke = tc.occupiedBy
                          ? '#EF4444'
                          : tc.lockedRouteId
                          ? '#10B981'
                          : '#475569';
                        return (
                          <g key={tc.id}>
                            <line
                              x1={tc.x1}
                              y1={tc.y1}
                              x2={tc.x2}
                              y2={tc.y2}
                              stroke={stroke}
                              strokeWidth={tc.occupiedBy || tc.lockedRouteId ? 7 : 4}
                              strokeLinecap="round"
                            />
                            <text
                              x={(tc.x1 + tc.x2) / 2}
                              y={tc.y1 - 12}
                              textAnchor="middle"
                              fill="#94A3B8"
                              fontSize="10"
                              fontFamily="Plus Jakarta Sans, sans-serif"
                            >
                              {tc.label}
                            </text>
                            {tc.occupiedBy && (
                              <g>
                                <rect
                                  x={(tc.x1 + tc.x2) / 2 - 42}
                                  y={tc.y1 - 10}
                                  width="84"
                                  height="20"
                                  rx="4"
                                  fill="#B91C1C"
                                />
                                <text
                                  x={(tc.x1 + tc.x2) / 2}
                                  y={tc.y1 + 4}
                                  textAnchor="middle"
                                  fill="#FFFFFF"
                                  fontSize="11"
                                  fontWeight="bold"
                                  fontFamily="JetBrains Mono, monospace"
                                >
                                  {tc.occupiedBy}
                                </text>
                              </g>
                            )}
                          </g>
                        );
                      })}
                      <rect x="360" y="146" width="280" height="24" rx="4" fill="#1E293B" />
                      <text x="500" y="162" textAnchor="middle" fill="#CBD5E1" fontSize="11">
                        {selectedTier.stationName} Platforms
                      </text>
                    </svg>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {KZJ_ROUTES.map((rt) => {
                      const sig = interlocking.signals.find((s) => s.id === rt.signalId);
                      const active = sig?.activeRouteId === rt.id;
                      return (
                        <button
                          key={rt.id}
                          type="button"
                          onClick={() => handleRequestRouteClearance(rt.id)}
                          className={`p-3 rounded-xl border text-left text-xs transition-colors ${
                            active
                              ? 'bg-emerald-600/20 border-emerald-500 text-emerald-100'
                              : 'bg-[#121926] border-slate-800 hover:border-amber-500 text-slate-200'
                          }`}
                        >
                          <div className="font-semibold">{rt.label}</div>
                          <div className="text-[11px] text-slate-400 mt-1">
                            {active ? 'Route Active · Click to Cancel' : 'Confirm Route Setting'}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {difficulty === 'ADVANCED' && (
                    <div className="pt-3 border-t border-slate-800">
                      <div className="text-xs font-semibold text-slate-300 mb-2">
                        Advanced Manual Point Controls
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {interlocking.points.map((pt) => (
                          <button
                            key={pt.id}
                            type="button"
                            onClick={() => onTogglePoint(pt.id)}
                            className="px-3 py-2 rounded-lg bg-[#121926] border border-slate-700 text-xs flex items-center justify-between"
                          >
                            <span>{pt.name}</span>
                            <span className="font-mono font-bold text-amber-400">{pt.position}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: SIMPLE COMMUNICATION */}
              {activeTab === 'COMMUNICATION' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 space-y-3">
                    <h2 className="text-sm font-semibold text-slate-100">
                      Direct Station Radio Desk
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          onSendRadio(
                            'CH-2 Station Master',
                            `SM ${selectedTier.stationCode} calling ${activeTrain?.trainNumber || '12727'} Loco Pilot: Platform allocated, watch Home Signal for clearance, over.`
                          )
                        }
                        className="py-3.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2"
                      >
                        <PhoneCall className="w-4 h-4" />
                        <span>Call Loco Pilot</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onSendRadio(
                            'CH-1 Cab-Guard',
                            `SM ${selectedTier.stationCode} calling Guard (${activeTrain?.trainNumber || '12727'}): Verify brake continuity and prepare All-Right signal on Starter clearance, over.`
                          )
                        }
                        className="py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2"
                      >
                        <PhoneCall className="w-4 h-4" />
                        <span>Call Guard</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onSendRadio(
                            'CH-3 Section Control',
                            `SM ${selectedTier.stationCode} to Section Control: Requesting overtake confirmation for Express traffic on Main Line, over.`
                          )
                        }
                        className="py-3.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-2"
                      >
                        <PhoneCall className="w-4 h-4" />
                        <span>Call Control Room</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const latest = radioMessages[radioMessages.length - 1];
                          if (latest) railwayAudio.speakRadio(latest.text, true);
                        }}
                        className="py-3.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold flex items-center justify-center gap-2"
                      >
                        <Volume2 className="w-4 h-4 text-amber-400" />
                        <span>Receive / Read Latest</span>
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-7 flex justify-end">
                    <WalkieTalkieRadio
                      messages={radioMessages}
                      role="STATION_MASTER"
                      callsign={callsign}
                      trainNumber={activeTrain?.trainNumber || '12727'}
                      nextStationName={selectedTier.stationName}
                      onSend={onSendRadio}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Quiet 3D Office Drag Hint when Monitor is Hidden */}
        {hideMonitor && (
          <div className="pointer-events-auto mx-auto mb-4 px-4 py-2 rounded-xl bg-[#0B0F17]/90 border border-slate-700 text-xs text-slate-300">
            Drag anywhere to look around the 3D Station Master Office and watch live trains outside the platform window.
          </div>
        )}
      </div>
    </div>
  );
};

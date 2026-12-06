import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Eye,
  GitBranch,
  Layers,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TrainFront,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { KZJ_ROUTES, STATION_TIERS } from '../data/indianRailwaysData';
import {
  computeDispatchAdvice,
  formatRailwayClock,
  resolveActiveTrainIdentity,
} from '../engine/worldTrafficEngine';
import { StationMasterOfficeScene } from '../three/StationMasterOfficeScene';
import {
  ActivityLogEntry,
  CareerProfile,
  ControlRoomSection,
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
import {
  CareerModeView,
  CommunicationCentreView,
  IncidentsView,
  OperationsOverviewView,
  PlatformManagementView,
  ReportsView,
  SignalsAndPointsView,
  TimetableView,
  TrainMovementsView,
} from './ControlRoomViews';
import { LiveTrackDiagram } from './LiveTrackDiagram';

interface ControlRoomWorkspaceProps {
  interlocking: InterlockingRoomState;
  trains: WorldTrainState[];
  selectedTier: StationTier;
  career: CareerProfile;
  simClockSeconds: number;
  timeScale: 1 | 5 | 20;
  paused: boolean;
  muted: boolean;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  radioMessages: RadioMessage[];
  overtakeLog: string[];
  activityLog: ActivityLogEntry[];
  platformAllocations: Record<string, string>;
  activeScenario: ScenarioDef | null;
  scenarioCompleted: boolean;
  selectedTrainId: string | null;
  onSelectTrain: (trainId: string) => void;
  onAllocatePlatform: (trainId: string, platformId: string) => void;
  onSelectTier: (tier: StationTier) => void;
  onStartScenario: (scn: ScenarioDef) => void;
  onTogglePoint: (pointId: string) => { error?: string } | void;
  onSetRoute: (routeId: string) => { error?: string; cancelled?: boolean; verificationSteps?: string[] } | void;
  onAuthorizeCallingOn: (routeId: string) => { error?: string } | void;
  onRepairSignalFault: (signalId: string) => void;
  onToggleCircuitBlock: (circuitId: string) => { error?: string } | void;
  onSetSignallingSystem: (sys: SignallingSystemType) => void;
  onChangeWeather: (w: WeatherMode) => void;
  onChangeTime: (t: TimeOfDay) => void;
  onSetTimeScale: (scale: 1 | 5 | 20) => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onSaveShift: () => void;
  onResetShift: () => void;
  onSendRadio: (
    channel: RadioChannel,
    text: string,
    priority?: 'NORMAL' | 'URGENT',
    targetTrainNumber?: string,
    targetRole?: StaffVoiceRole
  ) => void;
  onPlayAnnouncement: (trainNumber: string, trainName: string, platform: string) => void;
}

const NAV_ITEMS: Array<{ id: ControlRoomSection; label: string; icon: typeof Compass }> = [
  { id: 'LIVE_DIAGRAM', label: 'Live Track Diagram', icon: Compass },
  { id: 'OPERATIONS_OVERVIEW', label: 'Operations Overview', icon: LayoutDashboard },
  { id: 'TRAIN_MOVEMENTS', label: 'Train Movements', icon: TrainFront },
  { id: 'PLATFORM_MANAGEMENT', label: 'Platform Management', icon: Layers },
  { id: 'SIGNALS_POINTS', label: 'Signals and Points', icon: ShieldCheck },
  { id: 'TIMETABLE', label: 'Timetable', icon: Clock },
  { id: 'COMMUNICATION', label: 'Communication Centre', icon: Radio },
  { id: 'INCIDENTS', label: 'Incidents', icon: ShieldAlert },
  { id: 'REPORTS', label: 'Reports', icon: BarChart3 },
  { id: 'CAREER_MODE', label: 'Career Mode', icon: Award },
];

export const ControlRoomWorkspace: React.FC<ControlRoomWorkspaceProps> = ({
  interlocking,
  trains,
  selectedTier,
  career,
  simClockSeconds,
  timeScale,
  paused,
  muted,
  weather,
  timeOfDay,
  radioMessages,
  overtakeLog,
  activityLog,
  platformAllocations,
  activeScenario,
  scenarioCompleted,
  selectedTrainId,
  onSelectTrain,
  onAllocatePlatform,
  onSelectTier,
  onStartScenario,
  onTogglePoint,
  onSetRoute,
  onAuthorizeCallingOn,
  onRepairSignalFault,
  onToggleCircuitBlock,
  onSetSignallingSystem,
  onChangeWeather,
  onChangeTime,
  onSetTimeScale,
  onToggleMute,
  onTogglePause,
  onSaveShift,
  onResetShift,
  onSendRadio,
  onPlayAnnouncement,
}) => {
  const [section, setSection] = useState<ControlRoomSection>('LIVE_DIAGRAM');
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [bottomCollapsed, setBottomCollapsed] = useState(false);
  const [show3dPreview, setShow3dPreview] = useState(false);
  const [cameraView, setCameraView] = useState<StationCameraView>('WINDOW');

  const [selectedPlatformId, setSelectedPlatformId] = useState<string | null>(null);
  const [selectedSignalId, setSelectedSignalId] = useState<string | null>('S1');
  const [routeFeedback, setRouteFeedback] = useState<{
    type: 'SUCCESS' | 'ERROR' | 'INFO';
    text: string;
    steps?: string[];
  } | null>(null);

  const [activityFilter, setActivityFilter] = useState<'ALL' | ActivityLogEntry['category']>('ALL');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [saveConfirmMsg, setSaveConfirmMsg] = useState<string | null>(null);

  const approachingTrains = useMemo(
    () =>
      trains
        .filter((t) => Math.abs(t.distanceKm - selectedTier.km) <= 22)
        .sort(
          (a, b) =>
            Math.abs(a.distanceKm - selectedTier.km) - Math.abs(b.distanceKm - selectedTier.km)
        ),
    [trains, selectedTier.km]
  );

  const selectedTrain = useMemo(
    () => trains.find((t) => t.id === selectedTrainId) || approachingTrains[0] || null,
    [trains, selectedTrainId, approachingTrains]
  );

  const selectedIdentity = useMemo(
    () => resolveActiveTrainIdentity(trains, selectedTrain?.trainNumber),
    [trains, selectedTrain?.trainNumber]
  );

  const adviceList = useMemo(
    () => computeDispatchAdvice(interlocking, approachingTrains, selectedTier.km),
    [interlocking, approachingTrains, selectedTier.km]
  );

  const faultedCount = interlocking.signals.filter((s) => s.faulted).length;
  const blockedCount = interlocking.circuits.filter((c) => c.blockedForMaintenance).length;
  const waitingCount = approachingTrains.filter((t) => t.status === 'SIGNAL_WAIT').length;

  const operationalStatus =
    faultedCount > 0 || blockedCount > 0
      ? { label: 'Alert', tone: 'text-orange-400', dot: 'bg-orange-500' }
      : waitingCount > 0 || weather === 'FOG' || weather === 'THUNDERSTORM'
      ? { label: 'Caution', tone: 'text-amber-400', dot: 'bg-amber-400' }
      : { label: 'Nominal', tone: 'text-emerald-400', dot: 'bg-emerald-500' };

  const notifications = useMemo(() => {
    const items: Array<{ id: string; title: string; detail: string; urgent: boolean }> = [];
    interlocking.signals
      .filter((s) => s.faulted)
      .forEach((s) =>
        items.push({
          id: `n-sig-${s.id}`,
          title: `Signal Fault: ${s.name}`,
          detail: s.faultReason || 'Requires S&T repair or Calling-On.',
          urgent: true,
        })
      );
    interlocking.circuits
      .filter((c) => c.blockedForMaintenance)
      .forEach((c) =>
        items.push({
          id: `n-blk-${c.id}`,
          title: `Track Blocked: ${c.label}`,
          detail: c.blockReason || 'Maintenance block active.',
          urgent: true,
        })
      );
    approachingTrains
      .filter((t) => t.status === 'SIGNAL_WAIT' && Math.abs(t.distanceKm - selectedTier.km) < 2.2)
      .forEach((t) =>
        items.push({
          id: `n-wait-${t.id}`,
          title: `${t.trainNumber} Waiting at Signal`,
          detail: `${t.name} (${t.direction}) awaiting clearance for ${platformAllocations[t.id] || t.assignedPlatform}.`,
          urgent: false,
        })
      );
    return items;
  }, [interlocking.signals, interlocking.circuits, approachingTrains, selectedTier.km, platformAllocations]);

  const handleDirectRouteRequest = (
    train: WorldTrainState,
    routeId: string,
    platformId?: string
  ) => {
    if (platformId) {
      onAllocatePlatform(train.id, platformId);
    }
    const res = onSetRoute(routeId);
    if (res && res.error) {
      setRouteFeedback({ type: 'ERROR', text: res.error });
    } else if (res && res.cancelled) {
      setRouteFeedback({
        type: 'INFO',
        text: `Route ${routeId} cancelled and signal restored to RED.`,
      });
    } else {
      setRouteFeedback({
        type: 'SUCCESS',
        text: `Safe route established for Train ${train.trainNumber} (${train.name}).`,
        steps: res?.verificationSteps,
      });
    }
  };

  const handleDiagramPointToggle = (pointId: string) => {
    const res = onTogglePoint(pointId);
    if (res && res.error) {
      setRouteFeedback({ type: 'ERROR', text: res.error });
    } else {
      setRouteFeedback({
        type: 'INFO',
        text: `Railway point ${pointId} switched and point detection verified.`,
      });
    }
  };

  const handleDiagramCallingOn = (routeId: string) => {
    const res = onAuthorizeCallingOn(routeId);
    if (res && res.error) {
      setRouteFeedback({ type: 'ERROR', text: res.error });
    } else {
      setRouteFeedback({
        type: 'SUCCESS',
        text: 'Calling-On Subsidiary Signal authorized (15 km/h restricted entry).',
      });
    }
  };

  const filteredActivities = useMemo(() => {
    if (activityFilter === 'ALL') return activityLog;
    return activityLog.filter((a) => a.category === activityFilter);
  }, [activityLog, activityFilter]);

  const sharedViewProps = {
    interlocking,
    trains,
    selectedTier,
    career,
    simClockSeconds,
    weather,
    timeOfDay,
    cameraView,
    platformAllocations,
    selectedTrainId: selectedTrain?.id || null,
    radioMessages,
    overtakeLog,
    activeScenario,
    scenarioCompleted,
    onChangeCameraView: setCameraView,
    onSelectTrain,
    onJumpToDiagram: (trainId?: string) => {
      if (trainId) onSelectTrain(trainId);
      setSection('LIVE_DIAGRAM');
    },
    onAllocatePlatform,
    onSetRoute: (routeId: string) => {
      const res = onSetRoute(routeId);
      if (res && res.error) setRouteFeedback({ type: 'ERROR', text: res.error });
      else if (res?.cancelled) setRouteFeedback({ type: 'INFO', text: 'Route cancelled, signal set to RED.' });
      else setRouteFeedback({ type: 'SUCCESS', text: `Route ${routeId} verified & cleared.`, steps: res?.verificationSteps });
    },
    onTogglePoint: handleDiagramPointToggle,
    onAuthorizeCallingOn: handleDiagramCallingOn,
    onRepairSignalFault,
    onToggleCircuitBlock: (cid: string) => {
      const res = onToggleCircuitBlock(cid);
      if (res && res.error) setRouteFeedback({ type: 'ERROR', text: res.error });
    },
    onSetSignallingSystem,
    onPlayAnnouncement,
    onSendRadio,
    onSelectTier,
    onStartScenario: (scn: ScenarioDef) => {
      onStartScenario(scn);
      setSection('LIVE_DIAGRAM');
    },
  };

  const currentTrainSignal = selectedTrain?.currentSignalId
    ? interlocking.signals.find((s) => s.id === selectedTrain.currentSignalId)
    : null;
  const currentTrainRoute = selectedTrain?.currentRouteId
    ? KZJ_ROUTES.find((r) => r.id === selectedTrain.currentRouteId)
    : null;

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#070B12] text-slate-100 flex flex-col">
      {/* ZONE 1: CONTROL ROOM TOP BAR */}
      <header className="h-14 shrink-0 bg-[#0B111C]/95 backdrop-blur-md border-b border-slate-800 px-3 sm:px-5 flex items-center justify-between gap-4 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-xl font-bold tracking-wide text-slate-50 whitespace-nowrap shrink-0">
            RailSanchalan
          </span>
          <span className="text-slate-600 hidden sm:inline">/</span>
          <select
            value={selectedTier.id}
            onChange={(e) => {
              const t = STATION_TIERS.find((x) => x.id === e.target.value);
              if (t && career.xp >= t.requiredXp) onSelectTier(t);
            }}
            aria-label="Active station posting"
            className="bg-[#11192A] border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-semibold text-amber-400 truncate max-w-[200px]"
          >
            {STATION_TIERS.map((st) => (
              <option key={st.id} value={st.id} disabled={career.xp < st.requiredXp}>
                {st.stationName} ({st.stationCode}) {career.xp < st.requiredXp ? `[${st.requiredXp} XP]` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-xs shrink-0">
          {/* Date & Live Simulation Clock */}
          <div className="hidden md:flex items-center gap-2 bg-[#101827] border border-slate-800 rounded-lg px-3 py-1 font-mono tabular-nums text-slate-200">
            <span className="text-slate-400">06 Dec 2026</span>
            <span className="text-slate-600">·</span>
            <span className="font-semibold text-amber-300">{formatRailwayClock(simClockSeconds)} IST</span>
          </div>

          {/* Weather Selector */}
          <select
            value={weather}
            onChange={(e) => onChangeWeather(e.target.value as WeatherMode)}
            aria-label="Weather condition"
            className="bg-[#101827] border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-200 hidden sm:block"
          >
            <option value="CLEAR">Clear Sky</option>
            <option value="LIGHT_RAIN">Light Rain</option>
            <option value="MONSOON">Heavy Rain</option>
            <option value="THUNDERSTORM">Thunderstorm</option>
            <option value="FOG">Dense Fog</option>
            <option value="MIST">Morning Mist</option>
            <option value="SUMMER_HEAT">Summer Heat</option>
          </select>

          {/* Operational Status */}
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#101827] border border-slate-800">
            <span className={`w-2 h-2 rounded-full ${operationalStatus.dot}`} />
            <span className={`font-semibold ${operationalStatus.tone}`}>{operationalStatus.label}</span>
          </div>

          {/* Player Rank */}
          <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-300 font-mono whitespace-nowrap">
            <span>{career.smRank}</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-400 font-semibold">{career.xp} XP</span>
          </div>

          {/* Pause / Mute Quick Controls */}
          <button
            type="button"
            onClick={onToggleMute}
            className="p-1.5 rounded-lg bg-[#101827] border border-slate-800 hover:border-slate-600 text-slate-200"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            className="p-1.5 rounded-lg bg-[#101827] border border-slate-800 hover:border-slate-600 text-slate-200"
            title={paused ? 'Resume Simulation' : 'Pause Simulation'}
          >
            {paused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4 text-amber-400" />}
          </button>

          {/* Notifications Popover Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowNotifications((n) => !n);
                setShowSettings(false);
              }}
              className="p-1.5 rounded-lg bg-[#101827] border border-slate-800 hover:border-slate-600 text-slate-200 flex items-center gap-1"
              title="Station Notifications"
            >
              <Bell className="w-4 h-4 text-amber-400" />
              {notifications.length > 0 && (
                <span className="font-mono text-[11px] font-bold text-amber-300">
                  {notifications.length}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-[#0D1422] border border-slate-700 rounded-xl shadow-2xl p-3 space-y-2 z-50">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-bold text-slate-100">Active Station Alerts</span>
                  <button
                    type="button"
                    onClick={() => setShowNotifications(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No active alerts or faults.</p>
                ) : (
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-2 rounded-lg border text-xs ${
                          n.urgent
                            ? 'bg-red-950/40 border-red-700/60 text-red-100'
                            : 'bg-[#121A2B] border-slate-800 text-slate-200'
                        }`}
                      >
                        <div className="font-semibold">{n.title}</div>
                        <div className="text-[11px] text-slate-300 mt-0.5">{n.detail}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Settings Trigger */}
          <button
            type="button"
            onClick={() => {
              setShowSettings((s) => !s);
              setShowNotifications(false);
            }}
            className="p-1.5 rounded-lg bg-[#101827] border border-slate-800 hover:border-slate-600 text-slate-200"
            title="Control Room Settings"
          >
            <Settings className="w-4 h-4 text-slate-300" />
          </button>
        </div>
      </header>

      {/* MIDDLE BODY: LEFT NAV + CENTRAL WORKSPACE + RIGHT INFO PANEL */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* ZONE 2: LEFT NAVIGATION */}
        <aside
          className={`shrink-0 bg-[#0A101B] border-r border-slate-800 flex flex-col transition-all duration-150 ${
            leftCollapsed ? 'w-14' : 'w-56'
          }`}
        >
          <div className="p-2 border-b border-slate-800/80 flex items-center justify-between">
            {!leftCollapsed && (
              <span className="text-[11px] font-semibold text-slate-400 px-2">Control Desk</span>
            )}
            <button
              type="button"
              onClick={() => setLeftCollapsed((c) => !c)}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white ml-auto"
              title={leftCollapsed ? 'Expand Navigation' : 'Collapse Navigation'}
            >
              {leftCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto p-2 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  title={item.label}
                  className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:bg-[#121B2D] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!leftCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {!leftCollapsed && (
            <div className="p-3 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-1 font-mono tabular-nums">
              <div className="flex justify-between">
                <span>Handled</span>
                <strong className="text-emerald-400">{interlocking.trainsHandled}</strong>
              </div>
              <div className="flex justify-between">
                <span>Safety</span>
                <strong className="text-sky-400">{interlocking.safetyScore}%</strong>
              </div>
            </div>
          )}
        </aside>

        {/* ZONE 3: CENTRAL WORKSPACE (Live Track Diagram Centrepiece + Subviews) */}
        <main className="flex-1 min-w-0 flex flex-col p-3 gap-3 overflow-hidden bg-[#070B12]">
          {activeScenario && (
            <div className="shrink-0 px-3.5 py-2 rounded-lg bg-[#101827] border border-amber-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-amber-400 mr-2">
                  {scenarioCompleted ? 'MISSION COMPLETE:' : 'ACTIVE MISSION:'}
                </span>
                <span className="text-slate-100 font-semibold">{activeScenario.title}</span>
              </div>
              <div className="font-mono tabular-nums text-slate-300">
                Handled: {interlocking.trainsHandled}/{activeScenario.targetTrainsHandled} · Overtakes:{' '}
                {interlocking.overtakesCompleted}/{activeScenario.targetOvertakes}
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 overflow-hidden">
            {section === 'LIVE_DIAGRAM' ? (
              <>
                <div className="flex-1 min-w-0 min-h-0">
                  <LiveTrackDiagram
                    interlocking={interlocking}
                    trains={trains}
                    selectedTier={selectedTier}
                    selectedTrainId={selectedTrain?.id || null}
                    selectedPlatformId={selectedPlatformId}
                    selectedSignalId={selectedSignalId}
                    platformAllocations={platformAllocations}
                    routeFeedback={routeFeedback}
                    show3dPreview={show3dPreview}
                    onToggle3dPreview={() => setShow3dPreview((v) => !v)}
                    onSelectTrain={(id) => onSelectTrain(id)}
                    onSelectPlatform={(pfId) => setSelectedPlatformId(pfId)}
                    onSelectSignal={(sigId) => setSelectedSignalId(sigId)}
                    onTogglePoint={handleDiagramPointToggle}
                    onRequestDirectRoute={handleDirectRouteRequest}
                    onAuthorizeCallingOn={handleDiagramCallingOn}
                    onRepairSignalFault={onRepairSignalFault}
                  />
                </div>

                {/* Optional Toggleable Live 3D Station Camera Viewport Dock */}
                {show3dPreview && (
                  <div className="w-full lg:w-[340px] h-64 lg:h-auto shrink-0 bg-[#0B111C] border border-slate-800 rounded-xl overflow-hidden flex flex-col">
                    <div className="px-3 py-2 bg-[#0F1624] border-b border-slate-800 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-sky-400" />
                        <span>Live 3D Station</span>
                      </span>
                      <div className="flex items-center gap-1">
                        {(['WINDOW', 'PLATFORM', 'SIGNAL_YARD'] as StationCameraView[]).map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setCameraView(v)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                              cameraView === v
                                ? 'bg-amber-500 text-slate-950 font-semibold'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {v === 'SIGNAL_YARD' ? 'YARD' : v}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="relative flex-1">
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
                )}
              </>
            ) : section === 'OPERATIONS_OVERVIEW' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <OperationsOverviewView {...sharedViewProps} />
              </div>
            ) : section === 'TRAIN_MOVEMENTS' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <TrainMovementsView {...sharedViewProps} />
              </div>
            ) : section === 'PLATFORM_MANAGEMENT' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <PlatformManagementView {...sharedViewProps} />
              </div>
            ) : section === 'SIGNALS_POINTS' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <SignalsAndPointsView {...sharedViewProps} />
              </div>
            ) : section === 'TIMETABLE' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <TimetableView {...sharedViewProps} />
              </div>
            ) : section === 'COMMUNICATION' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <CommunicationCentreView {...sharedViewProps} />
              </div>
            ) : section === 'INCIDENTS' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <IncidentsView {...sharedViewProps} />
              </div>
            ) : section === 'REPORTS' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <ReportsView {...sharedViewProps} />
              </div>
            ) : (
              <div className="flex-1 min-w-0 min-h-0">
                <CareerModeView {...sharedViewProps} />
              </div>
            )}
          </div>
        </main>

        {/* ZONE 4: RIGHT INFORMATION PANEL (Collapsible) */}
        <aside
          className={`shrink-0 bg-[#0A101B] border-l border-slate-800 flex flex-col transition-all duration-150 ${
            rightCollapsed ? 'w-11' : 'w-80 xl:w-[340px]'
          }`}
        >
          <div className="p-2.5 border-b border-slate-800 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setRightCollapsed((c) => !c)}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              title={rightCollapsed ? 'Expand Information Panel' : 'Collapse Information Panel'}
            >
              {rightCollapsed ? <PanelRightOpen className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
            </button>
            {!rightCollapsed && (
              <span className="text-xs font-semibold text-slate-200">Train & Dispatch Info</span>
            )}
          </div>

          {!rightCollapsed && (
            <div className="flex-1 overflow-y-auto p-3 space-y-3.5 text-xs">
              {/* Selected Train Complete Details (All 14 Required Fields) */}
              <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold text-amber-400">
                    SELECTED TRAIN
                  </span>
                  {selectedTrain && (
                    <span className="font-mono text-[11px] text-slate-400">
                      P{selectedTrain.priority} · {selectedTrain.locoId}
                    </span>
                  )}
                </div>

                {selectedTrain && selectedIdentity.valid ? (
                  <>
                    <div>
                      <div className="font-display text-lg font-bold text-slate-50 leading-tight">
                        {selectedIdentity.trainNumber} – {selectedIdentity.trainName}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {selectedTrain.locoPilotName} ({selectedTrain.locoPilotShed})
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 pt-2 border-t border-slate-800 text-[11px]">
                      <div>
                        <span className="text-slate-400">Category:</span>{' '}
                        <span className="text-slate-100 font-medium">{selectedTrain.category}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Direction:</span>{' '}
                        <span className="text-slate-100 font-mono">{selectedTrain.direction}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Origin:</span>{' '}
                        <span className="text-slate-100">{selectedTrain.originName}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Destination:</span>{' '}
                        <span className="text-slate-100">{selectedTrain.destinationName}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">Location:</span>{' '}
                        <span className="text-slate-100 font-mono">
                          {Math.abs(selectedTrain.distanceKm - selectedTier.km).toFixed(1)} km ({selectedTrain.currentCircuitId || 'Main Corridor'})
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">Platform:</span>{' '}
                        <span className="text-emerald-400 font-mono font-bold">
                          {platformAllocations[selectedTrain.id] || selectedTrain.assignedPlatform}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">Arr / Dep:</span>{' '}
                        <span className="text-sky-300 font-mono tabular-nums">
                          {selectedTrain.scheduledArrival} / {selectedTrain.scheduledDeparture}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">Delay:</span>{' '}
                        <span className={`font-mono ${selectedTrain.delayMin > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {selectedTrain.delayMin > 0 ? `+${selectedTrain.delayMin} min` : 'On Time'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">Signal:</span>{' '}
                        <span className="text-slate-100 font-mono">
                          {currentTrainSignal ? `${currentTrainSignal.id} (${currentTrainSignal.aspect})` : selectedTrain.currentAspect}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400">Route:</span>{' '}
                        <span className="text-slate-100 font-mono">
                          {currentTrainRoute ? currentTrainRoute.id : 'None Locked'}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-400">Status:</span>{' '}
                        <span className="text-amber-300 font-semibold">
                          {selectedTrain.status.replace(/_/g, ' ')} · {Math.round(selectedTrain.speedKmh)} km/h
                        </span>
                      </div>
                    </div>

                    {/* Quick Platform Allocation */}
                    <div className="pt-2 border-t border-slate-800 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-300">
                        Assign Compatible Platform
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(selectedTrain.direction === 'DOWN'
                          ? ['PF-3', 'PF-4']
                          : ['PF-2', 'PF-1']
                        ).map((pfId) => {
                          const assigned =
                            (platformAllocations[selectedTrain.id] ||
                              selectedTrain.assignedPlatform) === pfId;
                          return (
                            <button
                              key={pfId}
                              type="button"
                              onClick={() => onAllocatePlatform(selectedTrain.id, pfId)}
                              className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                                assigned
                                  ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                                  : 'bg-[#090D16] border-slate-700 hover:border-amber-500 text-slate-200'
                              }`}
                            >
                              {pfId} {pfId === 'PF-4' || pfId === 'PF-1' ? '(Loop)' : '(Main)'}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-slate-400">Unknown Train – Identity Pending. Select an active train on the diagram.</p>
                )}
              </div>

              {/* AI Dispatch Recommendations */}
              <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-3.5 space-y-2">
                <div className="text-[11px] font-mono font-bold text-sky-400">
                  AI DISPATCH ADVISOR
                </div>
                {adviceList.map((adv) => (
                  <div
                    key={adv.id}
                    className="p-2.5 rounded-lg bg-[#090D16] border border-slate-800 space-y-1"
                  >
                    <div className="font-semibold text-slate-100">{adv.title}</div>
                    <p className="text-[11px] text-slate-400">{adv.explanation}</p>
                    {adv.suggestedAction && (
                      <p className="text-[11px] text-emerald-300 font-medium">{adv.suggestedAction}</p>
                    )}
                  </div>
                ))}
              </div>

              {/* Approaching Queue Quick Picker */}
              <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-3.5 space-y-2">
                <div className="text-[11px] font-mono font-bold text-slate-400">
                  APPROACHING QUEUE ({approachingTrains.length})
                </div>
                <div className="space-y-1.5">
                  {approachingTrains.slice(0, 5).map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => onSelectTrain(tr.id)}
                      className={`w-full text-left p-2 rounded-lg border text-[11px] flex items-center justify-between transition-colors ${
                        selectedTrain?.id === tr.id
                          ? 'bg-amber-500/15 border-amber-500 text-slate-50'
                          : 'bg-[#090D16] border-slate-800 hover:border-slate-600 text-slate-300'
                      }`}
                    >
                      <span className="font-mono font-bold text-amber-400">{tr.trainNumber}</span>
                      <span className="truncate mx-2 flex-1">{tr.name}</span>
                      <span className="font-mono text-slate-400 shrink-0">
                        {Math.abs(tr.distanceKm - selectedTier.km).toFixed(1)}km
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* ZONE 5: BOTTOM ACTIVITY PANEL (Collapsible) */}
      <section
        className={`shrink-0 bg-[#0A101B] border-t border-slate-800 flex flex-col transition-all duration-150 ${
          bottomCollapsed ? 'h-9' : 'h-36'
        }`}
      >
        <div className="h-9 px-4 border-b border-slate-800/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-amber-400" />
              <span>Station Activity Feed</span>
            </span>

            {!bottomCollapsed && (
              <div className="hidden sm:flex items-center gap-1 text-[11px]">
                {(
                  [
                    ['ALL', 'All'],
                    ['SIGNAL', 'Signals'],
                    ['PLATFORM', 'Platforms'],
                    ['TRAIN', 'Trains'],
                    ['RADIO', 'Radio'],
                    ['WARNING', 'Warnings'],
                  ] as Array<['ALL' | ActivityLogEntry['category'], string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActivityFilter(id)}
                    className={`px-2 py-0.5 rounded font-medium ${
                      activityFilter === id
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setBottomCollapsed((c) => !c)}
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
            title={bottomCollapsed ? 'Expand Activity Log' : 'Collapse Activity Log'}
          >
            {bottomCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {!bottomCollapsed && (
          <div className="flex-1 overflow-y-auto px-4 py-1.5 space-y-1 text-xs font-mono">
            {filteredActivities
              .slice(-16)
              .reverse()
              .map((act) => (
                <div key={act.id} className="flex items-start gap-2.5 text-[11px]">
                  <span className="text-slate-500 tabular-nums shrink-0">{act.timestamp}</span>
                  <span
                    className={`shrink-0 font-bold ${
                      act.category === 'WARNING'
                        ? 'text-red-400'
                        : act.category === 'SIGNAL'
                        ? 'text-amber-400'
                        : act.category === 'PLATFORM'
                        ? 'text-emerald-400'
                        : 'text-sky-400'
                    }`}
                  >
                    [{act.category}]
                  </span>
                  <span className="text-slate-200">{act.text}</span>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* CONTROL ROOM SETTINGS MODAL */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#0E1523] border border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-xl font-bold text-slate-50">
                Control Room Settings
              </h3>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Signalling System</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onSetSignallingSystem('MACL_4_ASPECT')}
                    className={`py-2 rounded-lg font-semibold ${
                      interlocking.signallingSystem === 'MACL_4_ASPECT'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    4-Aspect Colour Light
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetSignallingSystem('ABSOLUTE_BLOCK')}
                    className={`py-2 rounded-lg font-semibold ${
                      interlocking.signallingSystem === 'ABSOLUTE_BLOCK'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    Absolute Block
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Simulation Speed</label>
                <div className="grid grid-cols-3 gap-2">
                  {([1, 5, 20] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onSetTimeScale(s)}
                      className={`py-2 rounded-lg font-mono font-bold ${
                        timeScale === s ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {s}x Speed
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Time of Day Lighting (3D Station)</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['DAWN', 'MORNING', 'DAY', 'GOLDEN', 'NIGHT', 'MIDNIGHT'] as TimeOfDay[]).map(
                    (t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => onChangeTime(t)}
                        className={`py-1.5 rounded-lg font-medium ${
                          timeOfDay === t
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {t}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSaveShift();
                    setSaveConfirmMsg('Shift progress saved locally.');
                    window.setTimeout(() => setSaveConfirmMsg(null), 2500);
                  }}
                  className="py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Shift</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetShift();
                    setShowSettings(false);
                  }}
                  className="py-2.5 rounded-lg bg-slate-800 hover:bg-red-900/70 text-slate-200 font-semibold flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Shift</span>
                </button>
              </div>
              {saveConfirmMsg && (
                <div className="text-center text-emerald-400 font-medium">{saveConfirmMsg}</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

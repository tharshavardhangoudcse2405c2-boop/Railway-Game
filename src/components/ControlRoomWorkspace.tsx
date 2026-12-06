import React, { useMemo, useState } from 'react';
import {
  Activity,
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
  PhoneCall,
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
  getFriendlyCircuitName,
  resolveActiveTrainIdentity,
} from '../engine/worldTrafficEngine';
import { StationMasterOfficeScene } from '../three/StationMasterOfficeScene';
import {
  ActivityLogEntry,
  CareerProfile,
  ControlRoomSection,
  InterlockingRoomState,
  OperatingMode,
  RadioChannel,
  RadioMessage,
  ScenarioDef,
  SignalAspect,
  SignallingSystemType,
  StaffVoiceRole,
  StationCameraView,
  StationTier,
  TimeOfDay,
  WeatherMode,
  WorldTrainState,
} from '../types/railway';
import {
  IncidentsView,
  LiveOperationsView,
  PlatformManagementView,
  PointControlView,
  ReportsView,
  SignalControlView,
  TimetableView,
  TrainManagementView,
  WalkieTalkieView,
} from './ControlRoomViews';
import { LiveTrackDiagram } from './LiveTrackDiagram';
import {
  formatAspectLabel,
  getFriendlySignalName,
  SignalControlPanel,
} from './SignalControlPanel';
import { WalkieTalkieRadio } from './WalkieTalkieRadio';

interface ActionFeedbackResult {
  error?: string;
  signalId?: string;
  clearedAspect?: SignalAspect;
  verificationSteps?: string[];
  faultedPointId?: string;
  faultedSignalId?: string;
}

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
  operatingMode: OperatingMode;
  radioMessages: RadioMessage[];
  overtakeLog: string[];
  activityLog: ActivityLogEntry[];
  platformAllocations: Record<string, string>;
  activeScenario: ScenarioDef | null;
  scenarioCompleted: boolean;
  selectedTrainId: string | null;
  onChangeOperatingMode: (mode: OperatingMode) => void;
  onSelectTrain: (trainId: string) => void;
  onAllocatePlatform: (trainId: string, platformId: string) => void;
  onSelectTier: (tier: StationTier) => void;
  onStartScenario: (scn: ScenarioDef) => void;
  onOneClickSignal: (routeId: string) => ActionFeedbackResult | void;
  onLockRoute: (routeId: string) => ActionFeedbackResult | void;
  onClearSignal: (signalId: string) => ActionFeedbackResult | void;
  onSetSignalDanger: (signalId: string) => ActionFeedbackResult | void;
  onCancelRoute: (routeId: string) => ActionFeedbackResult | void;
  onTogglePoint: (pointId: string) => { error?: string } | void;
  onRepairPointFault: (pointId: string) => void;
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

const NAV_ITEMS: Array<{
  id: ControlRoomSection;
  label: string;
  beginnerLabel: string;
  icon: typeof Compass;
}> = [
  { id: 'LIVE_OPERATIONS', label: 'Live Operations', beginnerLabel: 'Live Operations', icon: LayoutDashboard },
  { id: 'LIVE_DIAGRAM', label: 'Track Diagram', beginnerLabel: 'Track Map', icon: Compass },
  { id: 'SIGNAL_CONTROL', label: 'Signal Control', beginnerLabel: 'Signal Control', icon: ShieldCheck },
  { id: 'POINT_CONTROL', label: 'Point Control', beginnerLabel: 'Track Direction', icon: GitBranch },
  { id: 'TRAIN_MANAGEMENT', label: 'Train Management', beginnerLabel: 'Trains', icon: TrainFront },
  { id: 'PLATFORM_MANAGEMENT', label: 'Platform Management', beginnerLabel: 'Platforms', icon: Layers },
  { id: 'TIMETABLE', label: 'Timetable', beginnerLabel: 'Timetable', icon: Clock },
  { id: 'WALKIE_TALKIE', label: 'Walkie-Talkie', beginnerLabel: 'Walkie-Talkie', icon: Radio },
  { id: 'INCIDENTS', label: 'Incidents', beginnerLabel: 'Incidents & Drills', icon: ShieldAlert },
  { id: 'REPORTS', label: 'Reports', beginnerLabel: 'Reports', icon: BarChart3 },
];

type ActivityTab = 'ALL' | 'INCOMING_CALLS' | 'ARRIVAL' | 'DEPARTURE' | 'SIGNAL' | 'WARNING';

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
  operatingMode,
  radioMessages,
  overtakeLog,
  activityLog,
  platformAllocations,
  activeScenario,
  scenarioCompleted,
  selectedTrainId,
  onChangeOperatingMode,
  onSelectTrain,
  onAllocatePlatform,
  onSelectTier,
  onStartScenario,
  onOneClickSignal,
  onLockRoute,
  onClearSignal,
  onSetSignalDanger,
  onCancelRoute,
  onTogglePoint,
  onRepairPointFault,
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
  const isBeginner = operatingMode === 'BEGINNER';
  const [section, setSection] = useState<ControlRoomSection>('LIVE_DIAGRAM');
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [bottomCollapsed, setBottomCollapsed] = useState(false);
  const [rightTab, setRightTab] = useState<'TRAIN_INFO' | 'SIGNAL_CONTROL'>('TRAIN_INFO');
  const [show3dPreview, setShow3dPreview] = useState(false);
  const [showWalkieDrawer, setShowWalkieDrawer] = useState(false);
  const [showAdvancedTrainInfo, setShowAdvancedTrainInfo] = useState(false);
  const [cameraView, setCameraView] = useState<StationCameraView>('WINDOW');

  const [selectedPlatformId, setSelectedPlatformId] = useState<string | null>(null);
  const [selectedSignalId, setSelectedSignalId] = useState<string>('S1');
  const [routeFeedback, setRouteFeedback] = useState<{
    type: 'SUCCESS' | 'ERROR' | 'INFO';
    text: string;
    steps?: string[];
  } | null>(null);

  const [activityFilter, setActivityFilter] = useState<ActivityTab>('ALL');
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
    () => computeDispatchAdvice(interlocking, approachingTrains, selectedTier.km, operatingMode),
    [interlocking, approachingTrains, selectedTier.km, operatingMode]
  );

  const faultedSigCount = interlocking.signals.filter((s) => s.faulted).length;
  const faultedPtCount = interlocking.points.filter(
    (p) => p.faulted || p.detectionVerified === false
  ).length;
  const blockedCount = interlocking.circuits.filter((c) => c.blockedForMaintenance).length;
  const waitingCount = approachingTrains.filter((t) => t.status === 'SIGNAL_WAIT').length;

  const operationalStatus =
    faultedSigCount > 0 || faultedPtCount > 0 || blockedCount > 0
      ? { label: 'Alert', tone: 'text-orange-400', dot: 'bg-orange-500' }
      : waitingCount > 0 || weather === 'FOG' || weather === 'THUNDERSTORM'
      ? { label: 'Caution', tone: 'text-amber-400', dot: 'bg-amber-400' }
      : { label: 'Nominal', tone: 'text-emerald-400', dot: 'bg-emerald-500' };

  const notifications = useMemo(() => {
    const items: Array<{ id: string; title: string; detail: string; urgent: boolean }> = [];
    interlocking.points
      .filter((p) => p.faulted || p.detectionVerified === false)
      .forEach((p) =>
        items.push({
          id: `n-pt-${p.id}`,
          title: isBeginner
            ? `Track Switch Needs Fix: ${p.beginnerLabel || p.name}`
            : `Point Detection Failure: ${p.name}`,
          detail: isBeginner
            ? 'Click Fix Track Switch so trains can cross safely.'
            : p.faultReason || 'Routes using this point cannot lock until S&T repairs it.',
          urgent: true,
        })
      );
    interlocking.signals
      .filter((s) => s.faulted)
      .forEach((s) =>
        items.push({
          id: `n-sig-${s.id}`,
          title: isBeginner
            ? `Signal Needs Fix: ${getFriendlySignalName(s, operatingMode)}`
            : `Signal Fault: ${s.name}`,
          detail: isBeginner
            ? 'Click Fix Signal to repair the lamp.'
            : s.faultReason || 'Requires S&T repair or Calling-On.',
          urgent: true,
        })
      );
    interlocking.circuits
      .filter((c) => c.blockedForMaintenance)
      .forEach((c) =>
        items.push({
          id: `n-blk-${c.id}`,
          title: isBeginner
            ? `Track Closed: ${getFriendlyCircuitName(c.id, c.label)}`
            : `Track Blocked: ${c.label}`,
          detail: c.blockReason || 'Maintenance block active.',
          urgent: true,
        })
      );
    approachingTrains
      .filter((t) => t.status === 'SIGNAL_WAIT' && Math.abs(t.distanceKm - selectedTier.km) < 2.2)
      .forEach((t) =>
        items.push({
          id: `n-wait-${t.id}`,
          title: isBeginner
            ? `${t.trainNumber} Ready for Entry Signal`
            : `${t.trainNumber} Waiting at Signal`,
          detail: isBeginner
            ? `${t.name} is ready to enter ${(platformAllocations[t.id] || t.assignedPlatform).replace('PF-', 'Platform ')}.`
            : `${t.name} (${t.direction}) awaiting clearance for ${
                platformAllocations[t.id] || t.assignedPlatform
              }.`,
          urgent: false,
        })
      );
    return items;
  }, [
    isBeginner,
    operatingMode,
    interlocking.points,
    interlocking.signals,
    interlocking.circuits,
    approachingTrains,
    selectedTier.km,
    platformAllocations,
  ]);

  // 1-Click signal authorization for Beginner Mode (runs full automatic safety checks underneath)
  const handleOneClickAuthorize = (routeId: string) => {
    const rt = KZJ_ROUTES.find((r) => r.id === routeId);
    const sig = rt ? interlocking.signals.find((s) => s.id === rt.signalId) : null;
    const res = onOneClickSignal(routeId);
    const targetSigId = res?.signalId || rt?.signalId || selectedSignalId;
    setSelectedSignalId(targetSigId);

    if (res && res.error) {
      setRouteFeedback({ type: 'ERROR', text: res.error });
      return;
    }

    const friendlySig = sig ? getFriendlySignalName(sig, operatingMode) : targetSigId;
    const aspectName = res?.clearedAspect
      ? formatAspectLabel(res.clearedAspect, operatingMode)
      : 'GREEN';
    const routeLabel = isBeginner ? rt?.beginnerLabel || rt?.label : rt?.label || routeId;

    setRouteFeedback({
      type: 'SUCCESS',
      text: isBeginner
        ? `${friendlySig} is now ${aspectName} for ${routeLabel}. Train path checked and ready.`
        : `Signal ${targetSigId} cleared to ${aspectName} (${routeLabel}).`,
      steps: res?.verificationSteps,
    });
  };

  const handleDiagramOneClickSignal = (
    train: WorldTrainState,
    routeId: string,
    platformId?: string
  ) => {
    if (platformId) {
      onAllocatePlatform(train.id, platformId);
    }
    handleOneClickAuthorize(routeId);
  };

  const handleContactDriver = (train: WorldTrainState) => {
    onSelectTrain(train.id);
    if (section === 'LIVE_DIAGRAM') {
      setShowWalkieDrawer(true);
    } else {
      setSection('WALKIE_TALKIE');
    }
  };

  // Two-stage interlocking actions (Advanced Mode) with immediate validation feedback
  const handleLockRouteAction = (routeId: string) => {
    const rt = KZJ_ROUTES.find((r) => r.id === routeId);
    const sig = rt ? interlocking.signals.find((s) => s.id === rt.signalId) : null;
    // Toggle cancel if already locked
    if (sig && (sig.lockedRouteId === routeId || sig.activeRouteId === routeId)) {
      onCancelRoute(routeId);
      setRouteFeedback({
        type: 'INFO',
        text: isBeginner
          ? `Train path cancelled. Signal returned to RED (Stop).`
          : `Route ${routeId} cancelled. Signal ${sig.id} returned to RED and points unlocked.`,
      });
      return;
    }

    const res = onLockRoute(routeId);
    if (res && res.error) {
      setRouteFeedback({ type: 'ERROR', text: res.error });
      return;
    }
    const targetSigId = res?.signalId || rt?.signalId || selectedSignalId;
    setSelectedSignalId(targetSigId);
    setRightTab('SIGNAL_CONTROL');
    setRightCollapsed(false);
    setRouteFeedback({
      type: 'INFO',
      text: `Route ${rt?.label || routeId} locked and points proved. Signal ${targetSigId} remains at RED — click Request Signal Clearance to clear it.`,
      steps: res?.verificationSteps,
    });
  };

  const handleDiagramRouteLock = (
    train: WorldTrainState,
    routeId: string,
    platformId?: string
  ) => {
    if (platformId) {
      onAllocatePlatform(train.id, platformId);
    }
    handleLockRouteAction(routeId);
  };

  const handleClearSignalAction = (signalId: string) => {
    setSelectedSignalId(signalId);
    const res = onClearSignal(signalId);
    if (res && res.error) {
      setRouteFeedback({ type: 'ERROR', text: res.error });
    } else {
      const aspectText = res?.clearedAspect
        ? res.clearedAspect.replace(/_/g, ' ')
        : 'CLEARED';
      setRouteFeedback({
        type: 'SUCCESS',
        text: `Signal ${signalId} cleared to ${aspectText} after interlocking checks passed.`,
        steps: res?.verificationSteps,
      });
    }
  };

  const handleSetSignalDangerAction = (signalId: string) => {
    const res = onSetSignalDanger(signalId);
    if (res && res.error) {
      setRouteFeedback({ type: 'ERROR', text: res.error });
    } else {
      const sig = interlocking.signals.find((s) => s.id === signalId);
      const label = sig ? getFriendlySignalName(sig, operatingMode) : signalId;
      setRouteFeedback({
        type: 'INFO',
        text: isBeginner
          ? `${label} set back to RED (Stop).`
          : `Signal ${signalId} manually returned to RED (Danger).`,
      });
    }
  };

  const handleCancelRouteAction = (routeId: string) => {
    const res = onCancelRoute(routeId);
    if (res && res.error) {
      setRouteFeedback({ type: 'ERROR', text: res.error });
    } else {
      setRouteFeedback({
        type: 'INFO',
        text: isBeginner
          ? 'Train path cancelled and track released.'
          : `Route ${routeId} cancelled and track circuits unlocked.`,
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
        text: isBeginner
          ? 'Track direction switched safely.'
          : `Railway point ${pointId} switched and point detection proved.`,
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
        text: isBeginner
          ? 'Slow 15 km/h entry signal enabled so the train can enter carefully.'
          : 'Calling-On Subsidiary Signal authorized (15 km/h restricted entry).',
      });
    }
  };

  const filteredActivities = useMemo(() => {
    if (activityFilter === 'ALL') return activityLog;
    if (activityFilter === 'INCOMING_CALLS') {
      return activityLog.filter((a) => a.category === 'CALL' || a.category === 'RADIO');
    }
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
    operatingMode,
    platformAllocations,
    selectedTrainId: selectedTrain?.id || null,
    selectedSignalId,
    lastValidationMessage: routeFeedback,
    radioMessages,
    overtakeLog,
    activeScenario,
    scenarioCompleted,
    onChangeCameraView: setCameraView,
    onSelectTrain: (id: string) => {
      onSelectTrain(id);
      setRightTab('TRAIN_INFO');
    },
    onSelectSignal: (sigId: string) => {
      setSelectedSignalId(sigId);
      setRightTab('SIGNAL_CONTROL');
    },
    onJumpToDiagram: (trainId?: string) => {
      if (trainId) {
        onSelectTrain(trainId);
        setRightTab('TRAIN_INFO');
      }
      setSection('LIVE_DIAGRAM');
    },
    onJumpToSignalControl: (sigId?: string) => {
      if (sigId) setSelectedSignalId(sigId);
      setSection('SIGNAL_CONTROL');
    },
    onOpenWalkieTalkie: (trainId?: string) => {
      if (trainId) onSelectTrain(trainId);
      if (section === 'LIVE_DIAGRAM') {
        setShowWalkieDrawer(true);
      } else {
        setSection('WALKIE_TALKIE');
      }
    },
    onAllocatePlatform,
    onOneClickAuthorize: handleOneClickAuthorize,
    onLockRoute: handleLockRouteAction,
    onClearSignal: handleClearSignalAction,
    onSetSignalDanger: handleSetSignalDangerAction,
    onCancelRoute: handleCancelRouteAction,
    onTogglePoint: handleDiagramPointToggle,
    onRepairPointFault: (ptId: string) => {
      onRepairPointFault(ptId);
      setRouteFeedback({
        type: 'SUCCESS',
        text: isBeginner
          ? 'Track switch fixed and ready for trains.'
          : `S&T Maintenance restored point detection on ${ptId}. Routes unlocked for interlocking.`,
      });
    },
    onAuthorizeCallingOn: handleDiagramCallingOn,
    onRepairSignalFault: (sigId: string) => {
      onRepairSignalFault(sigId);
      setRouteFeedback({
        type: 'SUCCESS',
        text: isBeginner
          ? 'Signal lamp fixed and working normally.'
          : `S&T Maintenance cleared relay/lamp fault on ${sigId}.`,
      });
    },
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

  const selectedTrainArrivalRouteId = selectedTrain
    ? selectedTrain.direction === 'DOWN'
      ? (platformAllocations[selectedTrain.id] || selectedTrain.assignedPlatform) === 'PF-4'
        ? 'R_DN_HOME_PF4'
        : 'R_DN_HOME_PF3'
      : (platformAllocations[selectedTrain.id] || selectedTrain.assignedPlatform) === 'PF-1'
      ? 'R_UP_HOME_PF1'
      : 'R_UP_HOME_PF2'
    : 'R_DN_HOME_PF3';

  const selectedTrainDepartureRouteId = selectedTrain
    ? (platformAllocations[selectedTrain.id] || selectedTrain.assignedPlatform) === 'PF-1'
      ? 'R_UP_START_PF1'
      : (platformAllocations[selectedTrain.id] || selectedTrain.assignedPlatform) === 'PF-2'
      ? 'R_UP_START_PF2'
      : (platformAllocations[selectedTrain.id] || selectedTrain.assignedPlatform) === 'PF-4'
      ? 'R_DN_START_PF4'
      : 'R_DN_START_PF3'
    : 'R_DN_START_PF3';

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#070B12] text-slate-100 flex flex-col">
      {/* ZONE 1: CONTROL ROOM TOP BAR */}
      <header className="h-14 shrink-0 bg-[#0B111C]/95 backdrop-blur-md border-b border-slate-800 px-3 sm:px-5 flex items-center justify-between gap-3 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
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
            className="bg-[#11192A] border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-semibold text-amber-400 truncate max-w-[190px]"
          >
            {STATION_TIERS.map((st) => (
              <option key={st.id} value={st.id} disabled={career.xp < st.requiredXp}>
                {st.stationName} ({st.stationCode}){' '}
                {career.xp < st.requiredXp ? `[${st.requiredXp} XP]` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 text-xs shrink-0">
          {/* Beginner Mode vs Advanced Mode Segmented Switch */}
          <div
            className="hidden sm:flex items-center bg-[#101827] border border-slate-800 rounded-lg p-0.5 text-[11px]"
            title="Switch between plain-English Beginner Mode and technical Railway Codes"
          >
            <button
              type="button"
              onClick={() => onChangeOperatingMode('BEGINNER')}
              className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap transition-colors ${
                operatingMode === 'BEGINNER'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Beginner
            </button>
            <button
              type="button"
              onClick={() => onChangeOperatingMode('ADVANCED')}
              className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap transition-colors ${
                operatingMode === 'ADVANCED'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Advanced
            </button>
          </div>

          {/* Date & Live Simulation Clock */}
          <div className="hidden md:flex items-center gap-2 bg-[#101827] border border-slate-800 rounded-lg px-3 py-1 font-mono tabular-nums text-slate-200 whitespace-nowrap">
            <span className="text-slate-400">06 Dec 2026</span>
            <span className="text-slate-600">·</span>
            <span className="font-semibold text-amber-300">
              {formatRailwayClock(simClockSeconds)} IST
            </span>
          </div>

          {/* Weather Selector */}
          <select
            value={weather}
            onChange={(e) => onChangeWeather(e.target.value as WeatherMode)}
            aria-label="Weather condition"
            className="bg-[#101827] border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-200 hidden lg:block"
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
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#101827] border border-slate-800 whitespace-nowrap">
            <span className={`w-2 h-2 rounded-full ${operationalStatus.dot}`} />
            <span className={`font-semibold ${operationalStatus.tone}`}>
              {operationalStatus.label}
            </span>
          </div>

          {/* Player Rank */}
          <div className="hidden 2xl:flex items-center gap-1.5 text-xs text-slate-300 font-mono whitespace-nowrap">
            <span>{career.smRank}</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-400 font-semibold">{career.xp} XP</span>
          </div>

          {/* Mute / Pause */}
          <button
            type="button"
            onClick={onToggleMute}
            className="p-1.5 rounded-lg bg-[#101827] border border-slate-800 hover:border-slate-600 text-slate-200"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-slate-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            className="p-1.5 rounded-lg bg-[#101827] border border-slate-800 hover:border-slate-600 text-slate-200"
            title={paused ? 'Resume Simulation' : 'Pause Simulation'}
          >
            {paused ? (
              <Play className="w-4 h-4 text-emerald-400" />
            ) : (
              <Pause className="w-4 h-4 text-amber-400" />
            )}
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
        {/* ZONE 2: LEFT NAVIGATION (Exact 10 Control Sections) */}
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
              {leftCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto p-2 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              const displayLabel = isBeginner ? item.beginnerLabel : item.label;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  title={displayLabel}
                  className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:bg-[#121B2D] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!leftCollapsed && <span className="truncate">{displayLabel}</span>}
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

        {/* ZONE 3: CENTRAL WORKSPACE */}
        <main className="flex-1 min-w-0 flex flex-col p-3 gap-2.5 overflow-hidden bg-[#070B12]">
          {/* PERSISTENT STATION MASTER QUICK ACTIONS BAR */}
          <div className="shrink-0 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {isBeginner ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const arriving =
                      selectedTrain && Math.abs(selectedTrain.distanceKm - selectedTier.km) > 0.25
                        ? selectedTrain
                        : approachingTrains.find(
                            (t) => Math.abs(t.distanceKm - selectedTier.km) > 0.25
                          );
                    if (arriving) {
                      onSelectTrain(arriving.id);
                      const pf = platformAllocations[arriving.id] || arriving.assignedPlatform;
                      const rt =
                        arriving.direction === 'DOWN'
                          ? pf === 'PF-4'
                            ? 'R_DN_HOME_PF4'
                            : 'R_DN_HOME_PF3'
                          : pf === 'PF-1'
                          ? 'R_UP_HOME_PF1'
                          : 'R_UP_HOME_PF2';
                      handleOneClickAuthorize(rt);
                    }
                    setRightTab('TRAIN_INFO');
                    setSection('LIVE_DIAGRAM');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap shrink-0"
                >
                  Give Entry Signal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const atPf =
                      selectedTrain && Math.abs(selectedTrain.distanceKm - selectedTier.km) <= 0.25
                        ? selectedTrain
                        : approachingTrains.find(
                            (t) => Math.abs(t.distanceKm - selectedTier.km) <= 0.25
                          );
                    if (atPf) {
                      onSelectTrain(atPf.id);
                      const pf = platformAllocations[atPf.id] || atPf.assignedPlatform;
                      const rt =
                        pf === 'PF-1'
                          ? 'R_UP_START_PF1'
                          : pf === 'PF-2'
                          ? 'R_UP_START_PF2'
                          : pf === 'PF-4'
                          ? 'R_DN_START_PF4'
                          : 'R_DN_START_PF3';
                      handleOneClickAuthorize(rt);
                    } else {
                      setRouteFeedback({
                        type: 'INFO',
                        text: 'No train is currently stopped at a platform ready to depart.',
                      });
                    }
                    setRightTab('TRAIN_INFO');
                    setSection('LIVE_DIAGRAM');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold whitespace-nowrap shrink-0"
                >
                  Send Train
                </button>
                <button
                  type="button"
                  onClick={() => setSection('PLATFORM_MANAGEMENT')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1523] border border-slate-800 hover:border-amber-500 text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  Assign Platform
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRightTab('TRAIN_INFO');
                    setRightCollapsed(false);
                    setSection('LIVE_DIAGRAM');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1523] border border-slate-800 hover:border-amber-500 text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  View Train
                </button>
                <button
                  type="button"
                  onClick={() => setSection('POINT_CONTROL')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1523] border border-slate-800 hover:border-amber-500 text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  Change Track
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (section === 'LIVE_DIAGRAM') {
                      setShowWalkieDrawer((v) => !v);
                    } else {
                      setSection('WALKIE_TALKIE');
                    }
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 ${
                    showWalkieDrawer && section === 'LIVE_DIAGRAM'
                      ? 'bg-amber-500 border-amber-400 text-slate-950 font-bold'
                      : 'bg-[#0E1523] border-slate-800 hover:border-amber-500 text-slate-200'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>
                    {showWalkieDrawer && section === 'LIVE_DIAGRAM'
                      ? 'Hide Radio'
                      : 'Contact Train Driver'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('TIMETABLE')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1523] border border-slate-800 hover:border-amber-500 text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  View Timetable
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const arriving = approachingTrains.find(
                      (t) => Math.abs(t.distanceKm - selectedTier.km) > 0.25
                    );
                    if (arriving) onSelectTrain(arriving.id);
                    setRightTab('TRAIN_INFO');
                    setSection('LIVE_DIAGRAM');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1523] border border-slate-800 hover:border-amber-500 text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  Manage Arrivals
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const atPf = approachingTrains.find(
                      (t) => Math.abs(t.distanceKm - selectedTier.km) <= 0.25
                    );
                    if (atPf) onSelectTrain(atPf.id);
                    setRightTab('TRAIN_INFO');
                    setSection('LIVE_DIAGRAM');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1523] border border-slate-800 hover:border-amber-500 text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  Manage Departures
                </button>
                <button
                  type="button"
                  onClick={() => setSection('PLATFORM_MANAGEMENT')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1523] border border-slate-800 hover:border-amber-500 text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  Assign Platform
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedTrain) {
                      const isAtPf =
                        Math.abs(selectedTrain.distanceKm - selectedTier.km) <= 0.25;
                      handleLockRouteAction(
                        isAtPf ? selectedTrainDepartureRouteId : selectedTrainArrivalRouteId
                      );
                    }
                    setSection('LIVE_DIAGRAM');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1523] border border-slate-800 hover:border-amber-500 text-amber-300 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  Lock Route
                </button>
                <button
                  type="button"
                  onClick={() => setSection('SIGNAL_CONTROL')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1523] border border-slate-800 hover:border-emerald-500 text-emerald-300 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  Control Signals
                </button>
                <button
                  type="button"
                  onClick={() => setSection('POINT_CONTROL')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1523] border border-slate-800 hover:border-amber-500 text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  Control Points
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (section === 'LIVE_DIAGRAM') {
                      setShowWalkieDrawer((v) => !v);
                    } else {
                      setSection('WALKIE_TALKIE');
                    }
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 ${
                    showWalkieDrawer && section === 'LIVE_DIAGRAM'
                      ? 'bg-amber-500 border-amber-400 text-slate-950 font-bold'
                      : 'bg-[#0E1523] border-slate-800 hover:border-amber-500 text-slate-200'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>
                    {showWalkieDrawer && section === 'LIVE_DIAGRAM'
                      ? 'Hide Walkie-Talkie'
                      : 'Open Walkie-Talkie'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('TIMETABLE')}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0E1523] border border-slate-800 hover:border-amber-500 text-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  View Timetable
                </button>
              </>
            )}
          </div>

          {activeScenario && (
            <div className="shrink-0 px-3.5 py-2 rounded-lg bg-[#101827] border border-amber-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-amber-400 mr-2">
                  {scenarioCompleted ? 'MISSION COMPLETE:' : 'ACTIVE MISSION:'}
                </span>
                <span className="text-slate-100 font-semibold">{activeScenario.title}</span>
              </div>
              <div className="font-mono tabular-nums text-slate-300">
                Handled: {interlocking.trainsHandled}/{activeScenario.targetTrainsHandled} ·
                Overtakes: {interlocking.overtakesCompleted}/{activeScenario.targetOvertakes}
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
                    operatingMode={operatingMode}
                    selectedTrainId={selectedTrain?.id || null}
                    selectedPlatformId={selectedPlatformId}
                    selectedSignalId={selectedSignalId}
                    platformAllocations={platformAllocations}
                    routeFeedback={routeFeedback}
                    show3dPreview={show3dPreview}
                    onToggle3dPreview={() => setShow3dPreview((v) => !v)}
                    onSelectTrain={(id) => {
                      onSelectTrain(id);
                      setRightTab('TRAIN_INFO');
                      setRightCollapsed(false);
                    }}
                    onSelectPlatform={(pfId) => setSelectedPlatformId(pfId)}
                    onSelectSignal={(sigId) => {
                      setSelectedSignalId(sigId);
                      setRightTab('SIGNAL_CONTROL');
                      setRightCollapsed(false);
                    }}
                    onTogglePoint={handleDiagramPointToggle}
                    onOneClickSignal={handleDiagramOneClickSignal}
                    onCancelRoute={handleCancelRouteAction}
                    onRequestRouteLock={handleDiagramRouteLock}
                    onRequestSignalClearance={handleClearSignalAction}
                    onSetSignalDanger={handleSetSignalDangerAction}
                    onAuthorizeCallingOn={handleDiagramCallingOn}
                    onRepairSignalFault={sharedViewProps.onRepairSignalFault}
                    onRepairPointFault={sharedViewProps.onRepairPointFault}
                    onContactDriver={handleContactDriver}
                  />
                </div>

                {/* Non-blocking Docked Walkie-Talkie Drawer beside Live Track Diagram */}
                {showWalkieDrawer && (
                  <div className="w-full lg:w-[345px] shrink-0 overflow-y-auto">
                    <WalkieTalkieRadio
                      messages={radioMessages}
                      trains={trains}
                      selectedTrainId={selectedTrain?.id || null}
                      onSelectTrain={onSelectTrain}
                      role="STATION_MASTER"
                      callsign={career.callsign}
                      stationName={selectedTier.stationName}
                      stationCode={selectedTier.stationCode}
                      onSend={onSendRadio}
                      onClose={() => setShowWalkieDrawer(false)}
                    />
                  </div>
                )}

                {/* Optional Toggleable Live 3D Station Camera Viewport Dock */}
                {show3dPreview && !showWalkieDrawer && (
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
            ) : section === 'LIVE_OPERATIONS' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <LiveOperationsView {...sharedViewProps} />
              </div>
            ) : section === 'SIGNAL_CONTROL' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <SignalControlView {...sharedViewProps} />
              </div>
            ) : section === 'POINT_CONTROL' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <PointControlView {...sharedViewProps} />
              </div>
            ) : section === 'TRAIN_MANAGEMENT' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <TrainManagementView {...sharedViewProps} />
              </div>
            ) : section === 'PLATFORM_MANAGEMENT' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <PlatformManagementView {...sharedViewProps} />
              </div>
            ) : section === 'TIMETABLE' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <TimetableView {...sharedViewProps} />
              </div>
            ) : section === 'WALKIE_TALKIE' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <WalkieTalkieView {...sharedViewProps} />
              </div>
            ) : section === 'INCIDENTS' ? (
              <div className="flex-1 min-w-0 min-h-0">
                <IncidentsView {...sharedViewProps} />
              </div>
            ) : (
              <div className="flex-1 min-w-0 min-h-0">
                <ReportsView {...sharedViewProps} />
              </div>
            )}
          </div>
        </main>

        {/* ZONE 4: RIGHT INFORMATION PANEL (Smart Train Details + Signal Control Panel) */}
        <aside
          className={`shrink-0 bg-[#0A101B] border-l border-slate-800 flex flex-col transition-all duration-150 ${
            rightCollapsed ? 'w-11' : 'w-80 xl:w-[356px]'
          }`}
        >
          <div className="p-2 border-b border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setRightCollapsed((c) => !c)}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white shrink-0"
              title={rightCollapsed ? 'Expand Information Panel' : 'Collapse Information Panel'}
            >
              {rightCollapsed ? (
                <PanelRightOpen className="w-4 h-4" />
              ) : (
                <PanelRightClose className="w-4 h-4" />
              )}
            </button>
            {!rightCollapsed && (
              <div className="flex-1 grid grid-cols-2 gap-1 bg-[#0E1523] border border-slate-800 rounded-lg p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setRightTab('TRAIN_INFO')}
                  className={`py-1 rounded font-semibold transition-colors ${
                    rightTab === 'TRAIN_INFO'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Train Info
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('SIGNAL_CONTROL')}
                  className={`py-1 rounded font-semibold transition-colors whitespace-nowrap ${
                    rightTab === 'SIGNAL_CONTROL'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {isBeginner ? 'Signal' : `Signal (${selectedSignalId})`}
                </button>
              </div>
            )}
          </div>

          {!rightCollapsed && (
            <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
              {rightTab === 'SIGNAL_CONTROL' ? (
                <>
                  {/* Quick Signal Selector Buttons inside Right Panel */}
                  <div className={isBeginner ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-4 gap-1'}>
                    {interlocking.signals.map((sig) => {
                      const awaiting = Boolean(sig.lockedRouteId && sig.aspect === 'RED' && !sig.faulted);
                      const isGreen = sig.aspect !== 'RED' && !sig.faulted;
                      const shortFriendly =
                        sig.id === 'S1'
                          ? 'West Home'
                          : sig.id === 'S2'
                          ? 'East Home'
                          : sig.id === 'S3'
                          ? 'PF 3 Signal'
                          : sig.id === 'S4'
                          ? 'PF 4 Signal'
                          : sig.id === 'S5'
                          ? 'PF 2 Signal'
                          : sig.id === 'S6'
                          ? 'PF 1 Signal'
                          : sig.id === 'SH1'
                          ? 'West Yard'
                          : 'East Yard';
                      return (
                        <button
                          key={sig.id}
                          type="button"
                          onClick={() => setSelectedSignalId(sig.id)}
                          className={`py-1.5 px-2 rounded text-[11px] font-semibold border transition-colors whitespace-nowrap truncate ${
                            selectedSignalId === sig.id
                              ? 'bg-amber-500 border-amber-400 text-slate-950 font-bold'
                              : isGreen
                              ? 'bg-emerald-950/60 border-emerald-600/70 text-emerald-200'
                              : awaiting
                              ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                              : 'bg-[#0E1523] border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          {isBeginner ? shortFriendly : sig.id}
                        </button>
                      );
                    })}
                  </div>

                  <SignalControlPanel
                    interlocking={interlocking}
                    signalId={selectedSignalId}
                    operatingMode={operatingMode}
                    compact
                    lastValidationMessage={routeFeedback}
                    onOneClickAuthorize={handleOneClickAuthorize}
                    onLockRoute={handleLockRouteAction}
                    onClearSignal={handleClearSignalAction}
                    onSetSignalDanger={handleSetSignalDangerAction}
                    onCancelRoute={handleCancelRouteAction}
                    onAuthorizeCallingOn={handleDiagramCallingOn}
                    onRepairSignalFault={sharedViewProps.onRepairSignalFault}
                  />
                </>
              ) : (
                /* Selected Train Summary + 1-Click Action (Beginner) or Full Technical View (Advanced) */
                <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold text-amber-400">
                      {isBeginner ? 'TRAIN SUMMARY' : 'SELECTED TRAIN'}
                    </span>
                    {selectedTrain && !isBeginner && (
                      <span className="font-mono text-[11px] text-slate-400">
                        P{selectedTrain.priority} · {selectedTrain.locoId}
                      </span>
                    )}
                  </div>

                  {selectedTrain && selectedIdentity.valid ? (
                    isBeginner ? (
                      (() => {
                        const assignedPf =
                          platformAllocations[selectedTrain.id] || selectedTrain.assignedPlatform;
                        const pfReadable = assignedPf.replace('PF-', 'Platform ');
                        const isAtPf =
                          Math.abs(selectedTrain.distanceKm - selectedTier.km) <= 0.25;
                        const targetRouteId = isAtPf
                          ? selectedTrainDepartureRouteId
                          : selectedTrainArrivalRouteId;
                        const targetSigId = isAtPf
                          ? assignedPf === 'PF-1'
                            ? 'S6'
                            : assignedPf === 'PF-2'
                            ? 'S5'
                            : assignedPf === 'PF-4'
                            ? 'S4'
                            : 'S3'
                          : selectedTrain.direction === 'DOWN'
                          ? 'S1'
                          : 'S2';
                        const targetSig = interlocking.signals.find((s) => s.id === targetSigId);
                        const aspect = targetSig?.aspect || selectedTrain.currentAspect || 'RED';
                        const isClearedForThis =
                          targetSig?.activeRouteId === targetRouteId &&
                          targetSig.aspect !== 'RED' &&
                          !targetSig.faulted;
                        const pfCircuit = interlocking.circuits.find(
                          (c) => c.id === assignedPf.replace('PF-', 'T_PF')
                        );
                        const pfBusyByOther =
                          !isAtPf &&
                          pfCircuit?.occupiedBy &&
                          pfCircuit.occupiedBy !== selectedTrain.trainNumber;

                        const oneLineHelp = targetSig?.faulted
                          ? 'Signal needs a quick repair before the train can go. Click Signal tab to fix it.'
                          : isClearedForThis
                          ? `Signal is already open for ${pfReadable}. The train is moving safely.`
                          : isAtPf
                          ? `Train is halted at ${pfReadable}. Click Send Train when ready for departure.`
                          : pfBusyByOther
                          ? `${pfReadable} is currently in use by Train ${pfCircuit?.occupiedBy}. Pick the other platform below or wait.`
                          : `Track to ${pfReadable} is free. Click Give Entry Signal to let this train enter.`;

                        const dotTone =
                          aspect === 'GREEN'
                            ? 'bg-emerald-500'
                            : aspect === 'RED'
                            ? 'bg-red-500'
                            : 'bg-amber-400';

                        return (
                          <>
                            <div>
                              <div className="font-display text-lg font-bold text-slate-50 leading-tight">
                                {selectedIdentity.trainNumber} – {selectedIdentity.trainName}
                              </div>
                              <div className="text-[11px] text-slate-300 mt-1">
                                To <strong className="text-slate-100">{selectedTrain.destinationName}</strong>{' '}
                                · Requested <strong className="text-emerald-300">{pfReadable}</strong>
                              </div>
                            </div>

                            {/* Current Signal Status + 1-line explanation */}
                            <div className="bg-[#090D16] border border-slate-800 rounded-lg p-2.5 space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-slate-400">Current Signal Status</span>
                                <span className="flex items-center gap-1.5 font-mono font-bold text-slate-100">
                                  <span className={`w-2 h-2 rounded-full ${dotTone}`} />
                                  <span>{formatAspectLabel(aspect, 'BEGINNER')}</span>
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-300 leading-snug">
                                {oneLineHelp}
                              </p>
                            </div>

                            {/* One Large Primary Action Button */}
                            <button
                              type="button"
                              onClick={() => handleOneClickAuthorize(targetRouteId)}
                              className={`w-full py-3 px-3 rounded-xl text-xs font-bold tracking-wide transition-colors whitespace-nowrap ${
                                isClearedForThis
                                  ? 'bg-emerald-700/60 border border-emerald-500 text-emerald-100'
                                  : isAtPf
                                  ? 'bg-sky-600 hover:bg-sky-500 text-white'
                                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                              }`}
                            >
                              {isClearedForThis
                                ? isAtPf
                                  ? 'DEPARTURE SIGNAL GREEN'
                                  : 'ENTRY SIGNAL GREEN'
                                : isAtPf
                                ? 'SEND TRAIN'
                                : 'GIVE ENTRY SIGNAL'}
                            </button>

                            {isClearedForThis && targetSig && (
                              <button
                                type="button"
                                onClick={() => handleSetSignalDangerAction(targetSig.id)}
                                className="w-full py-1.5 px-3 rounded-lg bg-red-950/60 border border-red-700/80 hover:bg-red-900/70 text-red-100 text-[11px] font-semibold whitespace-nowrap"
                              >
                                Set Signal Back to Red (Stop)
                              </button>
                            )}

                            {/* Platform Choice + Contact Train Driver */}
                            <div className="pt-2 border-t border-slate-800 space-y-2">
                              <div className="text-[11px] font-semibold text-slate-300">
                                Assign Platform
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                {(selectedTrain.direction === 'DOWN'
                                  ? ['PF-3', 'PF-4']
                                  : ['PF-2', 'PF-1']
                                ).map((pfId) => {
                                  const assigned = assignedPf === pfId;
                                  return (
                                    <button
                                      key={pfId}
                                      type="button"
                                      onClick={() => onAllocatePlatform(selectedTrain.id, pfId)}
                                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                                        assigned
                                          ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                                          : 'bg-[#090D16] border-slate-700 hover:border-amber-500 text-slate-200'
                                      }`}
                                    >
                                      {pfId.replace('PF-', 'Platform ')}{' '}
                                      {pfId === 'PF-4' || pfId === 'PF-1' ? '(Loop)' : '(Main)'}
                                    </button>
                                  );
                                })}
                              </div>

                              <button
                                type="button"
                                onClick={() => handleContactDriver(selectedTrain)}
                                className="w-full py-2 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                              >
                                <PhoneCall className="w-3.5 h-3.5 text-amber-400" />
                                <span>Contact Train Driver</span>
                              </button>
                            </div>

                            {/* Collapsible Advanced Information */}
                            <div className="pt-1 border-t border-slate-800/80">
                              <button
                                type="button"
                                onClick={() => setShowAdvancedTrainInfo((v) => !v)}
                                className="w-full py-1.5 flex items-center justify-between text-[11px] text-slate-400 hover:text-slate-200"
                              >
                                <span>Advanced Information</span>
                                {showAdvancedTrainInfo ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                              {showAdvancedTrainInfo && (
                                <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] bg-[#090D16] border border-slate-800 rounded-lg p-2.5">
                                  <div>
                                    <span className="text-slate-400">Type:</span>{' '}
                                    <span className="text-slate-100">{selectedTrain.category}</span>
                                  </div>
                                  <div>
                                    <span className="text-slate-400">Speed:</span>{' '}
                                    <span className="font-mono tabular-nums text-emerald-300">
                                      {Math.round(selectedTrain.speedKmh)} km/h
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-slate-400">Distance:</span>{' '}
                                    <span className="font-mono tabular-nums text-slate-100">
                                      {Math.abs(selectedTrain.distanceKm - selectedTier.km).toFixed(1)} km
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-slate-400">Arr / Dep:</span>{' '}
                                    <span className="font-mono tabular-nums text-sky-300">
                                      {selectedTrain.scheduledArrival} / {selectedTrain.scheduledDeparture}
                                    </span>
                                  </div>
                                  <div className="col-span-2 text-slate-300">
                                    Driver: {selectedTrain.locoPilotName} ({selectedTrain.locoId})
                                  </div>
                                </div>
                              )}
                            </div>
                          </>
                        );
                      })()
                    ) : (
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
                            <span className="text-slate-100 font-medium">
                              {selectedTrain.category}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">Direction:</span>{' '}
                            <span className="text-slate-100 font-mono">
                              {selectedTrain.direction}
                            </span>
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
                              {Math.abs(selectedTrain.distanceKm - selectedTier.km).toFixed(1)} km (
                              {selectedTrain.currentCircuitId || 'Corridor'})
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">Platform:</span>{' '}
                            <span className="text-emerald-400 font-mono font-bold">
                              {platformAllocations[selectedTrain.id] ||
                                selectedTrain.assignedPlatform}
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
                            <span
                              className={`font-mono ${
                                selectedTrain.delayMin > 0 ? 'text-amber-400' : 'text-emerald-400'
                              }`}
                            >
                              {selectedTrain.delayMin > 0
                                ? `+${selectedTrain.delayMin} min`
                                : 'On Time'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">Signal:</span>{' '}
                            <span className="text-slate-100 font-mono">
                              {currentTrainSignal
                                ? `${currentTrainSignal.id} (${currentTrainSignal.aspect})`
                                : selectedTrain.currentAspect}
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
                              {selectedTrain.status.replace(/_/g, ' ')} ·{' '}
                              {Math.round(selectedTrain.speedKmh)} km/h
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

                        {/* Smart Train Actions (Route Lock, Clear Signal, Contact Crew) */}
                        <div className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleLockRouteAction(selectedTrainArrivalRouteId)}
                            className="py-1.5 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold"
                          >
                            Lock Arrival Route
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLockRouteAction(selectedTrainDepartureRouteId)}
                            className="py-1.5 px-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold"
                          >
                            Lock Departure
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSendRadio(
                                'CH-2 Loco Pilot VHF',
                                `SM ${selectedTier.stationCode} calling ${selectedTrain.trainNumber} (${selectedTrain.locoPilotName}): Confirm platform ${
                                  platformAllocations[selectedTrain.id] ||
                                  selectedTrain.assignedPlatform
                                } and observe Home signal, over.`,
                                'NORMAL',
                                selectedTrain.trainNumber,
                                'LOCO_PILOT'
                              )
                            }
                            className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-semibold flex items-center justify-center gap-1"
                          >
                            <PhoneCall className="w-3 h-3 text-amber-400" />
                            <span>Call Loco Pilot</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSendRadio(
                                'CH-3 Section Control',
                                `SM ${selectedTier.stationCode} to Section Control: Updating priority path for ${selectedTrain.trainNumber} (${selectedTrain.name}), over.`,
                                'NORMAL',
                                selectedTrain.trainNumber,
                                'CONTROL_ROOM'
                              )
                            }
                            className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-semibold flex items-center justify-center gap-1"
                          >
                            <PhoneCall className="w-3 h-3 text-sky-400" />
                            <span>Control Room</span>
                          </button>
                        </div>
                      </>
                    )
                  ) : (
                    <p className="text-slate-400">
                      Select an active train on the map to inspect details.
                    </p>
                  )}
                </div>
              )}

              {/* Helpful Suggestions / AI Dispatch Advisor */}
              <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-3.5 space-y-2">
                <div className="text-[11px] font-mono font-bold text-sky-400">
                  {isBeginner ? 'HELPFUL SUGGESTIONS' : 'AI DISPATCH ADVISOR'}
                </div>
                {adviceList.map((adv) => (
                  <div
                    key={adv.id}
                    className="p-2.5 rounded-lg bg-[#090D16] border border-slate-800 space-y-1"
                  >
                    <div className="font-semibold text-slate-100">{adv.title}</div>
                    <p className="text-[11px] text-slate-400">{adv.explanation}</p>
                    {adv.suggestedAction && (
                      <p className="text-[11px] text-emerald-300 font-medium">
                        {adv.suggestedAction}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Approaching Trains Quick Picker */}
              <div className="bg-[#0E1523] border border-slate-800 rounded-xl p-3.5 space-y-2">
                <div className="text-[11px] font-mono font-bold text-slate-400">
                  {isBeginner
                    ? `APPROACHING TRAINS (${approachingTrains.length})`
                    : `APPROACHING QUEUE (${approachingTrains.length})`}
                </div>
                <div className="space-y-1.5">
                  {approachingTrains.slice(0, 5).map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => {
                        onSelectTrain(tr.id);
                        setRightTab('TRAIN_INFO');
                      }}
                      className={`w-full text-left p-2 rounded-lg border text-[11px] flex items-center justify-between transition-colors ${
                        selectedTrain?.id === tr.id
                          ? 'bg-amber-500/15 border-amber-500 text-slate-50'
                          : 'bg-[#090D16] border-slate-800 hover:border-slate-600 text-slate-300'
                      }`}
                    >
                      <span className="font-mono font-bold text-amber-400">{tr.trainNumber}</span>
                      <span className="truncate mx-2 flex-1">{tr.name}</span>
                      <span className="font-mono tabular-nums text-slate-400 shrink-0">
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

      {/* ZONE 5: BOTTOM ACTIVITY PANEL (Exact Filter Tabs: All, Incoming Calls, Arrivals, Departures, Signals, Warnings) */}
      <section
        className={`shrink-0 bg-[#0A101B] border-t border-slate-800 flex flex-col transition-all duration-150 ${
          bottomCollapsed ? 'h-9' : 'h-36'
        }`}
      >
        <div className="h-9 px-4 border-b border-slate-800/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 overflow-x-auto">
            <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <Activity className="w-3.5 h-3.5 text-amber-400" />
              <span>Station Activity Feed</span>
            </span>

            {!bottomCollapsed && (
              <div className="flex items-center gap-1 text-[11px]">
                {(
                  [
                    ['ALL', 'All'],
                    ['INCOMING_CALLS', 'Incoming Calls'],
                    ['ARRIVAL', 'Arrivals'],
                    ['DEPARTURE', 'Departures'],
                    ['SIGNAL', 'Signals'],
                    ['WARNING', 'Warnings'],
                  ] as Array<[ActivityTab, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActivityFilter(id)}
                    className={`px-2 py-0.5 rounded font-medium whitespace-nowrap shrink-0 ${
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
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white shrink-0"
            title={bottomCollapsed ? 'Expand Activity Log' : 'Collapse Activity Log'}
          >
            {bottomCollapsed ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>

        {!bottomCollapsed && (
          <div className="flex-1 overflow-y-auto px-4 py-1.5 space-y-1 text-xs font-mono">
            {filteredActivities.length === 0 ? (
              <div className="text-[11px] text-slate-500 py-2">
                No entries recorded for this filter yet.
              </div>
            ) : (
              filteredActivities
                .slice(-18)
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
                          : act.category === 'ARRIVAL' || act.category === 'PLATFORM'
                          ? 'text-emerald-400'
                          : act.category === 'DEPARTURE'
                          ? 'text-sky-300'
                          : 'text-amber-300'
                      }`}
                    >
                      [{act.category}]
                    </span>
                    <span className="text-slate-200">{act.text}</span>
                  </div>
                ))
            )}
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
                <label className="block text-slate-400 mb-1">Interface Mode</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeOperatingMode('BEGINNER')}
                    className={`py-2 rounded-lg font-semibold ${
                      operatingMode === 'BEGINNER'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    Beginner Mode (Plain Labels)
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeOperatingMode('ADVANCED')}
                    className={`py-2 rounded-lg font-semibold ${
                      operatingMode === 'ADVANCED'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    Advanced Mode (Railway Codes)
                  </button>
                </div>
              </div>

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
                <label className="block text-slate-400 mb-1">
                  Time of Day Lighting (3D Station)
                </label>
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

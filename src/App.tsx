import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { railwayAudio } from './audio/railwayAudio';
import { ControlRoomConsole } from './components/ControlRoomConsole';
import { DispatchHub, LaunchConfig } from './components/DispatchHub';
import { GuardAndAlpHUD } from './components/GuardAndAlpHUD';
import { LocoPilotHUD } from './components/LocoPilotHUD';
import { StationMasterConsole } from './components/StationMasterConsole';
import {
  getLocoById,
  getRouteById,
  getTrainByNumber,
  STATION_TIERS,
} from './data/indianRailwaysData';
import { stepTrainPhysics } from './engine/trainPhysics';
import {
  applyInterlockingPointToggle,
  applyInterlockingRouteSet,
  createInitialWorldState,
  formatRailwayClock,
  stepWorldTraffic,
  WorldSimulationState,
} from './engine/worldTrafficEngine';
import { RailwayWorldScene } from './three/RailwayWorldScene';
import {
  CameraMode,
  CareerProfile,
  CareerRole,
  PhysicsState,
  RadioChannel,
  RadioMessage,
  SignalAspect,
  StationTier,
  WorldTrainState,
} from './types/railway';

const CAREER_STORAGE_KEY = 'ir_railsanchalan_career_v1';
const SAVED_WORLD_STORAGE_KEY = 'ir_railsanchalan_saved_world_v1';

interface SavedWorldSnapshot {
  session: LaunchConfig;
  physics: PhysicsState;
  world: WorldSimulationState;
  savedAtIso: string;
}

function loadCareer(): CareerProfile {
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CareerProfile>;
      return {
        callsign: parsed.callsign || 'LP-30285',
        rank: parsed.rank || 'Senior Assistant Loco Pilot',
        smRank: parsed.smRank || 'Station Master (Grade II)',
        xp: parsed.xp ?? 420,
        kmDriven: parsed.kmDriven ?? 18.4,
        stationsManaged: parsed.stationsManaged ?? 2,
        overtakesManaged: parsed.overtakesManaged ?? 1,
        perfectStops: parsed.perfectStops ?? 3,
        spadIncidents: parsed.spadIncidents ?? 0,
        completedScenarios: parsed.completedScenarios || [],
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    callsign: 'LP-30285',
    rank: 'Senior Assistant Loco Pilot',
    smRank: 'Station Master (Grade II)',
    xp: 420,
    kmDriven: 18.4,
    stationsManaged: 2,
    overtakesManaged: 1,
    perfectStops: 3,
    spadIncidents: 0,
    completedScenarios: [],
  };
}

function getRankForXp(xp: number): string {
  if (xp >= 2500) return 'Chief Mail / Rajdhani Loco Pilot';
  if (xp >= 1400) return 'Senior Mail Express Loco Pilot';
  if (xp >= 700) return 'Loco Pilot (Goods / Passenger)';
  if (xp >= 300) return 'Senior Assistant Loco Pilot';
  return 'Trainee Assistant Loco Pilot';
}

function getSmRankForXp(xp: number): string {
  if (xp >= 2000) return 'Chief Station Superintendent';
  if (xp >= 1200) return 'Senior Station Master (Junction)';
  if (xp >= 600) return 'Station Master (Grade I)';
  if (xp >= 250) return 'Station Master (Grade II)';
  return 'Assistant Station Master';
}

function loadSavedWorld(): SavedWorldSnapshot | null {
  try {
    const raw = localStorage.getItem(SAVED_WORLD_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedWorldSnapshot;
  } catch {
    return null;
  }
}

function createInitialPhysics(
  startKm: number,
  locoDriveType: 'ELECTRIC' | 'DIESEL' | 'EMU',
  mode: string
): PhysicsState {
  const autoStart = mode !== 'TRAINING';
  return {
    distanceKm: startKm,
    speedKmh: 0,
    speedMs: 0,
    throttleNotch: 0,
    reverser: 1,
    a9Brake: autoStart ? 0 : 0.4,
    sa9Brake: 0,
    emergencyBrake: false,
    pantographUp: locoDriveType !== 'DIESEL' ? autoStart : false,
    vcbClosed: locoDriveType !== 'DIESEL' ? autoStart : false,
    dieselEngineRunning: locoDriveType === 'DIESEL' ? autoStart : false,
    headlightMode: 'DIM',
    wiperActive: false,
    sanderActive: false,
    hornActive: false,
    tractiveEffortKN: 0,
    brakingEffortKN: 0,
    gradientPerMille: 0,
    bpPressure: autoStart ? 5.0 : 4.2,
    fpPressure: 6.0,
    bcPressure: autoStart ? 0.0 : 1.6,
    oheVoltageKV: locoDriveType !== 'DIESEL' && autoStart ? 25.2 : 0,
    motorAmps: 0,
    wheelSlip: false,
    vcdTimerSec: 0,
    vcdWarning: false,
    permittedSpeedKmh: 110,
    nextSignalAspect: 'GREEN',
    nextSignalDistanceM: 850,
    nextSignalName: 'AUTO-1',
    spadCount: 0,
    overspeedSeconds: 0,
    comfortScore: 100,
    doorsOpen: false,
    stationHaltedAtCode: null,
    boardingProgress: 0,
    activeLane: 'DOWN_MAIN',
    departure: {
      atStationCode: null,
      atStationName: null,
      scheduledHaltSec: 0,
      elapsedHaltSec: 0,
      boardingComplete: false,
      brakeContinuityConfirmed: autoStart,
      guardSignal: 'NONE',
      guardReady: false,
      routeVerified: true,
      departureSignalCleared: true,
    },
  };
}

function computeAiAutopilotControls(
  phys: PhysicsState,
  locoDriveType: 'ELECTRIC' | 'DIESEL' | 'EMU'
): PhysicsState {
  const isElectric = locoDriveType !== 'DIESEL';
  let next = { ...phys };

  if (isElectric) {
    if (!next.pantographUp) next.pantographUp = true;
    if (!next.vcbClosed) next.vcbClosed = true;
  } else {
    if (!next.dieselEngineRunning) next.dieselEngineRunning = true;
  }
  next.reverser = 1;

  // Acknowledge VCD automatically unless in ALP training mode where player assists
  if (next.vcdTimerSec > 48) {
    next.vcdTimerSec = 0;
    next.vcdWarning = false;
  }

  // Respect station halt and Guard departure signal
  if (next.stationHaltedAtCode) {
    next.doorsOpen = !next.departure.boardingComplete;
    if (!next.departure.guardReady || !next.departure.departureSignalCleared) {
      next.throttleNotch = 0;
      next.a9Brake = 0.35;
      return next;
    }
  }

  // Target speed based on aspect and permitted section speed
  let targetSpeed = next.permittedSpeedKmh - 4;
  if (next.nextSignalAspect === 'RED') {
    targetSpeed = next.nextSignalDistanceM < 280 ? 0 : Math.min(targetSpeed, 25);
  } else if (next.nextSignalAspect === 'YELLOW') {
    targetSpeed = Math.min(targetSpeed, 45);
  } else if (next.nextSignalAspect === 'DOUBLE_YELLOW') {
    targetSpeed = Math.min(targetSpeed, 75);
  }

  if (next.emergencyBrake && next.nextSignalAspect !== 'RED') {
    next.emergencyBrake = false;
  }

  if (targetSpeed === 0) {
    next.throttleNotch = 0;
    next.a9Brake = next.speedKmh > 2 ? 0.55 : 0.25;
  } else if (next.speedKmh < targetSpeed - 5) {
    next.a9Brake = 0;
    next.sa9Brake = 0;
    next.throttleNotch = next.speedKmh < targetSpeed - 25 ? 7 : 4;
  } else if (next.speedKmh > targetSpeed + 2) {
    next.throttleNotch = -2;
    next.a9Brake = next.speedKmh > targetSpeed + 10 ? 0.3 : 0.1;
  } else {
    next.throttleNotch = 1;
    next.a9Brake = 0;
  }

  return next;
}

export default function App() {
  const [career, setCareer] = useState<CareerProfile>(loadCareer);
  const [savedSnapshot, setSavedSnapshot] = useState<SavedWorldSnapshot | null>(loadSavedWorld);
  const [activeSession, setActiveSession] = useState<LaunchConfig | null>(null);
  const [config, setConfig] = useState<LaunchConfig>({
    mode: 'FREE_DRIVE',
    role: 'LOCO_PILOT',
    trainNumber: '12727',
    locoId: 'WAP-7',
    routeId: 'SC-BZA',
    startKm: 128.5,
    weather: 'CLEAR',
    timeOfDay: 'GOLDEN',
    graphicsPreset: 'HIGH',
    stationTierId: 'tier-4-kzj',
    callsign: 'LP-30285',
  });

  const [cameraMode, setCameraMode] = useState<CameraMode>('CAB');
  const cameraModeRef = useRef<CameraMode>('CAB');
  cameraModeRef.current = cameraMode;
  const lastAnnouncedStationRef = useRef<string | null>(null);
  const [muted, setMuted] = useState(false);

  const activeTrain = useMemo(
    () => getTrainByNumber(activeSession?.trainNumber || config.trainNumber),
    [activeSession?.trainNumber, config.trainNumber]
  );
  const activeLoco = useMemo(
    () => getLocoById(activeSession?.locoId || config.locoId),
    [activeSession?.locoId, config.locoId]
  );
  const activeRoute = useMemo(
    () => getRouteById(activeSession?.routeId || config.routeId),
    [activeSession?.routeId, config.routeId]
  );
  const activeTier: StationTier = useMemo(() => {
    const id = activeSession?.stationTierId || config.stationTierId;
    return STATION_TIERS.find((t) => t.id === id) || STATION_TIERS[3];
  }, [activeSession?.stationTierId, config.stationTierId]);

  const physicsRef = useRef<PhysicsState>(
    createInitialPhysics(128.5, 'ELECTRIC', 'FREE_DRIVE')
  );
  const [hudPhysics, setHudPhysics] = useState<PhysicsState>(physicsRef.current);

  const initialWorld = useMemo(
    () =>
      createInitialWorldState(
        getRouteById('SC-BZA'),
        '12727',
        'WAP-7',
        128.5,
        STATION_TIERS[3],
        true
      ),
    []
  );
  const worldRef = useRef<WorldSimulationState>(initialWorld);
  const worldTrainsRef = useRef<WorldTrainState[]>(initialWorld.trains);
  const [worldState, setWorldState] = useState<WorldSimulationState>(initialWorld);

  const hudSyncAccumRef = useRef(0);
  const worldUiSyncAccumRef = useRef(0);
  const lastKmLoggedRef = useRef(0);

  // Persist career updates
  useEffect(() => {
    try {
      localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(career));
    } catch {
      // ignore
    }
  }, [career]);

  const commitWorld = useCallback((nextWorld: WorldSimulationState) => {
    worldRef.current = nextWorld;
    worldTrainsRef.current = nextWorld.trains;
    setWorldState(nextWorld);
  }, []);

  const handleSaveWorld = useCallback(() => {
    if (!activeSession) return;
    const snap: SavedWorldSnapshot = {
      session: activeSession,
      physics: physicsRef.current,
      world: worldRef.current,
      savedAtIso: new Date().toISOString(),
    };
    try {
      localStorage.setItem(SAVED_WORLD_STORAGE_KEY, JSON.stringify(snap));
      setSavedSnapshot(snap);
    } catch {
      // ignore
    }
  }, [activeSession]);

  const handleResumeSavedWorld = useCallback(() => {
    if (!savedSnapshot) return;
    railwayAudio.init();
    physicsRef.current = savedSnapshot.physics;
    setHudPhysics(savedSnapshot.physics);
    commitWorld(savedSnapshot.world);
    lastKmLoggedRef.current = savedSnapshot.physics.distanceKm;
    setCameraMode(
      savedSnapshot.session.role === 'GUARD'
        ? 'GUARD_VAN'
        : savedSnapshot.session.role === 'ASSISTANT_LOCO_PILOT'
        ? 'ALP_SEAT'
        : 'CAB'
    );
    setConfig(savedSnapshot.session);
    setActiveSession(savedSnapshot.session);
  }, [savedSnapshot, commitWorld]);

  const handleLaunch = useCallback(
    (launchCfg: LaunchConfig) => {
      railwayAudio.init();
      const loco = getLocoById(launchCfg.locoId);
      const route = getRouteById(launchCfg.routeId);
      const tier =
        STATION_TIERS.find((t) => t.id === launchCfg.stationTierId) || STATION_TIERS[3];

      const initialPhys = createInitialPhysics(
        launchCfg.startKm,
        loco.driveType,
        launchCfg.mode
      );
      if (
        launchCfg.weather === 'LIGHT_RAIN' ||
        launchCfg.weather === 'MONSOON' ||
        launchCfg.weather === 'THUNDERSTORM'
      ) {
        initialPhys.wiperActive = true;
      }
      if (
        launchCfg.timeOfDay === 'NIGHT' ||
        launchCfg.timeOfDay === 'MIDNIGHT' ||
        launchCfg.weather === 'FOG' ||
        launchCfg.weather === 'MIST'
      ) {
        initialPhys.headlightMode = 'BRIGHT';
      }
      physicsRef.current = initialPhys;
      lastKmLoggedRef.current = launchCfg.startKm;
      lastAnnouncedStationRef.current = null;
      setHudPhysics(initialPhys);

      const newWorld = createInitialWorldState(
        route,
        launchCfg.trainNumber,
        launchCfg.locoId,
        launchCfg.startKm,
        tier,
        launchCfg.role === 'LOCO_PILOT' ||
          launchCfg.role === 'ASSISTANT_LOCO_PILOT' ||
          launchCfg.role === 'GUARD'
      );
      commitWorld(newWorld);

      setCameraMode(
        launchCfg.role === 'GUARD'
          ? 'GUARD_VAN'
          : launchCfg.role === 'ASSISTANT_LOCO_PILOT'
          ? 'ALP_SEAT'
          : 'CAB'
      );
      setConfig(launchCfg);
      setActiveSession(launchCfg);
    },
    [commitWorld]
  );

  // Derived Station Master signal aspect for Kazipet Jn (S-1)
  const kzJS1Aspect: SignalAspect | undefined = useMemo(() => {
    if (activeTier.stationCode !== 'KZJ' && activeSession?.role !== 'STATION_MASTER') {
      return undefined;
    }
    const s1 = worldState.interlocking.signals.find((s) => s.id === 'S1');
    return s1?.aspect;
  }, [activeTier.stationCode, activeSession?.role, worldState.interlocking.signals]);

  // 3D Scene frame step for Cab / ALP / Guard roles
  const handleStepPhysics = useCallback(
    (dt: number) => {
      if (!activeSession) return;
      const world = worldRef.current;
      if (world.paused) return;

      const simDt = dt * (world.timeScale === 20 ? 4 : world.timeScale);

      // AI Loco Pilot drives when player is Guard or Assistant Loco Pilot
      if (activeSession.role !== 'LOCO_PILOT') {
        physicsRef.current = computeAiAutopilotControls(
          physicsRef.current,
          activeLoco.driveType
        );
      }

      const nextPhys = stepTrainPhysics(
        physicsRef.current,
        simDt,
        activeLoco,
        activeTrain.composition,
        activeRoute,
        activeTrain.maxPermittedSpeedKmh,
        activeSession.weather,
        activeSession.timeOfDay,
        world.trains,
        activeTrain.number,
        world.maintenanceBlocks,
        kzJS1Aspect
      );
      physicsRef.current = nextPhys;

      if (
        nextPhys.stationHaltedAtCode &&
        lastAnnouncedStationRef.current !== nextPhys.stationHaltedAtCode
      ) {
        lastAnnouncedStationRef.current = nextPhys.stationHaltedAtCode;
        railwayAudio.playStationAnnouncement(
          activeTrain.number,
          activeTrain.name,
          nextPhys.departure.atStationName || nextPhys.stationHaltedAtCode,
          1
        );
      } else if (!nextPhys.stationHaltedAtCode) {
        lastAnnouncedStationRef.current = null;
      }

      const nextWorld = stepWorldTraffic(
        world,
        dt,
        activeRoute,
        nextPhys.distanceKm,
        nextPhys.speedKmh,
        activeTrain.number,
        false,
        activeTier.km
      );
      worldRef.current = nextWorld;
      worldTrainsRef.current = nextWorld.trains;

      const energized =
        activeLoco.driveType === 'DIESEL'
          ? nextPhys.dieselEngineRunning
          : nextPhys.pantographUp && nextPhys.vcbClosed;

      railwayAudio.updateFrame(
        dt,
        nextPhys.speedKmh,
        nextPhys.throttleNotch,
        activeLoco.driveType,
        energized,
        activeSession.role === 'LOCO_PILOT' || activeSession.role === 'ASSISTANT_LOCO_PILOT'
          ? nextPhys.vcdWarning
          : false
      );

      hudSyncAccumRef.current += dt;
      if (hudSyncAccumRef.current >= 0.065) {
        hudSyncAccumRef.current = 0;
        setHudPhysics(nextPhys);
      }

      worldUiSyncAccumRef.current += dt;
      if (worldUiSyncAccumRef.current >= 0.35) {
        worldUiSyncAccumRef.current = 0;
        setWorldState(nextWorld);
      }
    },
    [activeSession, activeLoco, activeTrain, activeRoute, kzJS1Aspect, activeTier.km]
  );

  // Background 24h traffic tick when player is in Station Master or Control Room (3D canvas unmounted)
  useEffect(() => {
    if (
      !activeSession ||
      (activeSession.role !== 'STATION_MASTER' && activeSession.role !== 'CONTROL_ROOM')
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      const world = worldRef.current;
      if (world.paused) return;

      // Also advance the AI-driven player train quietly along the corridor
      physicsRef.current = computeAiAutopilotControls(
        physicsRef.current,
        activeLoco.driveType
      );
      const nextPhys = stepTrainPhysics(
        physicsRef.current,
        0.25 * world.timeScale,
        activeLoco,
        activeTrain.composition,
        activeRoute,
        activeTrain.maxPermittedSpeedKmh,
        activeSession.weather,
        activeSession.timeOfDay,
        world.trains,
        activeTrain.number,
        world.maintenanceBlocks,
        world.interlocking.signals.find((s) => s.id === 'S1')?.aspect
      );
      physicsRef.current = nextPhys;

      const nextWorld = stepWorldTraffic(
        world,
        0.25,
        activeRoute,
        nextPhys.distanceKm,
        nextPhys.speedKmh,
        activeTrain.number,
        activeSession.role === 'STATION_MASTER',
        activeTier.km
      );
      commitWorld(nextWorld);
    }, 250);

    return () => window.clearInterval(timer);
  }, [
    activeSession,
    activeLoco,
    activeTrain,
    activeRoute,
    activeTier.km,
    commitWorld,
  ]);

  const handleUpdateControls = useCallback((patch: Partial<PhysicsState>) => {
    railwayAudio.init();
    const prev = physicsRef.current;
    if (typeof patch.a9Brake === 'number' && Math.abs(patch.a9Brake - prev.a9Brake) > 0.05) {
      railwayAudio.playBrakeHiss(0.6);
    }
    if (patch.emergencyBrake && !prev.emergencyBrake) {
      railwayAudio.playBrakeHiss(1.0);
    }
    physicsRef.current = { ...prev, ...patch };
    setHudPhysics(physicsRef.current);
  }, []);

  const handleHornChange = useCallback(
    (active: boolean) => {
      railwayAudio.init();
      railwayAudio.setHorn(active, activeLoco.driveType);
      physicsRef.current = { ...physicsRef.current, hornActive: active };
      setHudPhysics(physicsRef.current);
    },
    [activeLoco.driveType]
  );

  const handleAckVcd = useCallback(() => {
    physicsRef.current = { ...physicsRef.current, vcdTimerSec: 0, vcdWarning: false };
    setHudPhysics(physicsRef.current);
  }, []);

  // Keyboard shortcuts for desktop Loco Pilot driving
  useEffect(() => {
    if (!activeSession || activeSession.role !== 'LOCO_PILOT') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      const cur = physicsRef.current;

      if (key === 'w' || e.key === 'ArrowUp') {
        if (cameraModeRef.current === 'COACH_INTERIOR') return;
        e.preventDefault();
        handleUpdateControls({ throttleNotch: Math.min(10, cur.throttleNotch + 1) });
      } else if (key === 's' || e.key === 'ArrowDown') {
        if (cameraModeRef.current === 'COACH_INTERIOR') return;
        e.preventDefault();
        handleUpdateControls({ throttleNotch: Math.max(-5, cur.throttleNotch - 1) });
      } else if (key === 'd') {
        handleUpdateControls({
          a9Brake: Math.min(1, Number((cur.a9Brake + 0.1).toFixed(1))),
          emergencyBrake: false,
        });
      } else if (key === 'a') {
        handleUpdateControls({
          a9Brake: Math.max(0, Number((cur.a9Brake - 0.1).toFixed(1))),
          emergencyBrake: false,
        });
      } else if (key === 'p') {
        handleUpdateControls({
          pantographUp: !cur.pantographUp,
          vcbClosed: !cur.pantographUp ? cur.vcbClosed : false,
        });
      } else if (key === 'v') {
        if (activeLoco.driveType === 'DIESEL') {
          handleUpdateControls({ dieselEngineRunning: !cur.dieselEngineRunning });
        } else {
          handleUpdateControls({ vcbClosed: cur.pantographUp ? !cur.vcbClosed : false });
        }
      } else if (key === 'h') {
        handleHornChange(true);
      } else if (key === 'l') {
        const next =
          cur.headlightMode === 'OFF' ? 'DIM' : cur.headlightMode === 'DIM' ? 'BRIGHT' : 'OFF';
        handleUpdateControls({ headlightMode: next });
      } else if (key === 'i') {
        handleUpdateControls({ wiperActive: !cur.wiperActive });
      } else if (key === 'x') {
        handleUpdateControls({ sanderActive: !cur.sanderActive });
      } else if (key === 'k') {
        handleAckVcd();
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleUpdateControls({ emergencyBrake: !cur.emergencyBrake, throttleNotch: 0 });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h') {
        handleHornChange(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeSession, activeLoco.driveType, handleUpdateControls, handleHornChange, handleAckVcd]);

  // Station Master actions
  const handleSelectTier = useCallback(
    (tier: StationTier) => {
      setActiveSession((s) => (s ? { ...s, stationTierId: tier.id } : s));
      setConfig((c) => ({ ...c, stationTierId: tier.id }));
      commitWorld({
        ...worldRef.current,
        interlocking: {
          ...worldRef.current.interlocking,
          stationCode: tier.stationCode,
          stationName: tier.stationName,
          tierLevel: tier.tierLevel,
          lastInterlockEvent: `Posting switched to ${tier.stationName} (${tier.stationCode}).`,
        },
      });
    },
    [commitWorld]
  );

  const handleTogglePoint = useCallback(
    (pointId: string) => {
      const nextInterlocking = applyInterlockingPointToggle(
        worldRef.current.interlocking,
        pointId
      );
      commitWorld({
        ...worldRef.current,
        interlocking: nextInterlocking,
      });
    },
    [commitWorld]
  );

  const handleSetRoute = useCallback(
    (routeId: string) => {
      const nextInterlocking = applyInterlockingRouteSet(
        worldRef.current.interlocking,
        routeId
      );
      commitWorld({
        ...worldRef.current,
        interlocking: nextInterlocking,
      });
    },
    [commitWorld]
  );

  // Control Room actions
  const handleTogglePause = useCallback(() => {
    const nextPaused = !worldRef.current.paused;
    commitWorld({ ...worldRef.current, paused: nextPaused });
  }, [commitWorld]);

  const handleSetTimeScale = useCallback(
    (scale: 1 | 5 | 20) => {
      commitWorld({ ...worldRef.current, timeScale: scale });
    },
    [commitWorld]
  );

  const handleHoldTrainInLoop = useCallback(
    (trainId: string) => {
      const world = worldRef.current;
      const target = world.trains.find((t) => t.id === trainId);
      if (!target) return;

      const loopLane = target.direction === 'DOWN' ? 'DOWN_LOOP' : 'UP_LOOP';
      const nextSt =
        activeRoute.stations.find((s) => s.hasLoopLine && Math.abs(s.km - target.distanceKm) < 25) ||
        activeRoute.stations.find((s) => s.hasLoopLine) ||
        activeRoute.stations[0];

      const updatedTrains = world.trains.map((t) =>
        t.id === trainId
          ? {
              ...t,
              lane: loopLane as WorldTrainState['lane'],
              status: 'LOOP_HOLD_OVERTAKE' as const,
              speedKmh: 0,
              haltRemainingSec: 45,
              overtakenBy: 'CONTROL ORDER',
            }
          : t
      );

      const clockStr = formatRailwayClock(world.simClockSeconds);
      const radMsg: RadioMessage = {
        id: `ctrl-${Date.now()}`,
        timestamp: clockStr,
        channel: 'CH-3 Section Control',
        sender: `CTRL ${career.callsign}`,
        role: 'CONTROL_ROOM',
        text: `Directive to SM ${nextSt.code}: Hold ${target.trainNumber} on ${loopLane} for priority Express overtake, over.`,
        priority: 'NORMAL',
      };

      setCareer((prev) => {
        const nextXp = prev.xp + 30;
        return {
          ...prev,
          xp: nextXp,
          rank: getRankForXp(nextXp),
          smRank: getSmRankForXp(nextXp),
          overtakesManaged: prev.overtakesManaged + 1,
        };
      });

      commitWorld({
        ...world,
        trains: updatedTrains,
        radioFeed: [...world.radioFeed.slice(-31), radMsg],
        overtakeLog: [
          ...world.overtakeLog.slice(-17),
          `Control held ${target.trainNumber} on ${loopLane} near ${nextSt.code}.`,
        ],
      });
    },
    [activeRoute.stations, career.callsign, commitWorld]
  );

  const handleReleaseTrain = useCallback(
    (trainId: string) => {
      const world = worldRef.current;
      const target = world.trains.find((t) => t.id === trainId);
      if (!target) return;

      const mainLane = target.direction === 'DOWN' ? 'DOWN_MAIN' : 'UP_MAIN';
      const updatedTrains = world.trains.map((t) =>
        t.id === trainId
          ? {
              ...t,
              lane: mainLane as WorldTrainState['lane'],
              status: 'RUNNING' as const,
              haltRemainingSec: 0,
              overtakenBy: undefined,
            }
          : t
      );

      commitWorld({
        ...world,
        trains: updatedTrains,
        overtakeLog: [
          ...world.overtakeLog.slice(-17),
          `Control released ${target.trainNumber} onto ${mainLane}.`,
        ],
      });
    },
    [commitWorld]
  );

  const handleToggleMaintenanceBlock = useCallback(
    (blockId: string) => {
      const world = worldRef.current;
      const target = world.maintenanceBlocks.find((b) => b.id === blockId);
      if (!target) return;

      const nextActive = !target.active;
      const nextBlocks = world.maintenanceBlocks.map((b) =>
        b.id === blockId ? { ...b, active: nextActive } : b
      );
      const clockStr = formatRailwayClock(world.simClockSeconds);
      const radMsg: RadioMessage = {
        id: `mb-${Date.now()}`,
        timestamp: clockStr,
        channel: 'CH-3 Section Control',
        sender: 'SECTION CONTROL',
        role: 'AI_SYSTEM',
        text: nextActive
          ? `CAUTION ORDER: ${target.reason} active KM ${target.kmStart}–${target.kmEnd} (${target.affectedLane}). Observe ${target.speedLimitKmh} km/h.`
          : `BLOCK CANCELLED: Normal sectional speed restored at KM ${target.kmStart}–${target.kmEnd}.`,
        priority: nextActive ? 'URGENT' : 'NORMAL',
      };

      commitWorld({
        ...world,
        maintenanceBlocks: nextBlocks,
        radioFeed: [...world.radioFeed.slice(-31), radMsg],
      });
    },
    [commitWorld]
  );

  // Switch between the 5 single-player careers mid-session
  const handleSwitchRole = useCallback(
    (nextRole: CareerRole) => {
      railwayAudio.setHorn(false, activeLoco.driveType);
      setActiveSession((prev) => (prev ? { ...prev, role: nextRole } : prev));
      if (nextRole === 'GUARD') {
        setCameraMode('GUARD_VAN');
      } else if (nextRole === 'ASSISTANT_LOCO_PILOT') {
        setCameraMode('ALP_SEAT');
      } else if (nextRole === 'LOCO_PILOT') {
        setCameraMode('CAB');
      }
    },
    [activeLoco.driveType]
  );

  // Context-aware AI Railway Radio
  const handleSendRadio = useCallback(
    (channel: RadioChannel, text: string, priority: 'NORMAL' | 'URGENT' = 'NORMAL') => {
      if (!activeSession) return;
      const clean = text.trim();
      if (!clean) return;

      const world = worldRef.current;
      const msg: RadioMessage = {
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: formatRailwayClock(world.simClockSeconds),
        channel,
        sender: career.callsign,
        role: activeSession.role,
        text: clean,
        priority,
      };
      commitWorld({
        ...world,
        radioFeed: [...world.radioFeed.slice(-31), msg],
      });

      // Context-aware AI staff response
      const lower = clean.toLowerCase();
      window.setTimeout(() => {
        const curWorld = worldRef.current;
        const aspect = physicsRef.current.nextSignalAspect;
        let replySender = `SM ${activeTier.stationCode}`;
        let replyText = `SM ${activeTier.stationCode}: Copy, all clear for normal scheduled run, over.`;

        if (channel === 'CH-1 Cab-Guard' || lower.includes('guard') || lower.includes('pressure')) {
          if (activeSession.role === 'GUARD') {
            replySender = `AI LP (${activeTrain.number})`;
            replyText = `LP ${activeTrain.number}: Copy Guard, brake pipe stabilized at ${physicsRef.current.bpPressure.toFixed(1)} kg/cm². Observing ${aspect} aspect, over.`;
          } else {
            replySender = `AI GUARD (${activeTrain.number})`;
            replyText = `Guard ${activeTrain.number}: Tail lamp LV board intact, rear BP ${physicsRef.current.bpPressure.toFixed(1)} kg/cm². ${
              aspect === 'RED'
                ? 'Holding Red Flag until Starter clears, over.'
                : 'Showing Green All-Right hand signal, depart safely, over.'
            }`;
          }
        } else if (channel === 'CH-3 Section Control' || lower.includes('control') || lower.includes('overtake')) {
          replySender = `${activeRoute.division.split('/')[0].trim()} CONTROL`;
          replyText = `Section Control: Copy ${activeTrain.number}. Priority expresses have clear main line; freight traffic looped as scheduled, out.`;
        } else if (lower.includes('home') || lower.includes('signal') || lower.includes('clear')) {
          replySender = `SM ${activeTier.stationCode}`;
          replyText = `SM ${activeTier.stationCode} to ${activeTrain.number}: Signal aspect currently ${aspect}. Proceed strictly per aspect indication, over.`;
        }

        const aiMsg: RadioMessage = {
          id: `ai-r-${Date.now()}`,
          timestamp: formatRailwayClock(curWorld.simClockSeconds),
          channel,
          sender: replySender,
          role: 'AI_SYSTEM',
          text: replyText,
          priority: 'NORMAL',
        };
        railwayAudio.playRadioSquelch();
        railwayAudio.speakRadio(replyText, false);
        commitWorld({
          ...curWorld,
          radioFeed: [...curWorld.radioFeed.slice(-31), aiMsg],
        });
      }, 900);
    },
    [activeSession, career.callsign, activeTier.stationCode, activeTrain.number, activeRoute.division, commitWorld]
  );

  const handleExitSession = useCallback(() => {
    railwayAudio.setHorn(false, activeLoco.driveType);
    handleSaveWorld();

    if (activeSession?.role === 'LOCO_PILOT' || activeSession?.role === 'ASSISTANT_LOCO_PILOT') {
      const driven = Math.max(0, physicsRef.current.distanceKm - lastKmLoggedRef.current);
      if (driven > 0.05) {
        const gainedXp = Math.round(driven * 15);
        setCareer((prev) => {
          const nextXp = prev.xp + gainedXp;
          return {
            ...prev,
            xp: nextXp,
            rank: getRankForXp(nextXp),
            smRank: getSmRankForXp(nextXp),
            kmDriven: Number((prev.kmDriven + driven).toFixed(2)),
            spadIncidents: prev.spadIncidents + physicsRef.current.spadCount,
          };
        });
      }
    } else if (activeSession?.role === 'STATION_MASTER' || activeSession?.role === 'CONTROL_ROOM') {
      setCareer((prev) => {
        const nextXp = prev.xp + 65;
        return {
          ...prev,
          xp: nextXp,
          rank: getRankForXp(nextXp),
          smRank: getSmRankForXp(nextXp),
          stationsManaged: prev.stationsManaged + 1,
        };
      });
    } else if (activeSession?.role === 'GUARD') {
      setCareer((prev) => {
        const nextXp = prev.xp + 50;
        return {
          ...prev,
          xp: nextXp,
          rank: getRankForXp(nextXp),
          smRank: getSmRankForXp(nextXp),
          perfectStops: prev.perfectStops + 1,
        };
      });
    }
    setActiveSession(null);
  }, [activeLoco.driveType, activeSession?.role, handleSaveWorld]);

  if (!activeSession) {
    return (
      <DispatchHub
        career={career}
        initialConfig={config}
        hasSavedWorld={Boolean(savedSnapshot)}
        onResumeSavedWorld={handleResumeSavedWorld}
        onLaunch={handleLaunch}
        onUpdateCallsign={(callsign) =>
          setCareer((prev) => ({ ...prev, callsign }))
        }
      />
    );
  }

  if (activeSession.role === 'STATION_MASTER') {
    return (
      <StationMasterConsole
        interlocking={worldState.interlocking}
        worldTrains={worldState.trains}
        selectedTier={activeTier}
        careerXp={career.xp}
        simClockSeconds={worldState.simClockSeconds}
        paused={worldState.paused}
        callsign={career.callsign}
        radioMessages={worldState.radioFeed}
        onSelectTier={handleSelectTier}
        onTogglePoint={handleTogglePoint}
        onSetRoute={handleSetRoute}
        onTogglePause={handleTogglePause}
        onSendRadio={handleSendRadio}
        onSwitchRole={handleSwitchRole}
        onExit={handleExitSession}
      />
    );
  }

  if (activeSession.role === 'CONTROL_ROOM') {
    return (
      <ControlRoomConsole
        route={activeRoute}
        world={worldState}
        callsign={career.callsign}
        onTogglePause={handleTogglePause}
        onSetTimeScale={handleSetTimeScale}
        onHoldTrainInLoop={handleHoldTrainInLoop}
        onReleaseTrain={handleReleaseTrain}
        onToggleMaintenanceBlock={handleToggleMaintenanceBlock}
        onSendRadio={handleSendRadio}
        onSwitchRole={handleSwitchRole}
        onSaveWorld={handleSaveWorld}
        onExit={handleExitSession}
      />
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#070B12]">
      <RailwayWorldScene
        loco={activeLoco}
        composition={activeTrain.composition}
        route={activeRoute}
        physicsRef={physicsRef}
        worldTrainsRef={worldTrainsRef}
        playerTrainNumber={activeTrain.number}
        playerTrainName={activeTrain.name}
        cameraMode={cameraMode}
        weather={activeSession.weather}
        timeOfDay={activeSession.timeOfDay}
        graphicsPreset={activeSession.graphicsPreset}
        onStepPhysics={handleStepPhysics}
      />

      {activeSession.role === 'LOCO_PILOT' ? (
        <LocoPilotHUD
          train={activeTrain}
          loco={activeLoco}
          route={activeRoute}
          mode={activeSession.mode}
          physics={hudPhysics}
          simClockSeconds={worldState.simClockSeconds}
          paused={worldState.paused}
          worldTrains={worldState.trains}
          cameraMode={cameraMode}
          weather={activeSession.weather}
          timeOfDay={activeSession.timeOfDay}
          muted={muted}
          radioMessages={worldState.radioFeed}
          callsign={career.callsign}
          onUpdateControls={handleUpdateControls}
          onAckVcd={handleAckVcd}
          onHornChange={handleHornChange}
          onChangeCamera={setCameraMode}
          onChangeWeather={(weather) =>
            setActiveSession((s) => (s ? { ...s, weather } : s))
          }
          onChangeTime={(timeOfDay) =>
            setActiveSession((s) => (s ? { ...s, timeOfDay } : s))
          }
          onToggleMute={() => {
            const next = !muted;
            setMuted(next);
            railwayAudio.setMuted(next);
          }}
          onTogglePause={handleTogglePause}
          onSwitchRole={handleSwitchRole}
          onSendRadio={handleSendRadio}
          onExit={handleExitSession}
        />
      ) : (
        <GuardAndAlpHUD
          role={activeSession.role}
          train={activeTrain}
          loco={activeLoco}
          route={activeRoute}
          physics={hudPhysics}
          simClockSeconds={worldState.simClockSeconds}
          timeOfDay={activeSession.timeOfDay}
          callsign={career.callsign}
          radioMessages={worldState.radioFeed}
          onChangeCamera={setCameraMode}
          onAckVcd={handleAckVcd}
          onUpdateControls={handleUpdateControls}
          onHornChange={handleHornChange}
          onSendRadio={handleSendRadio}
          onSwitchRole={handleSwitchRole}
          onExit={handleExitSession}
        />
      )}
    </div>
  );
}

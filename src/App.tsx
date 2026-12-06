import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, MapPin, PhoneIncoming, PhoneOff, TrainFront, Volume2 } from 'lucide-react';
import { railwayAudio } from './audio/railwayAudio';
import { ControlRoomWorkspace } from './components/ControlRoomWorkspace';
import {
  getRouteById,
  SCENARIOS,
  STATION_TIERS,
} from './data/indianRailwaysData';
import {
  applyCallingOnAuthorization,
  applyCancelRoute,
  applyInterlockingPointToggle,
  applyOneClickSignal,
  applyRouteLockRequest,
  applySignalClearanceRequest,
  applySignalDangerSet,
  createInitialWorldState,
  formatRailwayClock,
  repairPointFault,
  repairSignalFault,
  resolveActiveTrainIdentity,
  stepWorldTraffic,
  toggleCircuitMaintenanceBlock,
  WorldSimulationState,
} from './engine/worldTrafficEngine';
import {
  ActivityLogEntry,
  CareerProfile,
  IncomingRadioCall,
  OperatingMode,
  RadioChannel,
  RadioMessage,
  ScenarioDef,
  SignallingSystemType,
  StaffVoiceRole,
  StationTier,
  TimeOfDay,
  WeatherMode,
} from './types/railway';

const CAREER_STORAGE_KEY = 'ir_railsanchalan_sm_career_v3';
const SAVED_WORLD_STORAGE_KEY = 'ir_railsanchalan_sm_world_v3';

interface SavedShiftSnapshot {
  world: WorldSimulationState;
  platformAllocations: Record<string, string>;
  stationTierId: string;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  operatingMode?: OperatingMode;
  activeScenarioId: string | null;
  savedAtIso: string;
}

function getSmRankForXp(xp: number): string {
  if (xp >= 2000) return 'Chief Station Superintendent';
  if (xp >= 1200) return 'Senior Station Master (Junction)';
  if (xp >= 600) return 'Station Master (Grade I)';
  if (xp >= 250) return 'Station Master (Grade II)';
  return 'Assistant Station Master';
}

function loadCareer(): CareerProfile {
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CareerProfile>;
      const xp = parsed.xp ?? 420;
      return {
        callsign: parsed.callsign || 'SM-KZJ-04',
        smRank: getSmRankForXp(xp),
        xp,
        stationsManaged: parsed.stationsManaged ?? 2,
        trainsHandled: parsed.trainsHandled ?? 6,
        overtakesManaged: parsed.overtakesManaged ?? 1,
        crossingsManaged: parsed.crossingsManaged ?? 2,
        safetyViolations: parsed.safetyViolations ?? 0,
        completedScenarios: parsed.completedScenarios || [],
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    callsign: 'SM-KZJ-04',
    smRank: 'Station Master (Grade II)',
    xp: 420,
    stationsManaged: 2,
    trainsHandled: 6,
    overtakesManaged: 1,
    crossingsManaged: 2,
    safetyViolations: 0,
    completedScenarios: [],
  };
}

function hasUniqueTrainNumbers(world: WorldSimulationState): boolean {
  if (!Array.isArray(world.trains) || world.trains.length === 0) return false;
  const seen = new Set<string>();
  for (const t of world.trains) {
    if (!t.trainNumber || !t.locoPilotName || seen.has(t.trainNumber)) return false;
    seen.add(t.trainNumber);
  }
  return true;
}

function loadSavedShift(): SavedShiftSnapshot | null {
  try {
    const raw = localStorage.getItem(SAVED_WORLD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedShiftSnapshot;
    if (!parsed?.world || !hasUniqueTrainNumbers(parsed.world)) return null;
    return {
      ...parsed,
      world: {
        ...parsed.world,
        activityLog: Array.isArray(parsed.world.activityLog) ? parsed.world.activityLog : [],
        radioFeed: Array.isArray(parsed.world.radioFeed) ? parsed.world.radioFeed : [],
        overtakeLog: Array.isArray(parsed.world.overtakeLog) ? parsed.world.overtakeLog : [],
      },
      platformAllocations: parsed.platformAllocations || {},
    };
  } catch {
    return null;
  }
}

export default function App() {
  const initialSnapshot = useMemo(() => loadSavedShift(), []);

  const [career, setCareer] = useState<CareerProfile>(loadCareer);
  const [stationTierId, setStationTierId] = useState<string>(
    initialSnapshot?.stationTierId || 'tier-4-kzj'
  );
  const [weather, setWeather] = useState<WeatherMode>(initialSnapshot?.weather || 'CLEAR');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(initialSnapshot?.timeOfDay || 'GOLDEN');
  const [operatingMode, setOperatingMode] = useState<OperatingMode>(
    initialSnapshot?.operatingMode || 'BEGINNER'
  );
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(
    initialSnapshot?.activeScenarioId || null
  );
  const [scenarioCompleted, setScenarioCompleted] = useState(false);

  const [muted, setMuted] = useState(false);
  const [incomingCall, setIncomingCall] = useState<IncomingRadioCall | null>(null);
  const [radioSubtitle, setRadioSubtitle] = useState<string | null>(null);
  const [platformAllocations, setPlatformAllocations] = useState<Record<string, string>>(
    initialSnapshot?.platformAllocations || {}
  );

  const activeTier: StationTier = useMemo(
    () => STATION_TIERS.find((t) => t.id === stationTierId) || STATION_TIERS[3],
    [stationTierId]
  );

  const activeScenario: ScenarioDef | null = useMemo(
    () => (activeScenarioId ? SCENARIOS.find((s) => s.id === activeScenarioId) || null : null),
    [activeScenarioId]
  );

  const activeRoute = useMemo(
    () => getRouteById(activeScenario?.routeId || 'SC-BZA'),
    [activeScenario?.routeId]
  );

  const initialWorld = useMemo(
    () =>
      initialSnapshot?.world ||
      createInitialWorldState(
        getRouteById('SC-BZA'),
        '12727',
        STATION_TIERS[3],
        'MACL_4_ASPECT',
        null
      ),
    [initialSnapshot]
  );

  const worldRef = useRef<WorldSimulationState>(initialWorld);
  const [worldState, setWorldState] = useState<WorldSimulationState>(initialWorld);
  const [selectedTrainId, setSelectedTrainId] = useState<string | null>(
    initialWorld.trains[0]?.id || 'ai-boxn-59'
  );

  const allocationsRef = useRef<Record<string, string>>(platformAllocations);
  allocationsRef.current = platformAllocations;
  const calledHomeTrainRef = useRef<Set<string>>(new Set());
  const calledGuardTrainRef = useRef<Set<string>>(new Set());
  const scenarioRewardedRef = useRef(false);

  useEffect(() => {
    railwayAudio.setSubtitleListener(setRadioSubtitle);
    return () => railwayAudio.setSubtitleListener(null);
  }, []);

  // Initialize Web Audio smoothly on first user gesture
  useEffect(() => {
    const unlock = () => {
      railwayAudio.init();
      railwayAudio.updateStationAmbience(weather);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [weather]);

  useEffect(() => {
    railwayAudio.updateStationAmbience(weather);
  }, [weather, muted]);

  useEffect(() => {
    try {
      localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(career));
    } catch {
      // ignore
    }
  }, [career]);

  const commitWorld = useCallback((nextWorld: WorldSimulationState) => {
    worldRef.current = nextWorld;
    setWorldState(nextWorld);
  }, []);

  const appendActivity = useCallback(
    (
      world: WorldSimulationState,
      category: ActivityLogEntry['category'],
      text: string,
      trainNumber?: string
    ): WorldSimulationState => {
      const entry: ActivityLogEntry = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: formatRailwayClock(world.simClockSeconds),
        category,
        text,
        trainNumber,
      };
      return {
        ...world,
        activityLog: [...world.activityLog.slice(-49), entry],
      };
    },
    []
  );

  const handleSaveShift = useCallback(() => {
    const snap: SavedShiftSnapshot = {
      world: worldRef.current,
      platformAllocations: allocationsRef.current,
      stationTierId,
      weather,
      timeOfDay,
      operatingMode,
      activeScenarioId,
      savedAtIso: new Date().toISOString(),
    };
    try {
      localStorage.setItem(SAVED_WORLD_STORAGE_KEY, JSON.stringify(snap));
    } catch {
      // ignore
    }
  }, [stationTierId, weather, timeOfDay, operatingMode, activeScenarioId]);

  // Periodic background auto-save every 20 seconds
  useEffect(() => {
    const id = window.setInterval(() => {
      handleSaveShift();
    }, 20000);
    return () => window.clearInterval(id);
  }, [handleSaveShift]);

  // Live 24h AI Station & Corridor Simulation Tick
  useEffect(() => {
    const timer = window.setInterval(() => {
      const world = worldRef.current;
      if (world.paused) return;

      const nextWorld = stepWorldTraffic(
        world,
        0.25,
        activeRoute,
        activeTier.km,
        allocationsRef.current
      );

      if (nextWorld.recentHornTrigger) {
        railwayAudio.playTrainHornOnce(false, false);
      }

      if (nextWorld.recentAnnouncements.length > 0) {
        const first = nextWorld.recentAnnouncements[0];
        railwayAudio.playStationAnnouncement(
          first.trainNumber,
          first.trainName,
          activeTier.stationName,
          first.platform,
          first.kind
        );
      }

      // Reset call trackers once trains leave the station perimeter
      for (const tr of nextWorld.trains) {
        if (Math.abs(tr.distanceKm - activeTier.km) > 4.5) {
          calledHomeTrainRef.current.delete(tr.id);
          calledGuardTrainRef.current.delete(tr.id);
        }
      }

      // Trigger incoming VHF call from Loco Pilot at Home Signal or Guard ready at Platform
      let nextWithCallLog = nextWorld;
      if (!incomingCall) {
        const waitingHome = nextWorld.trains.find(
          (t) =>
            t.status === 'SIGNAL_WAIT' &&
            Math.abs(t.distanceKm - activeTier.km) > 0.25 &&
            Math.abs(t.distanceKm - activeTier.km) < 2.2 &&
            !calledHomeTrainRef.current.has(t.id)
        );

        if (waitingHome) {
          const identity = resolveActiveTrainIdentity(nextWorld.trains, waitingHome.trainNumber);
          if (identity.valid) {
            calledHomeTrainRef.current.add(waitingHome.id);
            const homeId = waitingHome.direction === 'DOWN' ? 'S-1' : 'S-2';
            const pf = allocationsRef.current[waitingHome.id] || waitingHome.assignedPlatform;
            const dist = Math.abs(waitingHome.distanceKm - activeTier.km).toFixed(1);
            railwayAudio.playRadioSquelch(true);
            setIncomingCall({
              id: `call-home-${waitingHome.id}-${Date.now()}`,
              trainNumber: identity.trainNumber,
              trainName: identity.trainName,
              callerName: waitingHome.locoPilotName,
              callerRole: 'LOCO_PILOT',
              callerRoleLabel: 'Loco Pilot',
              locoPilotIdentity: `${waitingHome.locoPilotName} (${waitingHome.locoPilotShed})`,
              locationLabel: `${homeId} Home Signal (${dist} km)`,
              direction: waitingHome.direction,
              purpose: `Home Signal Entry Request (${pf})`,
              channel: 'CH-2 Loco Pilot VHF',
              previewText: `Halted at ${homeId} Home Signal requesting platform clearance into ${pf}.`,
              fullText: `${waitingHome.locoPilotName}, Loco Pilot of ${identity.trainNumber} ${identity.trainName}, calling SM ${activeTier.stationCode}: Halted at ${homeId} Home Signal. Requesting route and signal clearance into ${pf}, over.`,
              timestamp: formatRailwayClock(nextWorld.simClockSeconds),
              voiceSeed: waitingHome.voiceSeed,
            });
            nextWithCallLog = appendActivity(
              nextWorld,
              'CALL',
              `Incoming call from ${waitingHome.locoPilotName} (${identity.trainNumber}) at ${homeId} requesting ${pf}.`,
              identity.trainNumber
            );
          }
        } else {
          const readyGuard = nextWorld.trains.find(
            (t) =>
              t.guardReadyForDeparture &&
              t.status === 'SIGNAL_WAIT' &&
              Math.abs(t.distanceKm - activeTier.km) <= 0.2 &&
              !calledGuardTrainRef.current.has(t.id)
          );
          if (readyGuard) {
            const identity = resolveActiveTrainIdentity(nextWorld.trains, readyGuard.trainNumber);
            if (identity.valid) {
              calledGuardTrainRef.current.add(readyGuard.id);
              const pf = allocationsRef.current[readyGuard.id] || readyGuard.assignedPlatform;
              const starterId =
                pf === 'PF-1' ? 'S-6' : pf === 'PF-2' ? 'S-5' : pf === 'PF-4' ? 'S-4' : 'S-3';
              railwayAudio.playRadioSquelch(true);
              setIncomingCall({
                id: `call-guard-${readyGuard.id}-${Date.now()}`,
                trainNumber: identity.trainNumber,
                trainName: identity.trainName,
                callerName: readyGuard.guardName,
                callerRole: 'GUARD',
                callerRoleLabel: 'Train Guard',
                locoPilotIdentity: `${readyGuard.locoPilotName} (${readyGuard.locoPilotShed})`,
                locationLabel: `${activeTier.stationName} · ${pf}`,
                direction: readyGuard.direction,
                purpose: `Departure Starter Request (${starterId})`,
                channel: 'CH-1 Platform-Guard',
                previewText: `Boarding complete on ${pf}. Brake continuity verified; requesting Starter ${starterId}.`,
                fullText: `${readyGuard.guardName}, Guard of ${identity.trainNumber} ${identity.trainName}, calling SM ${activeTier.stationCode}: Boarding complete on ${pf} and brake pipe continuity verified. Requesting Departure Starter ${starterId}, over.`,
                timestamp: formatRailwayClock(nextWorld.simClockSeconds),
                voiceSeed: readyGuard.voiceSeed,
              });
              nextWithCallLog = appendActivity(
                nextWorld,
                'CALL',
                `Incoming call from ${readyGuard.guardName} (${identity.trainNumber}) on ${pf} requesting Departure Starter ${starterId}.`,
                identity.trainNumber
              );
            }
          }
        }
      }

      // Check scenario mission completion
      if (
        activeScenario &&
        !scenarioRewardedRef.current &&
        nextWorld.interlocking.trainsHandled >= activeScenario.targetTrainsHandled &&
        nextWorld.interlocking.overtakesCompleted >= activeScenario.targetOvertakes
      ) {
        scenarioRewardedRef.current = true;
        setScenarioCompleted(true);
        setCareer((prev) => {
          const nextXp = prev.xp + 180;
          const completed = prev.completedScenarios.includes(activeScenario.id)
            ? prev.completedScenarios
            : [...prev.completedScenarios, activeScenario.id];
          return {
            ...prev,
            xp: nextXp,
            smRank: getSmRankForXp(nextXp),
            completedScenarios: completed,
          };
        });
        railwayAudio.speakRadio(
          `Section Control to SM ${activeTier.stationCode}: Mission ${activeScenario.title} completed cleanly. Well managed, over.`,
          !muted,
          'CONTROL_ROOM',
          'SECTION CONTROL',
          0
        );
      }

      commitWorld(nextWithCallLog);
    }, 250);

    return () => window.clearInterval(timer);
  }, [
    activeRoute,
    activeTier.km,
    activeTier.stationName,
    activeTier.stationCode,
    activeScenario,
    muted,
    incomingCall,
    commitWorld,
    appendActivity,
  ]);

  const handleSelectTier = useCallback(
    (tier: StationTier) => {
      setStationTierId(tier.id);
      setPlatformAllocations({});
      calledHomeTrainRef.current.clear();
      calledGuardTrainRef.current.clear();
      const updated: WorldSimulationState = {
        ...worldRef.current,
        interlocking: {
          ...worldRef.current.interlocking,
          stationCode: tier.stationCode,
          stationName: tier.stationName,
          tierLevel: tier.tierLevel,
          lastInterlockEvent: `Station posting switched to ${tier.stationName} (${tier.stationCode}).`,
        },
      };
      commitWorld(
        appendActivity(
          updated,
          'TRAIN',
          `Station Control transferred to ${tier.stationName} (${tier.stationCode}).`
        )
      );
      setCareer((prev) => ({ ...prev, stationsManaged: prev.stationsManaged + 1 }));
    },
    [commitWorld, appendActivity]
  );

  const handleStartScenario = useCallback(
    (scn: ScenarioDef) => {
      railwayAudio.init();
      const tier = STATION_TIERS.find((t) => t.id === scn.stationTierId) || STATION_TIERS[3];
      const route = getRouteById(scn.routeId);
      const nextWorld = createInitialWorldState(
        route,
        '12727',
        tier,
        scn.signallingSystem,
        scn
      );
      setStationTierId(tier.id);
      setWeather(scn.weather);
      setTimeOfDay(scn.timeOfDay);
      setActiveScenarioId(scn.id);
      setScenarioCompleted(false);
      scenarioRewardedRef.current = false;
      setPlatformAllocations({});
      calledHomeTrainRef.current.clear();
      calledGuardTrainRef.current.clear();
      setIncomingCall(null);
      commitWorld(nextWorld);
      setSelectedTrainId(nextWorld.trains[0]?.id || null);
    },
    [commitWorld]
  );

  const handleResetShift = useCallback(() => {
    try {
      localStorage.removeItem(SAVED_WORLD_STORAGE_KEY);
    } catch {
      // ignore
    }
    const fresh = createInitialWorldState(
      activeRoute,
      '12727',
      activeTier,
      worldRef.current.interlocking.signallingSystem,
      activeScenario
    );
    setPlatformAllocations({});
    calledHomeTrainRef.current.clear();
    calledGuardTrainRef.current.clear();
    setIncomingCall(null);
    setScenarioCompleted(false);
    scenarioRewardedRef.current = false;
    commitWorld(fresh);
    setSelectedTrainId(fresh.trains[0]?.id || null);
  }, [activeRoute, activeTier, activeScenario, commitWorld]);

  const handleAllocatePlatform = useCallback(
    (trainId: string, platformId: string) => {
      setPlatformAllocations((prev) => ({ ...prev, [trainId]: platformId }));
      const tr = worldRef.current.trains.find((t) => t.id === trainId);
      if (tr) {
        commitWorld(
          appendActivity(
            worldRef.current,
            'PLATFORM',
            `Platform ${platformId} pre-allocated for ${tr.trainNumber} (${tr.name}).`,
            tr.trainNumber
          )
        );
      }
    },
    [commitWorld, appendActivity]
  );

  const handleTogglePoint = useCallback(
    (pointId: string) => {
      const res = applyInterlockingPointToggle(worldRef.current.interlocking, pointId);
      if (!res.error) railwayAudio.playRelayClick();
      const nextWorld = appendActivity(
        { ...worldRef.current, interlocking: res.interlocking },
        res.error ? 'WARNING' : 'SIGNAL',
        res.error || res.interlocking.lastInterlockEvent
      );
      commitWorld(nextWorld);
      return { error: res.error };
    },
    [commitWorld, appendActivity]
  );

  const handleOneClickSignal = useCallback(
    (routeId: string) => {
      const res = applyOneClickSignal(worldRef.current.interlocking, routeId, operatingMode);
      if (!res.error) {
        railwayAudio.playRelayClick();
        if (!res.alreadyCleared) {
          setCareer((prev) => {
            const nextXp = prev.xp + 15;
            return {
              ...prev,
              xp: nextXp,
              smRank: getSmRankForXp(nextXp),
            };
          });
        }
      }
      const nextWorld = appendActivity(
        { ...worldRef.current, interlocking: res.interlocking },
        res.error ? 'WARNING' : 'SIGNAL',
        res.error || res.interlocking.lastInterlockEvent
      );
      commitWorld(nextWorld);
      return {
        error: res.error,
        signalId: res.signalId,
        clearedAspect: res.clearedAspect,
        verificationSteps: res.verificationSteps,
        faultedPointId: res.faultedPointId,
        faultedSignalId: res.faultedSignalId,
      };
    },
    [operatingMode, commitWorld, appendActivity]
  );

  const handleLockRoute = useCallback(
    (routeId: string) => {
      const res = applyRouteLockRequest(worldRef.current.interlocking, routeId);
      if (!res.error) railwayAudio.playRelayClick();
      const nextWorld = appendActivity(
        { ...worldRef.current, interlocking: res.interlocking },
        res.error ? 'WARNING' : 'SIGNAL',
        res.error || res.interlocking.lastInterlockEvent
      );
      commitWorld(nextWorld);
      return {
        error: res.error,
        signalId: res.signalId,
        verificationSteps: res.verificationSteps,
      };
    },
    [commitWorld, appendActivity]
  );

  const handleClearSignal = useCallback(
    (signalId: string) => {
      const res = applySignalClearanceRequest(worldRef.current.interlocking, signalId);
      if (!res.error) {
        railwayAudio.playRelayClick();
        setCareer((prev) => {
          const nextXp = prev.xp + 15;
          return {
            ...prev,
            xp: nextXp,
            smRank: getSmRankForXp(nextXp),
          };
        });
      }
      const nextWorld = appendActivity(
        { ...worldRef.current, interlocking: res.interlocking },
        res.error ? 'WARNING' : 'SIGNAL',
        res.error || res.interlocking.lastInterlockEvent
      );
      commitWorld(nextWorld);
      return {
        error: res.error,
        clearedAspect: res.clearedAspect,
        verificationSteps: res.verificationSteps,
      };
    },
    [commitWorld, appendActivity]
  );

  const handleSetSignalDanger = useCallback(
    (signalId: string) => {
      const res = applySignalDangerSet(worldRef.current.interlocking, signalId);
      if (!res.error) railwayAudio.playRelayClick();
      const nextWorld = appendActivity(
        { ...worldRef.current, interlocking: res.interlocking },
        res.error ? 'WARNING' : 'SIGNAL',
        res.error || res.interlocking.lastInterlockEvent
      );
      commitWorld(nextWorld);
      return { error: res.error };
    },
    [commitWorld, appendActivity]
  );

  const handleCancelRoute = useCallback(
    (routeId: string) => {
      const res = applyCancelRoute(worldRef.current.interlocking, routeId);
      if (!res.error) railwayAudio.playRelayClick();
      const nextWorld = appendActivity(
        { ...worldRef.current, interlocking: res.interlocking },
        res.error ? 'WARNING' : 'SIGNAL',
        res.error || res.interlocking.lastInterlockEvent
      );
      commitWorld(nextWorld);
      return { error: res.error };
    },
    [commitWorld, appendActivity]
  );

  const handleRepairPointFault = useCallback(
    (pointId: string) => {
      railwayAudio.playRelayClick();
      const nextInterlocking = repairPointFault(worldRef.current.interlocking, pointId);
      commitWorld(
        appendActivity(
          { ...worldRef.current, interlocking: nextInterlocking },
          'SIGNAL',
          nextInterlocking.lastInterlockEvent
        )
      );
    },
    [commitWorld, appendActivity]
  );

  const handleAuthorizeCallingOn = useCallback(
    (routeId: string) => {
      const res = applyCallingOnAuthorization(worldRef.current.interlocking, routeId);
      if (!res.error) railwayAudio.playRelayClick();
      const nextWorld = appendActivity(
        { ...worldRef.current, interlocking: res.interlocking },
        res.error ? 'WARNING' : 'SIGNAL',
        res.error || res.interlocking.lastInterlockEvent
      );
      commitWorld(nextWorld);
      return { error: res.error };
    },
    [commitWorld, appendActivity]
  );

  const handleRepairSignalFault = useCallback(
    (signalId: string) => {
      railwayAudio.playRelayClick();
      const nextInterlocking = repairSignalFault(worldRef.current.interlocking, signalId);
      commitWorld(
        appendActivity(
          { ...worldRef.current, interlocking: nextInterlocking },
          'SIGNAL',
          nextInterlocking.lastInterlockEvent
        )
      );
    },
    [commitWorld, appendActivity]
  );

  const handleToggleCircuitBlock = useCallback(
    (circuitId: string) => {
      const res = toggleCircuitMaintenanceBlock(worldRef.current.interlocking, circuitId);
      const nextWorld = appendActivity(
        { ...worldRef.current, interlocking: res.interlocking },
        res.error ? 'WARNING' : 'SIGNAL',
        res.error || res.interlocking.lastInterlockEvent
      );
      commitWorld(nextWorld);
      return { error: res.error };
    },
    [commitWorld, appendActivity]
  );

  const handleSetSignallingSystem = useCallback(
    (sys: SignallingSystemType) => {
      const label = sys === 'ABSOLUTE_BLOCK' ? 'Absolute Block' : '4-Aspect Colour Light';
      commitWorld(
        appendActivity(
          {
            ...worldRef.current,
            interlocking: {
              ...worldRef.current.interlocking,
              signallingSystem: sys,
              lastInterlockEvent: `Signalling mode switched to ${label}.`,
            },
          },
          'SIGNAL',
          `Signalling system changed to ${label}.`
        )
      );
    },
    [commitWorld, appendActivity]
  );

  const handleTogglePause = useCallback(() => {
    commitWorld({ ...worldRef.current, paused: !worldRef.current.paused });
  }, [commitWorld]);

  const handleSetTimeScale = useCallback(
    (scale: 1 | 5 | 20) => {
      commitWorld({ ...worldRef.current, timeScale: scale });
    },
    [commitWorld]
  );

  const handleSendRadio = useCallback(
    (
      channel: RadioChannel,
      text: string,
      priority: 'NORMAL' | 'URGENT' = 'NORMAL',
      targetTrainNumber?: string,
      targetRole?: StaffVoiceRole
    ) => {
      const clean = text.trim();
      if (!clean) return;

      const world = worldRef.current;
      const identity = resolveActiveTrainIdentity(world.trains, targetTrainNumber);
      const targetTrain = identity.valid
        ? world.trains.find((t) => t.trainNumber === identity.trainNumber)
        : undefined;

      const smMsg: RadioMessage = {
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: formatRailwayClock(world.simClockSeconds),
        channel,
        sender: career.callsign,
        role: 'STATION_MASTER',
        text: clean,
        priority,
        trainNumber: targetTrain?.trainNumber,
        trainName: targetTrain?.name,
        callerIdentity: `${career.callsign} (Station Master)`,
        locationLabel: activeTier.stationName,
        directionLabel: targetTrain?.direction,
        purpose: priority === 'URGENT' ? 'Urgent Dispatch Order' : 'Station Master Instruction',
        voiceSeed: targetTrain?.voiceSeed ?? 0,
      };

      const withOutgoing = appendActivity(
        {
          ...world,
          radioFeed: [...world.radioFeed.slice(-79), smMsg],
        },
        'RADIO',
        targetTrain
          ? `SM to ${targetTrain.trainNumber}: ${clean}`
          : `SM (${channel}): ${clean}`,
        targetTrain?.trainNumber
      );
      commitWorld(withOutgoing);

      const lower = clean.toLowerCase();
      window.setTimeout(() => {
        const curWorld = worldRef.current;
        const liveTrain = targetTrain
          ? curWorld.trains.find((t) => t.id === targetTrain.id) || targetTrain
          : undefined;

        let replySender = `${activeRoute.division.split('/')[0].trim()} CONTROL`;
        let replyRole: StaffVoiceRole = 'CONTROL_ROOM';
        let replyVoiceSeed = 0;
        let replyPurpose = 'Control Room Acknowledgement';
        let replyLocation = 'Section Control Desk';
        let replyText = `Section Control to SM ${activeTier.stationCode}: Copy, continue priority regulation as per timetable, over.`;

        if (targetRole === 'MAINTENANCE' || lower.includes('maintenance') || lower.includes('s&t') || lower.includes('fault')) {
          replySender = 'S&T MAINTAINER';
          replyRole = 'MAINTENANCE';
          replyVoiceSeed = 88;
          replyPurpose = 'S&T Relay Maintenance';
          replyLocation = `${activeTier.stationName} Relay Room`;
          replyText = `S&T Maintainer to SM ${activeTier.stationCode}: Copy, checking point motors and signal relay rack now. Will clear fault shortly, over.`;
        } else if (targetRole === 'ADJACENT_SM' || lower.includes('adjacent') || lower.includes('line clear')) {
          replySender = 'ADJACENT SM';
          replyRole = 'ADJACENT_SM';
          replyVoiceSeed = 99;
          replyPurpose = 'Block Section Line Clear';
          replyLocation = 'Adjacent Block Cabin';
          replyText = `Adjacent SM to ${activeTier.stationCode}: Block section is verified clear. Line Clear granted for next movement, over.`;
        } else if (
          liveTrain &&
          (targetRole === 'GUARD' || channel === 'CH-1 Platform-Guard' || lower.includes('guard'))
        ) {
          replySender = `${liveTrain.guardName} (${liveTrain.trainNumber})`;
          replyRole = 'GUARD';
          replyVoiceSeed = liveTrain.voiceSeed;
          replyPurpose = 'Guard Brake & Starter Readiness';
          replyLocation = `${activeTier.stationName} (${allocationsRef.current[liveTrain.id] || liveTrain.assignedPlatform})`;
          replyText = `${liveTrain.guardName}, Guard of ${liveTrain.trainNumber} ${liveTrain.name}: Copy SM ${activeTier.stationCode}, tail lamp intact and brake pipe pressure 5.0 kg/cm². Ready on Starter clearance, over.`;
        } else if (liveTrain && targetRole !== 'CONTROL_ROOM' && channel !== 'CH-3 Section Control') {
          const pf = allocationsRef.current[liveTrain.id] || liveTrain.assignedPlatform;
          replySender = `${liveTrain.locoPilotName} (${liveTrain.trainNumber})`;
          replyRole = 'LOCO_PILOT';
          replyVoiceSeed = liveTrain.voiceSeed;
          replyPurpose = 'Loco Pilot Acknowledgement';
          replyLocation =
            Math.abs(liveTrain.distanceKm - activeTier.km) < 0.25
              ? `${activeTier.stationName} (${pf})`
              : `${Math.abs(liveTrain.distanceKm - activeTier.km).toFixed(1)} km from ${activeTier.stationCode}`;
          if (lower.includes('caution') || lower.includes('15')) {
            replyText = `${liveTrain.locoPilotName} (${liveTrain.trainNumber} ${liveTrain.name}): Copy caution order, restricting speed to 15 km/h over station points, over.`;
          } else if (lower.includes('hold') || lower.includes('loop')) {
            replyText = `${liveTrain.locoPilotName} (${liveTrain.trainNumber} ${liveTrain.name}): Roger SM ${activeTier.stationCode}, holding inside ${pf} Loop for priority overtake, over.`;
          } else {
            replyText = `${liveTrain.locoPilotName} (${liveTrain.trainNumber} ${liveTrain.name}): Copy SM ${activeTier.stationCode}, observing ${pf} signal aspect and turnout speed restriction, over.`;
          }
        } else if (liveTrain && (targetRole === 'CONTROL_ROOM' || channel === 'CH-3 Section Control')) {
          replyText = `Section Control to SM ${activeTier.stationCode}: Approved regarding ${liveTrain.trainNumber} (${liveTrain.name}). Regulate loop/main allocation safely, over.`;
        }

        const aiMsg: RadioMessage = {
          id: `ai-r-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: formatRailwayClock(curWorld.simClockSeconds),
          channel,
          sender: replySender,
          role: replyRole,
          text: replyText,
          priority: 'NORMAL',
          trainNumber: liveTrain?.trainNumber,
          trainName: liveTrain?.name,
          callerIdentity: replySender,
          locationLabel: replyLocation,
          directionLabel: liveTrain?.direction,
          purpose: replyPurpose,
          voiceSeed: replyVoiceSeed,
        };

        railwayAudio.playRadioSquelch(true);
        railwayAudio.speakRadio(replyText, !muted, replyRole, replySender, replyVoiceSeed);

        const nextWithReply = appendActivity(
          {
            ...curWorld,
            radioFeed: [...curWorld.radioFeed.slice(-79), aiMsg],
          },
          'RADIO',
          `${replySender}: ${replyText}`,
          liveTrain?.trainNumber
        );
        commitWorld(nextWithReply);
      }, 900);
    },
    [career.callsign, activeTier.stationName, activeTier.stationCode, activeTier.km, activeRoute.division, commitWorld, appendActivity, muted]
  );

  const handleAcceptIncomingCall = useCallback(() => {
    if (!incomingCall) return;
    railwayAudio.init();
    railwayAudio.playRadioSquelch(true);
    railwayAudio.speakRadio(
      incomingCall.fullText,
      !muted,
      incomingCall.callerRole,
      `${incomingCall.trainNumber} · ${incomingCall.callerName}`,
      incomingCall.voiceSeed
    );

    const matchedTrain = worldRef.current.trains.find(
      (t) => t.trainNumber === incomingCall.trainNumber
    );
    if (matchedTrain) {
      setSelectedTrainId(matchedTrain.id);
    }

    const msg: RadioMessage = {
      id: incomingCall.id,
      timestamp: incomingCall.timestamp,
      channel: incomingCall.channel,
      sender: `${incomingCall.callerName} (${incomingCall.trainNumber})`,
      role: incomingCall.callerRole,
      text: incomingCall.fullText,
      priority: 'NORMAL',
      trainNumber: incomingCall.trainNumber,
      trainName: incomingCall.trainName,
      callerIdentity: incomingCall.locoPilotIdentity,
      locationLabel: incomingCall.locationLabel,
      directionLabel: incomingCall.direction,
      purpose: incomingCall.purpose,
      voiceSeed: incomingCall.voiceSeed,
    };

    commitWorld(
      appendActivity(
        {
          ...worldRef.current,
          radioFeed: [...worldRef.current.radioFeed.slice(-79), msg],
        },
        'CALL',
        `Incoming call accepted: ${incomingCall.trainNumber} (${incomingCall.callerRoleLabel}) — ${incomingCall.purpose}`,
        incomingCall.trainNumber
      )
    );
    setIncomingCall(null);
  }, [incomingCall, muted, commitWorld, appendActivity]);

  const handleRejectIncomingCall = useCallback(() => {
    railwayAudio.playRadioSquelch(false);
    setIncomingCall(null);
  }, []);

  return (
    <>
      <ControlRoomWorkspace
        interlocking={worldState.interlocking}
        trains={worldState.trains}
        selectedTier={activeTier}
        career={career}
        simClockSeconds={worldState.simClockSeconds}
        timeScale={worldState.timeScale}
        paused={worldState.paused}
        muted={muted}
        weather={weather}
        timeOfDay={timeOfDay}
        operatingMode={operatingMode}
        radioMessages={worldState.radioFeed}
        overtakeLog={worldState.overtakeLog}
        activityLog={worldState.activityLog}
        platformAllocations={platformAllocations}
        activeScenario={activeScenario}
        scenarioCompleted={scenarioCompleted}
        selectedTrainId={selectedTrainId}
        onChangeOperatingMode={setOperatingMode}
        onSelectTrain={setSelectedTrainId}
        onAllocatePlatform={handleAllocatePlatform}
        onSelectTier={handleSelectTier}
        onStartScenario={handleStartScenario}
        onOneClickSignal={handleOneClickSignal}
        onLockRoute={handleLockRoute}
        onClearSignal={handleClearSignal}
        onSetSignalDanger={handleSetSignalDanger}
        onCancelRoute={handleCancelRoute}
        onTogglePoint={handleTogglePoint}
        onRepairPointFault={handleRepairPointFault}
        onAuthorizeCallingOn={handleAuthorizeCallingOn}
        onRepairSignalFault={handleRepairSignalFault}
        onToggleCircuitBlock={handleToggleCircuitBlock}
        onSetSignallingSystem={handleSetSignallingSystem}
        onChangeWeather={setWeather}
        onChangeTime={setTimeOfDay}
        onSetTimeScale={handleSetTimeScale}
        onToggleMute={() => {
          const next = !muted;
          setMuted(next);
          railwayAudio.setMuted(next);
        }}
        onTogglePause={handleTogglePause}
        onSaveShift={handleSaveShift}
        onResetShift={handleResetShift}
        onSendRadio={handleSendRadio}
        onPlayAnnouncement={(num, name, pf) => {
          railwayAudio.init();
          railwayAudio.playStationAnnouncement(num, name, activeTier.stationName, pf, 'ARRIVAL');
        }}
      />

      {/* INCOMING WALKIE-TALKIE CALL CARD WITH FULL TRAIN & CREW IDENTITY */}
      {incomingCall && (
        <div className="pointer-events-auto fixed top-16 right-4 z-50 w-[350px] bg-[#0D1624]/95 backdrop-blur-md border border-amber-500/80 rounded-xl p-3.5 shadow-2xl space-y-2.5">
          <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2">
            <span className="font-mono font-bold text-amber-400 flex items-center gap-1.5">
              <PhoneIncoming className="w-3.5 h-3.5" />
              <span>INCOMING VHF CALL</span>
            </span>
            <span className="font-mono text-[11px] text-slate-400">{incomingCall.channel}</span>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 font-display text-base font-bold text-slate-50">
              <TrainFront className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">
                {incomingCall.trainNumber} – {incomingCall.trainName}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] bg-[#090E18] border border-slate-800 rounded-lg p-2">
              <div>
                <span className="text-slate-400">Caller:</span>{' '}
                <span className="text-slate-100 font-semibold">
                  {incomingCall.callerRoleLabel}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Compass className="w-3 h-3 text-sky-400 shrink-0" />
                <span className="text-sky-300 font-mono font-semibold">{incomingCall.direction}</span>
              </div>
              <div className="col-span-2 text-slate-200 truncate">
                <span className="text-slate-400">Crew:</span> {incomingCall.callerName}
              </div>
              <div className="col-span-2 flex items-center gap-1 text-slate-300 truncate">
                <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                <span>{incomingCall.locationLabel}</span>
              </div>
              <div className="col-span-2 text-amber-300 font-medium truncate">
                Purpose: {incomingCall.purpose}
              </div>
            </div>

            <p className="text-[11px] text-slate-300 leading-snug">{incomingCall.previewText}</p>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleAcceptIncomingCall}
              className="py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <PhoneIncoming className="w-3.5 h-3.5" />
              <span>Accept Call</span>
            </button>
            <button
              type="button"
              onClick={handleRejectIncomingCall}
              className="py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-red-900/70 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span>Reject</span>
            </button>
          </div>
        </div>
      )}

      {/* LIVE RADIO VOICE SUBTITLE BAR */}
      {radioSubtitle && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-40 max-w-xl w-[90%] bg-[#090D14]/92 border border-slate-700/90 rounded-lg px-4 py-2 shadow-xl flex items-center gap-2.5">
          <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
          <p className="text-xs text-slate-100 leading-snug">{radioSubtitle}</p>
        </div>
      )}
    </>
  );
}

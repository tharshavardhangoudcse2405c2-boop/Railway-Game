import {
  INITIAL_KZJ_CIRCUITS,
  INITIAL_KZJ_POINTS,
  INITIAL_KZJ_SIGNALS,
  INITIAL_MAINTENANCE_BLOCKS,
  KZJ_ROUTES,
} from '../data/indianRailwaysData';
import {
  InterlockingRoomState,
  MaintenanceBlock,
  RadioMessage,
  RouteData,
  SignalAspect,
  StationTier,
  StationTrafficTrain,
  WorldTrainState,
} from '../types/railway';

export interface WorldSimulationState {
  simClockSeconds: number; // 0 to 86400 (24h railway clock)
  timeScale: 1 | 5 | 20;
  paused: boolean;
  trains: WorldTrainState[];
  maintenanceBlocks: MaintenanceBlock[];
  interlocking: InterlockingRoomState;
  radioFeed: RadioMessage[];
  overtakeLog: string[];
}

export function formatRailwayClock(totalSec: number): string {
  const s = Math.floor(totalSec) % 86400;
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function createInitialWorldState(
  route: RouteData,
  playerTrainNumber: string,
  playerLocoId: string,
  playerStartKm: number,
  stationTier: StationTier,
  playerIsDriver: boolean
): WorldSimulationState {
  const total = route.totalKm;
  const seedTrains: WorldTrainState[] = [
    {
      id: 'player-train',
      trainNumber: playerTrainNumber,
      name: playerTrainNumber === '20833' ? 'Vande Bharat Express' : 'Assigned Service',
      category: playerTrainNumber === '20833' ? 'Vande Bharat' : playerTrainNumber === 'BOXN-59' ? 'Freight' : 'Superfast',
      priority: playerTrainNumber === '20833' || playerTrainNumber === '12951' || playerTrainNumber === '12301' ? 1 : playerTrainNumber === 'BOXN-59' ? 5 : 2,
      locoId: playerLocoId,
      routeId: route.id,
      direction: 'DOWN',
      distanceKm: playerStartKm,
      speedKmh: 0,
      targetSpeedKmh: 110,
      maxSpeedKmh: playerTrainNumber === 'BOXN-59' ? 75 : 130,
      lane: 'DOWN_MAIN',
      lengthMeters: 260,
      status: 'RUNNING',
      delayMin: 0,
      nextStationCode: route.stations[1]?.code || 'KZJ',
      assignedPlatform: 'PF-3',
      currentAspect: 'GREEN',
      haltRemainingSec: 0,
      isPlayerTrain: playerIsDriver,
    },
    // Slow Freight train just ahead of Kazipet so overtaking happens naturally!
    {
      id: 'ai-boxn-59',
      trainNumber: 'BOXN-59',
      name: 'Kazipet Thermal Coal Freight',
      category: 'Freight',
      priority: 5,
      locoId: 'WAG-12B',
      routeId: route.id,
      direction: 'DOWN',
      distanceKm: Math.min(total - 10, playerStartKm + 2.4),
      speedKmh: 48,
      targetSpeedKmh: 58,
      maxSpeedKmh: 75,
      lane: 'DOWN_MAIN',
      lengthMeters: 480,
      status: 'RUNNING',
      delayMin: 6,
      nextStationCode: 'KZJ',
      assignedPlatform: 'PF-4',
      currentAspect: 'YELLOW',
      haltRemainingSec: 0,
    },
    // Parallel / opposing AI trains along the corridor
    {
      id: 'ai-12704',
      trainNumber: '12704',
      name: 'Falaknuma Express (UP)',
      category: 'Superfast',
      priority: 2,
      locoId: 'WAP-7',
      routeId: route.id,
      direction: 'UP',
      distanceKm: Math.min(total - 5, playerStartKm + 14),
      speedKmh: 112,
      targetSpeedKmh: 118,
      maxSpeedKmh: 130,
      lane: 'UP_MAIN',
      lengthMeters: 310,
      status: 'RUNNING',
      delayMin: 0,
      nextStationCode: 'SC',
      assignedPlatform: 'PF-2',
      currentAspect: 'GREEN',
      haltRemainingSec: 0,
    },
    {
      id: 'ai-67262',
      trainNumber: '67262',
      name: 'Secunderabad–Kazipet MEMU',
      category: 'MEMU',
      priority: 4,
      locoId: 'MEMU-3P',
      routeId: route.id,
      direction: 'DOWN',
      distanceKm: Math.max(2, playerStartKm - 5.5),
      speedKmh: 78,
      targetSpeedKmh: 90,
      maxSpeedKmh: 100,
      lane: 'DOWN_MAIN',
      lengthMeters: 170,
      status: 'RUNNING',
      delayMin: 2,
      nextStationCode: 'KZJ',
      assignedPlatform: 'PF-4',
      currentAspect: 'DOUBLE_YELLOW',
      haltRemainingSec: 0,
    },
    {
      id: 'ai-20834',
      trainNumber: '20834',
      name: 'VSKP–SC Vande Bharat (UP)',
      category: 'Vande Bharat',
      priority: 1,
      locoId: 'VB-TRAIN18',
      routeId: route.id,
      direction: 'UP',
      distanceKm: Math.min(total - 8, playerStartKm + 4.8),
      speedKmh: 124,
      targetSpeedKmh: 130,
      maxSpeedKmh: 130,
      lane: 'UP_MAIN',
      lengthMeters: 240,
      status: 'RUNNING',
      delayMin: 0,
      nextStationCode: 'KZJ',
      assignedPlatform: 'PF-2',
      currentAspect: 'GREEN',
      haltRemainingSec: 0,
    },
  ];

  // Populate additional background traffic across the full corridor (20+ simultaneous trains)
  const bgTemplates: Array<{
    num: string;
    name: string;
    cat: WorldTrainState['category'];
    prio: 1 | 2 | 3 | 4 | 5;
    loco: string;
    dir: 'DOWN' | 'UP';
    frac: number;
    spd: number;
  }> = [
    { num: '12760', name: 'Charminar Express', cat: 'Superfast', prio: 2, loco: 'WAP-4', dir: 'DOWN', frac: 0.12, spd: 108 },
    { num: '12759', name: 'Charminar Express (UP)', cat: 'Superfast', prio: 2, loco: 'WAP-4', dir: 'UP', frac: 0.24, spd: 112 },
    { num: '57130', name: 'Hyderabad–Vijayawada Passenger', cat: 'Passenger', prio: 4, loco: 'WDM-3A', dir: 'DOWN', frac: 0.31, spd: 68 },
    { num: '12806', name: 'Janmabhoomi Express', cat: 'Superfast', prio: 2, loco: 'WAP-7', dir: 'DOWN', frac: 0.44, spd: 116 },
    { num: '12805', name: 'Janmabhoomi Express (UP)', cat: 'Superfast', prio: 2, loco: 'WAP-7', dir: 'UP', frac: 0.51, spd: 114 },
    { num: 'BOXN-72', name: 'Ramagundam Iron Ore Freight', cat: 'Freight', prio: 5, loco: 'WAG-9', dir: 'DOWN', frac: 0.58, spd: 55 },
    { num: '17201', name: 'Golconda Express', cat: 'Mail/Express', prio: 3, loco: 'WDP-4D', dir: 'DOWN', frac: 0.65, spd: 96 },
    { num: '17202', name: 'Golconda Express (UP)', cat: 'Mail/Express', prio: 3, loco: 'WDP-4D', dir: 'UP', frac: 0.72, spd: 98 },
    { num: 'BCNA-18', name: 'Nalgonda Cement Freight', cat: 'Freight', prio: 5, loco: 'WDG-4G', dir: 'UP', frac: 0.79, spd: 52 },
    { num: '12714', name: 'Satavahana Express', cat: 'Superfast', prio: 2, loco: 'WAP-7', dir: 'DOWN', frac: 0.86, spd: 118 },
    { num: '12713', name: 'Satavahana Express (UP)', cat: 'Superfast', prio: 2, loco: 'WAP-7', dir: 'UP', frac: 0.91, spd: 115 },
    { num: 'MEMU-41', name: 'Vijayawada–Khammam MEMU', cat: 'MEMU', prio: 4, loco: 'MEMU-3P', dir: 'UP', frac: 0.47, spd: 82 },
    { num: '12748', name: 'Palnad Express', cat: 'Mail/Express', prio: 3, loco: 'WAP-4', dir: 'DOWN', frac: 0.19, spd: 95 },
    { num: 'BOXN-91', name: 'Singareni Coal Rake', cat: 'Freight', prio: 5, loco: 'WAG-12B', dir: 'UP', frac: 0.61, spd: 60 },
    { num: '12738', name: 'Goutami Superfast', cat: 'Superfast', prio: 2, loco: 'WAP-7', dir: 'DOWN', frac: 0.75, spd: 118 },
    { num: '12737', name: 'Goutami Superfast (UP)', cat: 'Superfast', prio: 2, loco: 'WAP-7', dir: 'UP', frac: 0.37, spd: 115 },
    { num: '07405', name: 'Parcel Express Special', cat: 'Mail/Express', prio: 3, loco: 'WAP-4', dir: 'DOWN', frac: 0.95, spd: 92 },
  ];

  for (const bg of bgTemplates) {
    if (bg.num === playerTrainNumber) continue;
    const km = Number((total * bg.frac).toFixed(1));
    const st = route.stations.find((s) => (bg.dir === 'DOWN' ? s.km > km : s.km < km)) || route.stations[0];
    seedTrains.push({
      id: `ai-${bg.num}`,
      trainNumber: bg.num,
      name: bg.name,
      category: bg.cat,
      priority: bg.prio,
      locoId: bg.loco,
      routeId: route.id,
      direction: bg.dir,
      distanceKm: km,
      speedKmh: bg.spd,
      targetSpeedKmh: bg.spd,
      maxSpeedKmh: bg.cat === 'Freight' ? 75 : 130,
      lane: bg.dir === 'DOWN' ? 'DOWN_MAIN' : 'UP_MAIN',
      lengthMeters: bg.cat === 'Freight' ? 460 : 280,
      status: 'RUNNING',
      delayMin: bg.prio >= 4 ? 3 : 0,
      nextStationCode: st.code,
      assignedPlatform: bg.dir === 'DOWN' ? 'PF-3' : 'PF-2',
      currentAspect: 'GREEN',
      haltRemainingSec: 0,
    });
  }

  const circuits = INITIAL_KZJ_CIRCUITS.map((c) => ({ ...c }));
  const interlocking: InterlockingRoomState = {
    stationCode: stationTier.stationCode,
    stationName: stationTier.stationName,
    divisionCode: route.id,
    tierLevel: stationTier.tierLevel,
    circuits,
    points: INITIAL_KZJ_POINTS.map((p) => ({ ...p })),
    signals: INITIAL_KZJ_SIGNALS.map((s) => ({ ...s })),
    trains: [],
    lastInterlockEvent: `${stationTier.stationName} (${stationTier.stationCode}) EI Console ready. Fail-safe route locking active.`,
  };

  return {
    simClockSeconds: 17 * 3600 + 20 * 60, // 17:20 IST
    timeScale: 1,
    paused: false,
    trains: seedTrains,
    maintenanceBlocks: INITIAL_MAINTENANCE_BLOCKS.map((b) => ({ ...b })),
    interlocking,
    radioFeed: [
      {
        id: 'init-ctrl',
        timestamp: '17:20:00',
        channel: 'CH-3 Section Control',
        sender: 'SC SECTION CONTROL',
        role: 'AI_SYSTEM',
        text: `All stations on ${route.name}: 24h live schedule running. Give priority to Rajdhani & Vande Bharat over freight rakes.`,
        priority: 'NORMAL',
      },
    ],
    overtakeLog: ['World traffic engine active with 22 simultaneous scheduled services.'],
  };
}

export function stepWorldTraffic(
  world: WorldSimulationState,
  dt: number,
  route: RouteData,
  playerKm: number,
  playerSpeedKmh: number,
  playerTrainNumber: string,
  playerIsStationMaster: boolean,
  stationKm: number
): WorldSimulationState {
  if (world.paused) return world;

  const simDt = dt * world.timeScale;
  const nextClock = (world.simClockSeconds + simDt) % 86400;
  const clockStr = formatRailwayClock(nextClock);
  const newOvertakeLog = [...world.overtakeLog];
  const newRadio = [...world.radioFeed];

  const pushEvent = (msg: string, radioSender?: string, radioText?: string) => {
    if (newOvertakeLog[newOvertakeLog.length - 1] !== msg) {
      newOvertakeLog.push(msg);
      if (newOvertakeLog.length > 18) newOvertakeLog.shift();
    }
    if (radioSender && radioText) {
      newRadio.push({
        id: `ai-rad-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: clockStr,
        channel: 'CH-2 Station Master',
        sender: radioSender,
        role: 'AI_SYSTEM',
        text: radioText,
        priority: 'NORMAL',
      });
      if (newRadio.length > 32) newRadio.shift();
    }
  };

  // Update each train physically along the shared corridor
  const updatedTrains = world.trains.map((t) => ({ ...t }));

  for (const train of updatedTrains) {
    if (train.isPlayerTrain && train.trainNumber === playerTrainNumber) {
      train.distanceKm = playerKm;
      train.speedKmh = Math.round(playerSpeedKmh);
      train.status = playerSpeedKmh < 2 ? 'STATION_HALT' : 'RUNNING';
      continue;
    }

    // Check Station Halt countdown
    if (train.haltRemainingSec > 0) {
      train.haltRemainingSec = Math.max(0, train.haltRemainingSec - simDt);
      train.speedKmh = 0;
      if (train.haltRemainingSec === 0) {
        train.status = 'RUNNING';
        train.lane = train.direction === 'DOWN' ? 'DOWN_MAIN' : 'UP_MAIN';
      }
      continue;
    }

    // Check if there is a higher-priority train close behind on the SAME line -> enter loop line at next station!
    const fastBehind = updatedTrains.find(
      (other) =>
        other.id !== train.id &&
        other.direction === train.direction &&
        other.lane === train.lane &&
        other.priority < train.priority &&
        (train.direction === 'DOWN'
          ? train.distanceKm - other.distanceKm > 0.2 && train.distanceKm - other.distanceKm < 4.5
          : other.distanceKm - train.distanceKm > 0.2 && other.distanceKm - train.distanceKm < 4.5)
    );

    const nearLoopStation = route.stations.find(
      (s) => s.hasLoopLine && Math.abs(s.km - train.distanceKm) < 0.45
    );

    if (fastBehind && nearLoopStation) {
      const targetLoop = train.direction === 'DOWN' ? 'DOWN_LOOP' : 'UP_LOOP';
      if (train.lane !== targetLoop) {
        train.lane = targetLoop;
        train.status = 'LOOP_HOLD_OVERTAKE';
        train.speedKmh = 0;
        train.haltRemainingSec = 22;
        train.overtakenBy = fastBehind.trainNumber;
        pushEvent(
          `${nearLoopStation.code}: ${train.trainNumber} looped into ${targetLoop} for ${fastBehind.trainNumber} overtake`,
          `SM ${nearLoopStation.code}`,
          `${train.trainNumber} held on ${targetLoop} at ${nearLoopStation.name}. Clearing Main Line for ${fastBehind.trainNumber}, over.`
        );
        continue;
      }
    }

    // If player is Station Master and train is entering the active station zone, obey EI signals!
    if (playerIsStationMaster && Math.abs(train.distanceKm - stationKm) < 2.0) {
      const homeSigId = train.direction === 'DOWN' ? 'S1' : 'S2';
      const homeSig = world.interlocking.signals.find((s) => s.id === homeSigId);
      if (
        homeSig &&
        homeSig.aspect === 'RED' &&
        ((train.direction === 'DOWN' && train.distanceKm < stationKm - 0.35) ||
          (train.direction === 'UP' && train.distanceKm > stationKm + 0.35))
      ) {
        train.speedKmh = Math.max(0, train.speedKmh - 25 * simDt);
        train.status = 'SIGNAL_WAIT';
        train.currentAspect = 'RED';
        continue;
      }
    }

    // Check train directly ahead on SAME lane & direction (Never allow passing through!)
    const trainAhead = updatedTrains
      .filter(
        (other) =>
          other.id !== train.id &&
          other.direction === train.direction &&
          other.lane === train.lane &&
          (train.direction === 'DOWN'
            ? other.distanceKm > train.distanceKm
            : other.distanceKm < train.distanceKm)
      )
      .sort((a, b) =>
        Math.abs(a.distanceKm - train.distanceKm) - Math.abs(b.distanceKm - train.distanceKm)
      )[0];

    let maxAllowed = train.maxSpeedKmh;
    let aspect: SignalAspect = 'GREEN';

    if (trainAhead) {
      const gapKm = Math.abs(trainAhead.distanceKm - train.distanceKm);
      if (gapKm < 0.85) {
        maxAllowed = 0;
        aspect = 'RED';
        train.status = 'SIGNAL_WAIT';
      } else if (gapKm < 2.0) {
        maxAllowed = Math.min(maxAllowed, 45);
        aspect = 'YELLOW';
      } else if (gapKm < 3.4) {
        maxAllowed = Math.min(maxAllowed, 75);
        aspect = 'DOUBLE_YELLOW';
      }
    }

    // Single-line crossing block check
    const inSingleLine = route.features.find(
      (f) => f.type === 'SINGLE_LINE' && train.distanceKm >= f.kmStart && train.distanceKm <= f.kmEnd
    );
    if (inSingleLine) {
      const opposingInSingle = updatedTrains.find(
        (other) =>
          other.direction !== train.direction &&
          other.distanceKm >= inSingleLine.kmStart &&
          other.distanceKm <= inSingleLine.kmEnd &&
          other.priority <= train.priority
      );
      if (opposingInSingle) {
        maxAllowed = 0;
        aspect = 'RED';
        train.status = 'CROSSING_HOLD';
      }
    }

    // Maintenance Block speed caution
    const block = world.maintenanceBlocks.find(
      (b) =>
        b.active &&
        b.routeId === route.id &&
        b.affectedLane === train.lane &&
        train.distanceKm >= b.kmStart &&
        train.distanceKm <= b.kmEnd
    );
    if (block) {
      maxAllowed = Math.min(maxAllowed, block.speedLimitKmh);
      train.status = 'DIVERTED';
    }

    // Smooth AI acceleration / braking
    const desired = Math.min(train.targetSpeedKmh, maxAllowed);
    if (train.speedKmh < desired) {
      train.speedKmh = Math.min(desired, train.speedKmh + 8 * simDt);
    } else if (train.speedKmh > desired) {
      train.speedKmh = Math.max(desired, train.speedKmh - 14 * simDt);
    }
    train.currentAspect = aspect;
    if (maxAllowed > 0 && train.status === 'SIGNAL_WAIT') {
      train.status = 'RUNNING';
    }

    const deltaKm = ((train.speedKmh / 3.6) * simDt) / 1000;
    train.distanceKm += train.direction === 'DOWN' ? deltaKm : -deltaKm;

    // Loop around corridor endpoints smoothly for continuous 24h operation
    if (train.distanceKm > route.totalKm) train.distanceKm = 0.5;
    if (train.distanceKm < 0) train.distanceKm = route.totalKm - 0.5;

    // Update next station label
    const nextSt =
      train.direction === 'DOWN'
        ? route.stations.find((s) => s.km > train.distanceKm) || route.stations[route.stations.length - 1]
        : [...route.stations].reverse().find((s) => s.km < train.distanceKm) || route.stations[0];
    train.nextStationCode = nextSt.code;
  }

  // Sync nearby trains onto Station Master Interlocking Track Circuits
  const stationTrains: StationTrafficTrain[] = [];
  const nextCircuits = world.interlocking.circuits.map((c) => ({ ...c, occupiedBy: null as string | null }));

  for (const tr of updatedTrains) {
    const relKm = tr.distanceKm - stationKm;
    if (Math.abs(relKm) <= 3.5) {
      let tcId = tr.direction === 'DOWN' ? 'T_DN_APP' : 'T_UP_DEP';
      let stStatus: StationTrafficTrain['status'] = 'APPROACHING';

      if (tr.lane === 'DOWN_LOOP') {
        tcId = 'T_PF4';
        stStatus = 'LOOP_OVERTAKE';
      } else if (tr.lane === 'UP_LOOP') {
        tcId = 'T_PF1';
        stStatus = 'LOOP_OVERTAKE';
      } else if (Math.abs(relKm) < 0.35) {
        tcId = tr.direction === 'DOWN' ? 'T_PF3' : 'T_PF2';
        stStatus = tr.speedKmh < 3 ? 'HALTED' : 'CLEARED';
      } else if (tr.direction === 'DOWN' && relKm > 0.35) {
        tcId = relKm < 1.0 ? 'T_THROAT_E' : 'T_DN_DEP';
        stStatus = 'DEPARTING';
      } else if (tr.direction === 'UP' && relKm < -0.35) {
        tcId = relKm > -1.0 ? 'T_THROAT_NW' : 'T_UP_APP';
        stStatus = 'DEPARTING';
      } else if (Math.abs(relKm) < 0.9) {
        tcId = tr.direction === 'DOWN' ? 'T_THROAT_W' : 'T_THROAT_NE';
      }

      const circuit = nextCircuits.find((c) => c.id === tcId);
      if (circuit && !circuit.occupiedBy) {
        circuit.occupiedBy = tr.trainNumber;
      }

      stationTrains.push({
        id: tr.id,
        trainNumber: tr.trainNumber,
        name: tr.name,
        category: tr.category,
        trackCircuitId: tcId,
        direction: tr.direction,
        speedKmh: Math.round(tr.speedKmh),
        status: stStatus,
        assignedPlatform: tcId === 'T_PF4' ? 'PF-4' : tcId === 'T_PF1' ? 'PF-1' : tr.direction === 'DOWN' ? 'PF-3' : 'PF-2',
        delayMin: tr.delayMin,
        distanceKm: Number(tr.distanceKm.toFixed(2)),
        priority: tr.priority,
        isPlayerTrain: tr.isPlayerTrain,
      });
    }
  }

  return {
    ...world,
    simClockSeconds: nextClock,
    trains: updatedTrains,
    interlocking: {
      ...world.interlocking,
      circuits: nextCircuits,
      trains: stationTrains,
    },
    radioFeed: newRadio,
    overtakeLog: newOvertakeLog,
  };
}

export function applyInterlockingPointToggle(
  interlocking: InterlockingRoomState,
  pointId: string
): InterlockingRoomState {
  const pt = interlocking.points.find((p) => p.id === pointId);
  if (!pt) return interlocking;
  const dep = interlocking.circuits.find((c) => c.id === pt.dependentTrackId);
  if (pt.lockedByRouteId) {
    return {
      ...interlocking,
      lastInterlockEvent: `BLOCKED: ${pt.id} is route-locked. Cancel signal first.`,
    };
  }
  if (dep?.occupiedBy) {
    return {
      ...interlocking,
      lastInterlockEvent: `BLOCKED: ${pt.id} cannot throw while ${dep.label} occupied by ${dep.occupiedBy}.`,
    };
  }
  return {
    ...interlocking,
    points: interlocking.points.map((p) =>
      p.id === pointId ? { ...p, position: p.position === 'NORMAL' ? 'REVERSE' : 'NORMAL' } : p
    ),
    lastInterlockEvent: `Point ${pointId} switched to ${pt.position === 'NORMAL' ? 'REVERSE' : 'NORMAL'}.`,
  };
}

export function applyInterlockingRouteSet(
  interlocking: InterlockingRoomState,
  routeId: string
): InterlockingRoomState {
  const route = KZJ_ROUTES.find((r) => r.id === routeId);
  if (!route) return interlocking;
  const sig = interlocking.signals.find((s) => s.id === route.signalId);
  if (!sig) return interlocking;

  if (sig.activeRouteId === route.id) {
    return {
      ...interlocking,
      signals: interlocking.signals.map((s) =>
        s.id === sig.id ? { ...s, aspect: 'RED', activeRouteId: null } : s
      ),
      circuits: interlocking.circuits.map((c) =>
        c.lockedRouteId === route.id ? { ...c, lockedRouteId: null } : c
      ),
      points: interlocking.points.map((p) =>
        p.lockedByRouteId === route.id ? { ...p, lockedByRouteId: null } : p
      ),
      lastInterlockEvent: `Route ${route.label} cancelled. ${sig.name} at RED.`,
    };
  }

  for (const cid of route.trackCircuits) {
    const c = interlocking.circuits.find((x) => x.id === cid);
    if (c?.occupiedBy) {
      return {
        ...interlocking,
        lastInterlockEvent: `INTERLOCK REJECTED: ${c.label} occupied by ${c.occupiedBy}.`,
      };
    }
    if (c?.lockedRouteId) {
      return {
        ...interlocking,
        lastInterlockEvent: `INTERLOCK REJECTED: Conflicting route locked over ${c.label}.`,
      };
    }
  }

  for (const [ptId] of Object.entries(route.requiredPoints)) {
    const pt = interlocking.points.find((p) => p.id === ptId);
    if (pt?.lockedByRouteId && pt.lockedByRouteId !== route.id) {
      return {
        ...interlocking,
        lastInterlockEvent: `INTERLOCK REJECTED: Point ${pt.id} locked by another route.`,
      };
    }
  }

  return {
    ...interlocking,
    points: interlocking.points.map((p) =>
      route.requiredPoints[p.id]
        ? { ...p, position: route.requiredPoints[p.id], lockedByRouteId: route.id }
        : p
    ),
    circuits: interlocking.circuits.map((c) =>
      route.trackCircuits.includes(c.id) ? { ...c, lockedRouteId: route.id } : c
    ),
    signals: interlocking.signals.map((s) =>
      s.id === sig.id ? { ...s, aspect: route.targetAspect, activeRouteId: route.id } : s
    ),
    lastInterlockEvent: `Route locked: ${route.label} (${route.targetAspect}).`,
  };
}

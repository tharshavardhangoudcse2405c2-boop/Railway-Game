import {
  INITIAL_KZJ_CIRCUITS,
  INITIAL_KZJ_POINTS,
  INITIAL_KZJ_SIGNALS,
  INITIAL_MAINTENANCE_BLOCKS,
  KZJ_ROUTES,
  TRAINS,
} from '../data/indianRailwaysData';
import {
  ActivityLogEntry,
  DispatchAdvice,
  InterlockingRoomState,
  MaintenanceBlock,
  OperatingMode,
  RadioMessage,
  RouteData,
  ScenarioDef,
  SignalAspect,
  SignallingSystemType,
  StationTier,
  StationTrafficTrain,
  WorldTrainState,
} from '../types/railway';

export interface WorldSimulationState {
  simClockSeconds: number;
  timeScale: 1 | 5 | 20;
  paused: boolean;
  trains: WorldTrainState[];
  maintenanceBlocks: MaintenanceBlock[];
  interlocking: InterlockingRoomState;
  radioFeed: RadioMessage[];
  overtakeLog: string[];
  activityLog: ActivityLogEntry[];
  recentAnnouncements: Array<{
    trainNumber: string;
    trainName: string;
    platform: string;
    kind: 'ARRIVAL' | 'DEPARTURE';
  }>;
  recentHornTrigger: boolean;
}

const LOCO_PILOT_ROSTER: Array<{ lp: string; shed: string; guard: string }> = [
  { lp: 'LP Rajeshwar Rao', shed: 'Lallaguda (LGD)', guard: 'Guard S. K. Verma' },
  { lp: 'LP Anita Deshmukh', shed: 'Secunderabad (SC)', guard: 'Guard P. Ramesh' },
  { lp: 'LP Vikram Reddy', shed: 'Vijayawada (BZA)', guard: 'Guard M. Venkat' },
  { lp: 'LP Karthik Iyer', shed: 'Kazipet (KZJ)', guard: 'Guard R. Srinivas' },
  { lp: 'LP Meena Kumari', shed: 'Lallaguda (LGD)', guard: 'Guard A. K. Nair' },
  { lp: 'LP Harish Tiwari', shed: 'Bhusaval (BSL)', guard: 'Guard D. Chatterjee' },
  { lp: 'LP Sanjay Kulkarni', shed: 'Guntakal (GTL)', guard: 'Guard K. Balaiah' },
  { lp: 'LP Priya Krishnan', shed: 'Royapuram (RPM)', guard: 'Guard T. Subramaniam' },
  { lp: 'LP Manoj Yadav', shed: 'Moula Ali (MLY)', guard: 'Guard N. Prasad' },
  { lp: 'LP Arvind Choudhary', shed: 'Kazipet (KZJ)', guard: 'Guard B. Mahender' },
  { lp: 'LP Deepika Menon', shed: 'Vijayawada (BZA)', guard: 'Guard V. Satish' },
  { lp: 'LP Suresh Patel', shed: 'Vadodara (BRC)', guard: 'Guard H. Chauhan' },
  { lp: 'LP Arjun Singh', shed: 'Ghaziabad (GZB)', guard: 'Guard R. Mishra' },
  { lp: 'LP Kavita Joshi', shed: 'Pune (PA)', guard: 'Guard S. Deshpande' },
  { lp: 'LP Naveen Babu', shed: 'Gooty (GY)', guard: 'Guard G. Narasimha' },
  { lp: 'LP Prakash Shetty', shed: 'Hubballi (UBL)', guard: 'Guard M. Patil' },
  { lp: 'LP Rohan Sengupta', shed: 'Howrah (HWH)', guard: 'Guard P. Banerjee' },
  { lp: 'LP Venkata Sai', shed: 'Vijayawada (BZA)', guard: 'Guard K. Srinivas' },
  { lp: 'LP Imran Khan', shed: 'Jhansi (JHS)', guard: 'Guard F. Siddiqui' },
  { lp: 'LP Gopalakrishna M.', shed: 'Erode (ED)', guard: 'Guard S. Murugan' },
  { lp: 'LP Sameer Kulkarni', shed: 'Kalyan (KYN)', guard: 'Guard A. Sawant' },
  { lp: 'LP Tarun Sharma', shed: 'Tughlakabad (TKD)', guard: 'Guard Y. Saxena' },
];

const STATION_NAME_BY_CODE: Record<string, string> = {
  SC: 'Secunderabad Jn',
  BZA: 'Vijayawada Jn',
  VSKP: 'Visakhapatnam Jn',
  KZJ: 'Kazipet Jn',
  WL: 'Warangal',
  KI: 'Kondapalli',
  KMT: 'Khammam',
  BG: 'Bhongir',
  ALER: 'Aler',
  HYB: 'Hyderabad Decan',
  GNT: 'Guntur Jn',
  RJY: 'Rajahmundry',
  MAS: 'MGR Chennai Central',
  SBC: 'KSR Bengaluru',
  NDLS: 'New Delhi',
  HWH: 'Howrah Jn',
  MMCT: 'Mumbai Central',
  CSMT: 'Mumbai CSMT',
  PUNE: 'Pune Jn',
};

function stationLabel(code: string): string {
  return STATION_NAME_BY_CODE[code] || code;
}

export function formatRailwayClock(totalSec: number): string {
  const s = Math.floor(totalSec) % 86400;
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function resolveActiveTrainIdentity(
  trains: WorldTrainState[],
  trainNumber?: string | null
): { valid: boolean; trainNumber: string; trainName: string; displayLabel: string } {
  if (!trainNumber) {
    return {
      valid: false,
      trainNumber: 'UNKNOWN',
      trainName: 'Unknown Train – Identity Pending',
      displayLabel: 'Unknown Train – Identity Pending',
    };
  }
  const found = trains.find((t) => t.trainNumber === trainNumber);
  if (!found) {
    return {
      valid: false,
      trainNumber: 'UNKNOWN',
      trainName: 'Unknown Train – Identity Pending',
      displayLabel: 'Unknown Train – Identity Pending',
    };
  }
  return {
    valid: true,
    trainNumber: found.trainNumber,
    trainName: found.name,
    displayLabel: `${found.trainNumber} – ${found.name}`,
  };
}

function buildScheduleTimes(baseMin: number, haltMin: number): { arr: string; dep: string } {
  const m1 = ((baseMin % 1440) + 1440) % 1440;
  const m2 = ((baseMin + haltMin) % 1440 + 1440) % 1440;
  const fmt = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return { arr: fmt(m1), dep: fmt(m2) };
}

export function createInitialWorldState(
  route: RouteData,
  featuredTrainNumber: string,
  stationTier: StationTier,
  signallingSystem: SignallingSystemType = 'MACL_4_ASPECT',
  scenario?: ScenarioDef | null
): WorldSimulationState {
  const total = route.totalKm;
  const stKm = stationTier.km;
  const clampKm = (km: number) => Math.max(1, Math.min(total - 1, Number(km.toFixed(2))));

  const usedNumbers = new Set<string>();
  const seedTrains: WorldTrainState[] = [];

  const registerTrain = (partial: Omit<WorldTrainState, 'locoPilotName' | 'locoPilotShed' | 'guardName' | 'voiceSeed'>) => {
    if (usedNumbers.has(partial.trainNumber)) return;
    usedNumbers.add(partial.trainNumber);
    const idx = seedTrains.length;
    const crew = LOCO_PILOT_ROSTER[idx % LOCO_PILOT_ROSTER.length];
    seedTrains.push({
      ...partial,
      locoPilotName: crew.lp,
      locoPilotShed: crew.shed,
      guardName: crew.guard,
      voiceSeed: idx + 1,
    });
  };

  // 1. Slow freight approaching West Home (ideal to loop onto PF-4!)
  registerTrain({
    id: 'ai-boxn-59',
    trainNumber: 'BOXN-59',
    name: 'Thermal Coal Freight (Sim)',
    category: 'Freight',
    priority: 5,
    locoId: 'WAG-12B',
    routeId: route.id,
    originCode: 'KZJ',
    originName: 'Kazipet Yard',
    destinationCode: 'KI',
    destinationName: 'Kondapalli VTPS',
    scheduledArrival: '17:22',
    scheduledDeparture: '17:38',
    isVerifiedRealData: false,
    direction: 'DOWN',
    distanceKm: clampKm(stKm - 1.55),
    speedKmh: 50,
    targetSpeedKmh: 58,
    maxSpeedKmh: 75,
    lane: 'DOWN_MAIN',
    lengthMeters: 460,
    status: 'RUNNING',
    delayMin: 6,
    nextStationCode: stationTier.stationCode,
    assignedPlatform: 'PF-4',
    currentAspect: 'YELLOW',
    currentSignalId: 'S1',
    currentCircuitId: 'T_DN_APP',
    haltRemainingSec: 0,
    doesStopAtStation: true,
  });

  // 2. High-priority Vande Bharat following behind BOXN-59 for overtake
  registerTrain({
    id: 'ai-20833',
    trainNumber: '20833',
    name: 'Secunderabad – Visakhapatnam Vande Bharat',
    category: 'Vande Bharat',
    priority: 1,
    locoId: 'VB-TRAIN18',
    routeId: route.id,
    originCode: 'SC',
    originName: 'Secunderabad Jn',
    destinationCode: 'VSKP',
    destinationName: 'Visakhapatnam Jn',
    scheduledArrival: '17:25',
    scheduledDeparture: '17:27',
    isVerifiedRealData: true,
    direction: 'DOWN',
    distanceKm: clampKm(stKm - 4.9),
    speedKmh: 122,
    targetSpeedKmh: 130,
    maxSpeedKmh: 130,
    lane: 'DOWN_MAIN',
    lengthMeters: 240,
    status: 'RUNNING',
    delayMin: 0,
    nextStationCode: stationTier.stationCode,
    assignedPlatform: 'PF-3',
    currentAspect: 'GREEN',
    currentSignalId: 'S1',
    currentCircuitId: 'T_DN_APP',
    haltRemainingSec: 0,
    doesStopAtStation: true,
  });

  // 3. Opposing UP Vande Bharat approaching East Home for crossing
  registerTrain({
    id: 'ai-20834',
    trainNumber: '20834',
    name: 'Visakhapatnam – Secunderabad Vande Bharat',
    category: 'Vande Bharat',
    priority: 1,
    locoId: 'VB-TRAIN18',
    routeId: route.id,
    originCode: 'VSKP',
    originName: 'Visakhapatnam Jn',
    destinationCode: 'SC',
    destinationName: 'Secunderabad Jn',
    scheduledArrival: '17:24',
    scheduledDeparture: '17:26',
    isVerifiedRealData: true,
    direction: 'UP',
    distanceKm: clampKm(stKm + 2.15),
    speedKmh: 112,
    targetSpeedKmh: 125,
    maxSpeedKmh: 130,
    lane: 'UP_MAIN',
    lengthMeters: 240,
    status: 'RUNNING',
    delayMin: 0,
    nextStationCode: stationTier.stationCode,
    assignedPlatform: 'PF-2',
    currentAspect: 'GREEN',
    currentSignalId: 'S2',
    currentCircuitId: 'T_DN_DEP',
    haltRemainingSec: 0,
    doesStopAtStation: true,
  });

  // 4. Featured Express (ensuring no duplicate with 20833)
  const featNum = featuredTrainNumber && !usedNumbers.has(featuredTrainNumber) ? featuredTrainNumber : '12727';
  const refFeat = TRAINS.find((t) => t.number === featNum);
  registerTrain({
    id: `ai-${featNum}`,
    trainNumber: featNum,
    name: refFeat?.name || 'Godavari Superfast Express',
    category: refFeat?.category || 'Superfast',
    priority: refFeat?.priority || 2,
    locoId: refFeat?.defaultLocoId || 'WAP-7',
    routeId: route.id,
    originCode: refFeat?.originCode || 'SC',
    originName: stationLabel(refFeat?.originCode || 'SC'),
    destinationCode: refFeat?.destinationCode || 'BZA',
    destinationName: stationLabel(refFeat?.destinationCode || 'BZA'),
    scheduledArrival: '17:31',
    scheduledDeparture: '17:36',
    isVerifiedRealData: true,
    direction: 'DOWN',
    distanceKm: clampKm(stKm - 9.2),
    speedKmh: 108,
    targetSpeedKmh: 118,
    maxSpeedKmh: refFeat?.maxPermittedSpeedKmh || 130,
    lane: 'DOWN_MAIN',
    lengthMeters: 310,
    status: 'RUNNING',
    delayMin: 0,
    nextStationCode: stationTier.stationCode,
    assignedPlatform: 'PF-3',
    currentAspect: 'GREEN',
    currentSignalId: 'S1',
    haltRemainingSec: 0,
    doesStopAtStation: true,
  });

  // 5. Up Commuter MEMU approaching from East
  registerTrain({
    id: 'ai-67262',
    trainNumber: '67262',
    name: 'Kazipet – Secunderabad MEMU',
    category: 'MEMU',
    priority: 4,
    locoId: 'MEMU-3P',
    routeId: route.id,
    originCode: 'KZJ',
    originName: 'Kazipet Jn',
    destinationCode: 'SC',
    destinationName: 'Secunderabad Jn',
    scheduledArrival: '17:29',
    scheduledDeparture: '17:34',
    isVerifiedRealData: true,
    direction: 'UP',
    distanceKm: clampKm(stKm + 6.4),
    speedKmh: 76,
    targetSpeedKmh: 90,
    maxSpeedKmh: 100,
    lane: 'UP_MAIN',
    lengthMeters: 170,
    status: 'RUNNING',
    delayMin: 4,
    nextStationCode: stationTier.stationCode,
    assignedPlatform: 'PF-1',
    currentAspect: 'DOUBLE_YELLOW',
    currentSignalId: 'S2',
    haltRemainingSec: 0,
    doesStopAtStation: true,
  });

  // Background 24-hour railway traffic across the entire corridor — 100% unique numbers
  const bgTemplates: Array<{
    num: string;
    name: string;
    cat: WorldTrainState['category'];
    prio: 1 | 2 | 3 | 4 | 5;
    loco: string;
    orig: string;
    dest: string;
    real: boolean;
    dir: 'DOWN' | 'UP';
    frac: number;
    spd: number;
  }> = [
    { num: '12760', name: 'Charminar Superfast Express', cat: 'Superfast', prio: 2, loco: 'WAP-4', orig: 'SC', dest: 'MAS', real: true, dir: 'DOWN', frac: 0.11, spd: 108 },
    { num: '12759', name: 'Charminar Superfast Express (UP)', cat: 'Superfast', prio: 2, loco: 'WAP-4', orig: 'MAS', dest: 'SC', real: true, dir: 'UP', frac: 0.24, spd: 112 },
    { num: '57130', name: 'Hyderabad – Vijayawada Passenger', cat: 'Passenger', prio: 4, loco: 'WDM-3A', orig: 'HYB', dest: 'BZA', real: true, dir: 'DOWN', frac: 0.31, spd: 68 },
    { num: '12806', name: 'Janmabhoomi Express', cat: 'Superfast', prio: 2, loco: 'WAP-7', orig: 'SC', dest: 'VSKP', real: true, dir: 'DOWN', frac: 0.44, spd: 116 },
    { num: '12805', name: 'Janmabhoomi Express (UP)', cat: 'Superfast', prio: 2, loco: 'WAP-7', orig: 'VSKP', dest: 'SC', real: true, dir: 'UP', frac: 0.51, spd: 114 },
    { num: 'BOXN-72', name: 'Ramagundam Iron Ore Freight (Sim)', cat: 'Freight', prio: 5, loco: 'WAG-9', orig: 'KZJ', dest: 'BZA', real: false, dir: 'DOWN', frac: 0.58, spd: 55 },
    { num: '17201', name: 'Golconda Express', cat: 'Mail/Express', prio: 3, loco: 'WDP-4D', orig: 'GNT', dest: 'SC', real: true, dir: 'UP', frac: 0.72, spd: 98 },
    { num: '17202', name: 'Golconda Express (DOWN)', cat: 'Mail/Express', prio: 3, loco: 'WDP-4D', orig: 'SC', dest: 'GNT', real: true, dir: 'DOWN', frac: 0.65, spd: 96 },
    { num: 'BCNA-18', name: 'Nalgonda Cement Freight (Sim)', cat: 'Freight', prio: 5, loco: 'WDG-4G', orig: 'BZA', dest: 'SC', real: false, dir: 'UP', frac: 0.79, spd: 52 },
    { num: '12714', name: 'Satavahana Superfast Express', cat: 'Superfast', prio: 2, loco: 'WAP-7', orig: 'SC', dest: 'BZA', real: true, dir: 'DOWN', frac: 0.86, spd: 118 },
    { num: '12713', name: 'Satavahana Superfast Express (UP)', cat: 'Superfast', prio: 2, loco: 'WAP-7', orig: 'BZA', dest: 'SC', real: true, dir: 'UP', frac: 0.91, spd: 115 },
    { num: '77675', name: 'Kazipet – Secunderabad DEMU', cat: 'DEMU', prio: 4, loco: 'DEMU-DPC', orig: 'KZJ', dest: 'SC', real: true, dir: 'UP', frac: 0.47, spd: 82 },
    { num: '12748', name: 'Palnad Express', cat: 'Mail/Express', prio: 3, loco: 'WDM-2', orig: 'GNT', dest: 'SC', real: true, dir: 'DOWN', frac: 0.19, spd: 95 },
    { num: 'BOXN-91', name: 'Singareni Coal Rake (Sim)', cat: 'Freight', prio: 5, loco: 'WAG-7', orig: 'KZJ', dest: 'SC', real: false, dir: 'UP', frac: 0.61, spd: 60 },
    { num: '12738', name: 'Goutami Superfast Express', cat: 'Superfast', prio: 2, loco: 'WAP-7', orig: 'SC', dest: 'RJY', real: true, dir: 'DOWN', frac: 0.75, spd: 118 },
    { num: '12737', name: 'Goutami Superfast Express (UP)', cat: 'Superfast', prio: 2, loco: 'WAP-7', orig: 'RJY', dest: 'SC', real: true, dir: 'UP', frac: 0.37, spd: 115 },
    { num: '07405', name: 'Secunderabad Parcel Special (Sim)', cat: 'Mail/Express', prio: 3, loco: 'WAG-5', orig: 'SC', dest: 'BZA', real: false, dir: 'DOWN', frac: 0.95, spd: 92 },
  ];

  bgTemplates.forEach((bg, idx) => {
    let km = Number((total * bg.frac).toFixed(1));
    if (Math.abs(km - stKm) < 11) {
      km = clampKm(bg.dir === 'DOWN' ? stKm - 14 - (idx % 6) : stKm + 14 + (idx % 6));
    }
    const st =
      route.stations.find((s) => (bg.dir === 'DOWN' ? s.km > km : s.km < km)) || route.stations[0];
    const times = buildScheduleTimes(17 * 60 + 25 + idx * 7, bg.prio <= 2 ? 2 : 5);
    registerTrain({
      id: `ai-${bg.num}`,
      trainNumber: bg.num,
      name: bg.name,
      category: bg.cat,
      priority: bg.prio,
      locoId: bg.loco,
      routeId: route.id,
      originCode: bg.orig,
      originName: stationLabel(bg.orig),
      destinationCode: bg.dest,
      destinationName: stationLabel(bg.dest),
      scheduledArrival: times.arr,
      scheduledDeparture: times.dep,
      isVerifiedRealData: bg.real,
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
      doesStopAtStation: true,
    });
  });

  const circuits = INITIAL_KZJ_CIRCUITS.map((c) => {
    if (scenario?.initialBlockedCircuitId === c.id) {
      return {
        ...c,
        blockedForMaintenance: true,
        blockReason: 'Monsoon Waterlogging & Engineering Block',
      };
    }
    return { ...c };
  });

  const signals = INITIAL_KZJ_SIGNALS.map((s) => {
    if (scenario?.initialFaultSignalId === s.id) {
      return {
        ...s,
        faulted: true,
        clearanceStatus: 'FAULTED' as const,
        faultReason: 'Aspect Relay / Lamp Filament Failure — Dispatch S&T or authorize Calling-On.',
      };
    }
    return { ...s };
  });

  const points = INITIAL_KZJ_POINTS.map((p) => {
    if (scenario?.initialFaultPointId === p.id) {
      return {
        ...p,
        detectionVerified: false,
        faulted: true,
        faultReason: 'Point Detection Circuit Open — Dispatch S&T Maintenance to restore detection.',
      };
    }
    return { ...p, detectionVerified: true };
  });

  const interlocking: InterlockingRoomState = {
    stationCode: stationTier.stationCode,
    stationName: stationTier.stationName,
    divisionCode: route.id,
    tierLevel: stationTier.tierLevel,
    signallingSystem,
    circuits,
    points,
    signals,
    trains: [],
    lastInterlockEvent: `${stationTier.stationName} (${stationTier.stationCode}) Control Room active. ${seedTrains.length} unique AI trains active.`,
    safetyScore: 100,
    punctualityScore: 100,
    trainsHandled: 0,
    overtakesCompleted: 0,
    crossingsManaged: 0,
    safetyViolations: 0,
  };

  return {
    simClockSeconds: 17 * 3600 + 20 * 60,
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
        sender: 'SECTION CONTROL',
        role: 'CONTROL_ROOM',
        text: `Control to SM ${stationTier.stationCode}: BOXN-59 Coal Freight is approaching ahead of 20833 Vande Bharat. Hold freight on PF-4 Loop so 20833 overtakes on Main Line PF-3, over.`,
        priority: 'NORMAL',
        trainNumber: 'BOXN-59',
        trainName: 'Thermal Coal Freight (Sim)',
        callerIdentity: 'Section Controller (SCR)',
        locationLabel: 'Section Control Desk',
        directionLabel: 'DOWN',
        purpose: 'Priority Overtake Briefing',
        voiceSeed: 0,
      },
    ],
    overtakeLog: [
      `${stationTier.stationName} (${stationTier.stationCode}) shift initialized (${signallingSystem === 'ABSOLUTE_BLOCK' ? 'Absolute Block' : '4-Aspect MACL'}).`,
    ],
    activityLog: [
      {
        id: 'act-init',
        timestamp: '17:20:00',
        category: 'TRAIN',
        text: `Shift started at ${stationTier.stationName} (${stationTier.stationCode}). ${seedTrains.length} uniquely numbered AI trains active.`,
      },
    ],
    recentAnnouncements: [],
    recentHornTrigger: false,
  };
}

export function stepWorldTraffic(
  world: WorldSimulationState,
  dt: number,
  route: RouteData,
  stationKm: number,
  platformAllocations: Record<string, string>
): WorldSimulationState {
  if (world.paused) return world;

  const simDt = dt * world.timeScale;
  const nextClock = (world.simClockSeconds + simDt) % 86400;
  const clockStr = formatRailwayClock(nextClock);
  const newOvertakeLog = [...world.overtakeLog];
  const newActivityLog = [...world.activityLog];
  const newRadio = [...world.radioFeed];
  const announcements: WorldSimulationState['recentAnnouncements'] = [];
  let hornTriggered = false;

  let nextInterlocking: InterlockingRoomState = {
    ...world.interlocking,
    circuits: world.interlocking.circuits.map((c) => ({ ...c, occupiedBy: null as string | null })),
    signals: world.interlocking.signals.map((s) => ({ ...s })),
    points: world.interlocking.points.map((p) => ({ ...p })),
  };

  const pushActivity = (
    category: ActivityLogEntry['category'],
    text: string,
    trainNumber?: string
  ) => {
    if (newActivityLog[newActivityLog.length - 1]?.text === text) return;
    newActivityLog.push({
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: clockStr,
      category,
      text,
      trainNumber,
    });
    if (newActivityLog.length > 50) newActivityLog.shift();
  };

  const pushEvent = (
    msg: string,
    category: ActivityLogEntry['category'],
    train?: WorldTrainState,
    radioSender?: string,
    radioRole?: RadioMessage['role'],
    radioText?: string,
    channel: RadioMessage['channel'] = 'CH-2 Loco Pilot VHF',
    purpose?: string
  ) => {
    if (newOvertakeLog[newOvertakeLog.length - 1] !== msg) {
      newOvertakeLog.push(msg);
      if (newOvertakeLog.length > 25) newOvertakeLog.shift();
    }
    pushActivity(category, msg, train?.trainNumber);
    if (radioSender && radioText) {
      newRadio.push({
        id: `ai-rad-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: clockStr,
        channel,
        sender: radioSender,
        role: radioRole || 'AI_SYSTEM',
        text: radioText,
        priority: 'NORMAL',
        trainNumber: train?.trainNumber,
        trainName: train?.name,
        callerIdentity: radioSender,
        locationLabel: train
          ? Math.abs(train.distanceKm - stationKm) < 0.25
            ? `${nextInterlocking.stationName} (${train.assignedPlatform})`
            : `Approaching ${nextInterlocking.stationName} (${Math.abs(train.distanceKm - stationKm).toFixed(1)} km)`
          : nextInterlocking.stationName,
        directionLabel: train?.direction,
        purpose: purpose || 'Operational Update',
        voiceSeed: train?.voiceSeed ?? 0,
      });
      if (newRadio.length > 80) newRadio.shift();
    }
  };

  const updatedTrains = world.trains.map((t) => ({ ...t }));

  for (const train of updatedTrains) {
    const relKm = train.distanceKm - stationKm;
    const isDown = train.direction === 'DOWN';
    const approachingZone = isDown ? relKm < -0.25 && relKm > -2.5 : relKm > 0.25 && relKm < 2.5;
    const insidePlatformZone = Math.abs(relKm) <= 0.14;

    // 1. Platform Halt Countdown at player's station
    if (train.haltRemainingSec > 0) {
      train.haltRemainingSec = Math.max(0, train.haltRemainingSec - simDt);
      train.speedKmh = 0;
      if (train.haltRemainingSec === 0) {
        train.guardReadyForDeparture = true;
      }
      if (insidePlatformZone) {
        const pf = platformAllocations[train.id] || train.assignedPlatform;
        const starterId =
          pf === 'PF-1' ? 'S6' : pf === 'PF-2' ? 'S5' : pf === 'PF-4' ? 'S4' : 'S3';
        train.currentSignalId = starterId;
        const starterSig = nextInterlocking.signals.find((s) => s.id === starterId);
        if (train.haltRemainingSec === 0 && starterSig && starterSig.aspect !== 'RED') {
          train.status = 'RUNNING';
          train.currentAspect = starterSig.aspect;
          train.currentRouteId = starterSig.activeRouteId;
          hornTriggered = true;
          announcements.push({
            trainNumber: train.trainNumber,
            trainName: train.name,
            platform: pf,
            kind: 'DEPARTURE',
          });
          if (!train.handledByStation) {
            train.handledByStation = true;
            nextInterlocking.trainsHandled += 1;
            if (train.delayMin === 0) {
              nextInterlocking.punctualityScore = Math.min(100, nextInterlocking.punctualityScore + 1);
            }
          }
          pushEvent(
            `${train.trainNumber} (${train.name}) departing ${pf} on ${starterSig.name} (${starterSig.aspect}).`,
            'DEPARTURE',
            train,
            `${train.guardName} (${train.trainNumber})`,
            'GUARD',
            `Guard ${train.trainNumber} (${train.name}) to SM ${nextInterlocking.stationCode}: Starter ${starterSig.name} cleared (${starterSig.aspect}), All-Right signal shown, departing ${pf}, over.`,
            'CH-1 Platform-Guard',
            'Departure Clearance'
          );
        } else if (train.haltRemainingSec === 0) {
          train.status = 'SIGNAL_WAIT';
          train.currentAspect = 'RED';
        }
        continue;
      } else {
        if (train.haltRemainingSec === 0) {
          train.status = 'RUNNING';
          train.lane = isDown ? 'DOWN_MAIN' : 'UP_MAIN';
        }
        continue;
      }
    }

    // 2. Arriving at Platform Center -> Halt & Announce
    if (insidePlatformZone && !train.announcedAtStation && train.doesStopAtStation !== false) {
      train.announcedAtStation = true;
      train.speedKmh = 0;
      train.haltRemainingSec = train.category === 'Freight' ? 16 : 12;
      train.guardReadyForDeparture = false;
      const isLoop = train.lane === 'DOWN_LOOP' || train.lane === 'UP_LOOP';
      train.status = isLoop ? 'LOOP_HOLD_OVERTAKE' : 'STATION_HALT';
      const pf = platformAllocations[train.id] || train.assignedPlatform || (isDown ? 'PF-3' : 'PF-2');
      train.assignedPlatform = pf;
      train.currentSignalId = pf === 'PF-1' ? 'S6' : pf === 'PF-2' ? 'S5' : pf === 'PF-4' ? 'S4' : 'S3';
      announcements.push({
        trainNumber: train.trainNumber,
        trainName: train.name,
        platform: pf,
        kind: 'ARRIVAL',
      });
      hornTriggered = true;

      // Auto-restore Home Signal to RED behind arriving train
      const homeSigId = isDown ? 'S1' : 'S2';
      const homeSig = nextInterlocking.signals.find((s) => s.id === homeSigId);
      if (homeSig && (homeSig.aspect !== 'RED' || homeSig.callingOnActive || homeSig.lockedRouteId)) {
        const releasedRouteId = homeSig.activeRouteId || homeSig.lockedRouteId;
        homeSig.aspect = 'RED';
        homeSig.activeRouteId = null;
        homeSig.lockedRouteId = null;
        homeSig.callingOnActive = false;
        homeSig.clearanceStatus = homeSig.faulted ? 'FAULTED' : 'AT_DANGER';
        if (releasedRouteId) {
          nextInterlocking.circuits.forEach((c) => {
            if (c.lockedRouteId === releasedRouteId) c.lockedRouteId = null;
          });
          nextInterlocking.points.forEach((p) => {
            if (p.lockedByRouteId === releasedRouteId) p.lockedByRouteId = null;
          });
        }
      }
      train.currentRouteId = null;

      pushEvent(
        `${train.trainNumber} (${train.name}) arrived safely on ${pf}.`,
        'ARRIVAL',
        train,
        `${train.locoPilotName} (${train.trainNumber})`,
        'LOCO_PILOT',
        `LP ${train.trainNumber} (${train.name}) to SM ${nextInterlocking.stationCode}: Halted within ${pf} berth. Awaiting departure starter, over.`,
        'CH-2 Loco Pilot VHF',
        'Arrival Confirmation'
      );
      continue;
    }

    if (Math.abs(relKm) > 4.5) {
      train.announcedAtStation = false;
      train.guardReadyForDeparture = false;
      train.requestedEntryCall = false;
      train.handledByStation = false;
    }

    // Auto-release Starter Signal once train clears departure advance block
    if (
      (isDown && relKm > 0.9 && relKm < 1.8) ||
      (!isDown && relKm < -0.9 && relKm > -1.8)
    ) {
      const pf = train.assignedPlatform;
      const starterId =
        pf === 'PF-1' ? 'S6' : pf === 'PF-2' ? 'S5' : pf === 'PF-4' ? 'S4' : 'S3';
      const stSig = nextInterlocking.signals.find((s) => s.id === starterId);
      if (stSig && (stSig.aspect !== 'RED' || stSig.lockedRouteId)) {
        const relRoute = stSig.activeRouteId || stSig.lockedRouteId;
        stSig.aspect = 'RED';
        stSig.activeRouteId = null;
        stSig.lockedRouteId = null;
        stSig.clearanceStatus = stSig.faulted ? 'FAULTED' : 'AT_DANGER';
        if (relRoute) {
          nextInterlocking.circuits.forEach((c) => {
            if (c.lockedRouteId === relRoute) c.lockedRouteId = null;
          });
          nextInterlocking.points.forEach((p) => {
            if (p.lockedByRouteId === relRoute) p.lockedByRouteId = null;
          });
        }
        train.lane = isDown ? 'DOWN_MAIN' : 'UP_MAIN';
        train.currentRouteId = null;
      }
    }

    // 3. Enforce Station Master Home Signal (S1 Down / S2 Up) on Approach
    let maxAllowed = train.maxSpeedKmh;
    let aspect: SignalAspect = 'GREEN';

    if (approachingZone) {
      const homeSigId = isDown ? 'S1' : 'S2';
      train.currentSignalId = homeSigId;
      const homeSig = nextInterlocking.signals.find((s) => s.id === homeSigId);
      const distToHomeKm = Math.abs(relKm) - 0.35;

      if (homeSig && homeSig.aspect === 'RED' && !homeSig.callingOnActive) {
        if (!train.requestedEntryCall && distToHomeKm < 1.35) {
          train.requestedEntryCall = true;
          const prefPf = platformAllocations[train.id] || train.assignedPlatform;
          pushEvent(
            `${train.trainNumber} requesting ${homeSig.name} entry for ${prefPf}.`,
            'SIGNAL',
            train,
            `${train.locoPilotName} (${train.trainNumber})`,
            'LOCO_PILOT',
            `LP ${train.trainNumber} (${train.name}) calling SM ${nextInterlocking.stationCode}: Approaching ${homeSig.name}, aspect is RED. Requesting route and platform clearance into ${prefPf}, over.`,
            'CH-2 Loco Pilot VHF',
            'Home Entry Clearance Request'
          );
        }
        if (distToHomeKm <= 0.18) {
          maxAllowed = 0;
          aspect = 'RED';
          train.status = 'SIGNAL_WAIT';
        } else if (distToHomeKm <= 0.8) {
          maxAllowed = Math.min(maxAllowed, 32);
          aspect = 'YELLOW';
        }
      } else if (homeSig && (homeSig.aspect !== 'RED' || homeSig.callingOnActive)) {
        const activeRoute = KZJ_ROUTES.find((r) => r.id === homeSig.activeRouteId);
        train.currentRouteId = homeSig.activeRouteId;
        if (activeRoute?.platform) {
          train.assignedPlatform = activeRoute.platform;
          train.lane =
            activeRoute.platform === 'PF-4'
              ? 'DOWN_LOOP'
              : activeRoute.platform === 'PF-1'
              ? 'UP_LOOP'
              : isDown
              ? 'DOWN_MAIN'
              : 'UP_MAIN';
        } else if (homeSig.callingOnActive) {
          const allocPf = platformAllocations[train.id] || train.assignedPlatform;
          train.assignedPlatform = allocPf;
          train.lane =
            allocPf === 'PF-4'
              ? 'DOWN_LOOP'
              : allocPf === 'PF-1'
              ? 'UP_LOOP'
              : isDown
              ? 'DOWN_MAIN'
              : 'UP_MAIN';
        }

        if (homeSig.callingOnActive) {
          maxAllowed = Math.min(maxAllowed, 15);
          aspect = 'CALLING_ON';
        } else if (train.lane === 'DOWN_LOOP' || train.lane === 'UP_LOOP') {
          maxAllowed = Math.min(maxAllowed, 30);
          aspect = 'YELLOW';
        } else {
          maxAllowed = Math.min(maxAllowed, 65);
          aspect = homeSig.aspect;
        }
      }
    }

    // 4. Distant Background Station Loop Overtake
    if (Math.abs(relKm) > 4.0) {
      const fastBehind = updatedTrains.find(
        (other) =>
          other.id !== train.id &&
          other.direction === train.direction &&
          other.lane === train.lane &&
          other.priority < train.priority &&
          (isDown
            ? train.distanceKm - other.distanceKm > 0.25 && train.distanceKm - other.distanceKm < 4.5
            : other.distanceKm - train.distanceKm > 0.25 && other.distanceKm - train.distanceKm < 4.5)
      );
      const nearLoopStation = route.stations.find(
        (s) =>
          s.hasLoopLine &&
          Math.abs(s.km - stationKm) > 4.0 &&
          Math.abs(s.km - train.distanceKm) < 0.45
      );
      if (fastBehind && nearLoopStation) {
        const targetLoop = isDown ? 'DOWN_LOOP' : 'UP_LOOP';
        if (train.lane !== targetLoop) {
          train.lane = targetLoop;
          train.status = 'LOOP_HOLD_OVERTAKE';
          train.speedKmh = 0;
          train.haltRemainingSec = 18;
          train.overtakenBy = fastBehind.trainNumber;
          continue;
        }
      }
    }

    // 5. Safe Headway Separation on Same Track
    const trainAhead = updatedTrains
      .filter(
        (other) =>
          other.id !== train.id &&
          other.direction === train.direction &&
          other.lane === train.lane &&
          (isDown ? other.distanceKm > train.distanceKm : other.distanceKm < train.distanceKm)
      )
      .sort(
        (a, b) => Math.abs(a.distanceKm - train.distanceKm) - Math.abs(b.distanceKm - train.distanceKm)
      )[0];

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
        if (aspect === 'GREEN') aspect = 'DOUBLE_YELLOW';
      }
    }

    // 6. Single-line crossing block check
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

    // 7. Maintenance Block speed caution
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

    const desired = Math.min(train.targetSpeedKmh, maxAllowed);
    if (train.speedKmh < desired) {
      train.speedKmh = Math.min(desired, train.speedKmh + 10 * simDt);
    } else if (train.speedKmh > desired) {
      train.speedKmh = Math.max(desired, train.speedKmh - 18 * simDt);
    }
    train.currentAspect = aspect;
    if (maxAllowed > 0 && train.status === 'SIGNAL_WAIT') {
      train.status = 'RUNNING';
    }

    const deltaKm = ((train.speedKmh / 3.6) * simDt) / 1000;
    train.distanceKm += isDown ? deltaKm : -deltaKm;

    if (train.distanceKm > route.totalKm) train.distanceKm = 0.5;
    if (train.distanceKm < 0) train.distanceKm = route.totalKm - 0.5;

    const nextSt = isDown
      ? route.stations.find((s) => s.km > train.distanceKm) || route.stations[route.stations.length - 1]
      : [...route.stations].reverse().find((s) => s.km < train.distanceKm) || route.stations[0];
    train.nextStationCode = nextSt.code;
  }

  // Detect Station Master Overtakes & Crossings
  const dnMainTrain = updatedTrains.find(
    (t) => t.direction === 'DOWN' && t.lane === 'DOWN_MAIN' && Math.abs(t.distanceKm - stationKm) < 0.35 && t.speedKmh > 10
  );
  const dnLoopHeld = updatedTrains.find(
    (t) => t.direction === 'DOWN' && t.lane === 'DOWN_LOOP' && Math.abs(t.distanceKm - stationKm) < 0.35 && t.speedKmh < 3
  );
  if (dnMainTrain && dnLoopHeld && dnLoopHeld.overtakenBy !== dnMainTrain.trainNumber) {
    dnLoopHeld.overtakenBy = dnMainTrain.trainNumber;
    nextInterlocking.overtakesCompleted += 1;
    pushEvent(
      `OVERTAKE COMPLETED: ${dnMainTrain.trainNumber} overtook ${dnLoopHeld.trainNumber} on PF-3 while loop PF-4 held.`,
      'TRAIN',
      dnMainTrain,
      'SECTION CONTROL',
      'CONTROL_ROOM',
      `Control to SM ${nextInterlocking.stationCode}: Loop overtake complete — ${dnMainTrain.trainNumber} cleared ahead of ${dnLoopHeld.trainNumber}. Release ${dnLoopHeld.trainNumber} via Starter S-4 when ready, over.`,
      'CH-3 Section Control',
      'Overtake Confirmation'
    );
  }

  const upMainTrain = updatedTrains.find(
    (t) => t.direction === 'UP' && t.lane === 'UP_MAIN' && Math.abs(t.distanceKm - stationKm) < 0.35
  );
  if (dnMainTrain && upMainTrain && !upMainTrain.overtakenBy) {
    upMainTrain.overtakenBy = `X-${dnMainTrain.trainNumber}`;
    nextInterlocking.crossingsManaged += 1;
    pushEvent(
      `SAFE CROSSING: ${dnMainTrain.trainNumber} (DOWN) & ${upMainTrain.trainNumber} (UP) crossed cleanly at ${nextInterlocking.stationCode}.`,
      'TRAIN',
      dnMainTrain
    );
  }

  // Sync nearby trains onto Station Master Interlocking Track Circuits
  const stationTrains: StationTrafficTrain[] = [];
  for (const tr of updatedTrains) {
    const relKm = tr.distanceKm - stationKm;
    if (Math.abs(relKm) <= 3.5) {
      let tcId = tr.direction === 'DOWN' ? 'T_DN_APP' : 'T_UP_DEP';
      let stStatus: StationTrafficTrain['status'] =
        tr.status === 'SIGNAL_WAIT' ? 'WAITING_SIGNAL' : 'APPROACHING';

      if (Math.abs(relKm) < 0.25) {
        if (tr.lane === 'DOWN_LOOP') {
          tcId = 'T_PF4';
          stStatus = tr.speedKmh < 3 ? 'LOOP_OVERTAKE' : 'CLEARED';
        } else if (tr.lane === 'UP_LOOP') {
          tcId = 'T_PF1';
          stStatus = tr.speedKmh < 3 ? 'LOOP_OVERTAKE' : 'CLEARED';
        } else {
          tcId = tr.direction === 'DOWN' ? 'T_PF3' : 'T_PF2';
          stStatus = tr.speedKmh < 3 ? 'HALTED' : 'CLEARED';
        }
      } else if (tr.direction === 'DOWN' && relKm >= 0.25) {
        tcId = relKm < 0.9 ? 'T_THROAT_E' : 'T_DN_DEP';
        stStatus = 'DEPARTING';
      } else if (tr.direction === 'UP' && relKm <= -0.25) {
        tcId = relKm > -0.9 ? 'T_THROAT_NW' : 'T_UP_APP';
        stStatus = 'DEPARTING';
      } else if (Math.abs(relKm) < 0.75) {
        tcId = tr.direction === 'DOWN' ? 'T_THROAT_W' : 'T_THROAT_NE';
      }

      tr.currentCircuitId = tcId;
      const circuit = nextInterlocking.circuits.find((c) => c.id === tcId);
      if (circuit && !circuit.occupiedBy) {
        circuit.occupiedBy = tr.trainNumber;
      }

      const allocated = platformAllocations[tr.id] || tr.assignedPlatform;
      stationTrains.push({
        id: tr.id,
        trainNumber: tr.trainNumber,
        name: tr.name,
        category: tr.category,
        locoId: tr.locoId,
        trackCircuitId: tcId,
        direction: tr.direction,
        speedKmh: Math.round(tr.speedKmh),
        status: stStatus,
        assignedPlatform:
          tcId === 'T_PF4'
            ? 'PF-4'
            : tcId === 'T_PF1'
            ? 'PF-1'
            : tcId === 'T_PF3'
            ? 'PF-3'
            : tcId === 'T_PF2'
            ? 'PF-2'
            : allocated,
        delayMin: tr.delayMin,
        distanceKm: Number(tr.distanceKm.toFixed(2)),
        priority: tr.priority,
        haltRemainingSec: tr.haltRemainingSec,
        guardReady: tr.guardReadyForDeparture,
      });
    } else {
      tr.currentCircuitId = undefined;
    }
  }

  return {
    ...world,
    simClockSeconds: nextClock,
    trains: updatedTrains,
    interlocking: {
      ...nextInterlocking,
      trains: stationTrains,
    },
    radioFeed: newRadio,
    overtakeLog: newOvertakeLog,
    activityLog: newActivityLog,
    recentAnnouncements: announcements,
    recentHornTrigger: hornTriggered,
  };
}

export function applyInterlockingPointToggle(
  interlocking: InterlockingRoomState,
  pointId: string
): { interlocking: InterlockingRoomState; error?: string } {
  const pt = interlocking.points.find((p) => p.id === pointId);
  if (!pt) return { interlocking, error: 'Point ID not found.' };
  const dep = interlocking.circuits.find((c) => c.id === pt.dependentTrackId);
  if (pt.faulted || pt.detectionVerified === false) {
    const msg = `Cannot throw ${pt.name}: Point detection failure active. Dispatch S&T Maintenance to restore detection first.`;
    return {
      interlocking: {
        ...interlocking,
        lastInterlockEvent: `FAULT BLOCK: ${msg}`,
      },
      error: msg,
    };
  }
  if (pt.lockedByRouteId) {
    const msg = `Cannot throw ${pt.name}: Point is route-locked. Cancel the locked route first.`;
    return {
      interlocking: {
        ...interlocking,
        safetyViolations: interlocking.safetyViolations + 1,
        safetyScore: Math.max(40, interlocking.safetyScore - 3),
        lastInterlockEvent: `BLOCKED: ${msg}`,
      },
      error: msg,
    };
  }
  if (dep?.occupiedBy) {
    const msg = `Cannot throw ${pt.name}: Track section ${dep.label} is occupied by Train ${dep.occupiedBy}.`;
    return {
      interlocking: {
        ...interlocking,
        safetyViolations: interlocking.safetyViolations + 1,
        safetyScore: Math.max(40, interlocking.safetyScore - 5),
        lastInterlockEvent: `BLOCKED: ${msg}`,
      },
      error: msg,
    };
  }
  const nextPos = pt.position === 'NORMAL' ? 'REVERSE' : 'NORMAL';
  return {
    interlocking: {
      ...interlocking,
      points: interlocking.points.map((p) =>
        p.id === pointId ? { ...p, position: nextPos, detectionVerified: true } : p
      ),
      lastInterlockEvent: `${pt.name} switched, detected, and locked in ${nextPos} position.`,
    },
  };
}

export function repairPointFault(
  interlocking: InterlockingRoomState,
  pointId: string
): InterlockingRoomState {
  return {
    ...interlocking,
    points: interlocking.points.map((p) =>
      p.id === pointId
        ? { ...p, faulted: false, faultReason: undefined, detectionVerified: true }
        : p
    ),
    lastInterlockEvent: `S&T Maintenance verified and restored point detection on ${pointId}.`,
  };
}

export interface SignalConditionCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export function evaluateSignalConditions(
  interlocking: InterlockingRoomState,
  signalId: string
): {
  checks: SignalConditionCheck[];
  canClear: boolean;
  permittedAspect: SignalAspect;
  blockedReason?: string;
} {
  const sig = interlocking.signals.find((s) => s.id === signalId);
  if (!sig) {
    return {
      checks: [],
      canClear: false,
      permittedAspect: 'RED',
      blockedReason: 'Signal not found.',
    };
  }

  const routeId = sig.lockedRouteId || sig.activeRouteId;
  const route = routeId ? KZJ_ROUTES.find((r) => r.id === routeId) || null : null;
  const checks: SignalConditionCheck[] = [];

  // 1. Signal Lamp & Relay Health
  const lampOk = !sig.faulted;
  checks.push({
    id: 'lamp',
    label: 'Signal Lamp & Relay Health',
    passed: lampOk,
    detail: lampOk
      ? 'Aspect relays and LEDs healthy.'
      : sig.faultReason || 'Signal lamp or relay fault active.',
  });

  // 2. Route Locked
  const routeLocked = Boolean(route);
  checks.push({
    id: 'route',
    label: 'Route Locked for Signal',
    passed: routeLocked,
    detail: routeLocked
      ? `Locked route: ${route!.label}`
      : `No route locked for ${sig.name}. Lock a route first.`,
  });

  // 3. Track Occupancy & Block Availability
  let trackClear = true;
  let trackDetail = 'All route track sections clear and available.';
  if (route) {
    for (const cid of route.trackCircuits) {
      const c = interlocking.circuits.find((x) => x.id === cid);
      if (c?.blockedForMaintenance) {
        trackClear = false;
        trackDetail = `${c.label} is blocked for maintenance (${c.blockReason || 'Engineering Block'}).`;
        break;
      }
      if (c?.occupiedBy) {
        trackClear = false;
        trackDetail = `Track Occupied on ${c.label} by Train ${c.occupiedBy}.`;
        break;
      }
    }
  } else {
    trackClear = false;
    trackDetail = 'Awaiting route selection to verify track circuits.';
  }
  checks.push({
    id: 'track',
    label: 'Track Occupancy & Block Status',
    passed: trackClear,
    detail: trackDetail,
  });

  // 4. Point Alignment & Detection
  let pointsOk = true;
  let pointsDetail = 'All required points aligned and detected.';
  if (route) {
    for (const [ptId, reqPos] of Object.entries(route.requiredPoints)) {
      const pt = interlocking.points.find((p) => p.id === ptId);
      if (!pt) {
        pointsOk = false;
        pointsDetail = `Required point ${ptId} missing.`;
        break;
      }
      if (pt.faulted || pt.detectionVerified === false) {
        pointsOk = false;
        pointsDetail = `${pt.name} point detection failure (unproved).`;
        break;
      }
      if (pt.position !== reqPos) {
        pointsOk = false;
        pointsDetail = `${pt.name} misaligned (currently ${pt.position}, requires ${reqPos}).`;
        break;
      }
      if (pt.lockedByRouteId !== route.id) {
        pointsOk = false;
        pointsDetail = `${pt.name} is not locked to ${route.id}.`;
        break;
      }
    }
  } else {
    pointsOk = false;
    pointsDetail = 'No route points assigned yet.';
  }
  checks.push({
    id: 'points',
    label: 'Point Alignment & Detection',
    passed: pointsOk,
    detail: pointsDetail,
  });

  // 5. Block Ahead / Advance Section Authority
  let blockAheadOk = true;
  let blockAheadDetail = 'Track ahead clear for authorized movement.';
  let permittedAspect: SignalAspect = 'RED';

  if (route && lampOk && routeLocked && trackClear && pointsOk) {
    if (sig.type === 'SHUNT' || route.isShunt) {
      permittedAspect = 'SHUNT_PROCEED';
      blockAheadDetail = 'Yard siding clear for low-speed shunting (15 km/h).';
    } else if (sig.type === 'STARTER') {
      const advId = route.direction === 'DOWN' ? 'T_DN_DEP' : 'T_UP_APP';
      const advTc = interlocking.circuits.find((c) => c.id === advId);
      if (advTc?.occupiedBy) {
        blockAheadOk = false;
        blockAheadDetail = `Advance Block ${advTc.label} occupied by Train ${advTc.occupiedBy}.`;
      } else if (advTc?.blockedForMaintenance) {
        blockAheadOk = false;
        blockAheadDetail = `Advance Block ${advTc.label} has an active maintenance block.`;
      } else {
        const isLoopDeparture = sig.id === 'S4' || sig.id === 'S6';
        permittedAspect = isLoopDeparture ? 'YELLOW' : 'GREEN';
        blockAheadDetail = isLoopDeparture
          ? 'Turnout speed 30 km/h from loop line — Caution (Yellow) permitted.'
          : 'Advance block section free — Proceed (Green) permitted.';
      }
    } else if (sig.type === 'HOME') {
      const isLoopArrival = route.platform === 'PF-4' || route.platform === 'PF-1';
      if (isLoopArrival) {
        permittedAspect = 'YELLOW';
        blockAheadDetail = `Diverging turnout into ${route.platform} Loop — Caution (Yellow, 30 km/h) permitted.`;
      } else {
        const starterAheadId = route.platform === 'PF-3' ? 'S3' : 'S5';
        const starterAhead = interlocking.signals.find((s) => s.id === starterAheadId);
        if (starterAhead && starterAhead.aspect !== 'RED') {
          permittedAspect = 'GREEN';
          blockAheadDetail = `${starterAhead.name} ahead is cleared — Proceed (Green) permitted.`;
        } else if (interlocking.signallingSystem === 'MACL_4_ASPECT') {
          permittedAspect = 'DOUBLE_YELLOW';
          blockAheadDetail = `${starterAhead?.name || 'Starter'} ahead is at Danger (Red) — Attention (Double Yellow) permitted.`;
        } else {
          permittedAspect = 'YELLOW';
          blockAheadDetail = `Absolute Block rule (${starterAhead?.name || 'Starter'} at Red) — Caution (Yellow) permitted.`;
        }
      }
    }
  } else {
    blockAheadOk = false;
    blockAheadDetail = 'Waiting for route, track, and point safety conditions.';
  }

  checks.push({
    id: 'ahead',
    label: 'Next Signal / Block Section Authority',
    passed: blockAheadOk,
    detail: blockAheadDetail,
  });

  const canClear = checks.every((c) => c.passed);
  const firstFailed = checks.find((c) => !c.passed);

  return {
    checks,
    canClear,
    permittedAspect: canClear ? permittedAspect : 'RED',
    blockedReason: firstFailed ? firstFailed.detail : undefined,
  };
}

// Stage 1: Lock Route & Align/Detect Points (Signal stays at RED until explicitly cleared!)
export function applyRouteLockRequest(
  interlocking: InterlockingRoomState,
  routeId: string
): {
  interlocking: InterlockingRoomState;
  error?: string;
  cancelled?: boolean;
  signalId?: string;
  verificationSteps?: string[];
} {
  const route = KZJ_ROUTES.find((r) => r.id === routeId);
  if (!route) return { interlocking, error: 'Route definition not found.' };
  const sig = interlocking.signals.find((s) => s.id === route.signalId);
  if (!sig) return { interlocking, error: 'Associated signal not found.' };

  // Cancel if already locked or active on this route
  if (sig.lockedRouteId === route.id || sig.activeRouteId === route.id) {
    return {
      interlocking: {
        ...interlocking,
        signals: interlocking.signals.map((s) =>
          s.id === sig.id
            ? {
                ...s,
                aspect: 'RED',
                activeRouteId: null,
                lockedRouteId: null,
                callingOnActive: false,
                clearanceStatus: s.faulted ? 'FAULTED' : 'AT_DANGER',
              }
            : s
        ),
        circuits: interlocking.circuits.map((c) =>
          c.lockedRouteId === route.id ? { ...c, lockedRouteId: null } : c
        ),
        points: interlocking.points.map((p) =>
          p.lockedByRouteId === route.id ? { ...p, lockedByRouteId: null } : p
        ),
        lastInterlockEvent: `Route ${route.label} cancelled. Points unlocked and ${sig.name} at RED (Danger).`,
      },
      cancelled: true,
      signalId: sig.id,
    };
  }

  // If signal already has a different route locked, reject until cancelled
  if (sig.lockedRouteId && sig.lockedRouteId !== route.id) {
    const msg = `${sig.name} already has route ${sig.lockedRouteId} locked. Cancel that route before locking another.`;
    return {
      interlocking: { ...interlocking, lastInterlockEvent: `CONFLICT: ${msg}` },
      error: msg,
    };
  }

  for (const cid of route.trackCircuits) {
    const c = interlocking.circuits.find((x) => x.id === cid);
    if (c?.blockedForMaintenance) {
      const msg = `Unsafe route rejected: ${c.label} is unavailable (${c.blockReason || 'Maintenance Block'}).`;
      return {
        interlocking: {
          ...interlocking,
          safetyViolations: interlocking.safetyViolations + 1,
          safetyScore: Math.max(40, interlocking.safetyScore - 5),
          lastInterlockEvent: `INTERLOCK REJECTED: ${msg}`,
        },
        error: msg,
      };
    }
    if (c?.occupiedBy) {
      const msg = `Unsafe route rejected: Track section ${c.label} is occupied by Train ${c.occupiedBy}.`;
      return {
        interlocking: {
          ...interlocking,
          safetyViolations: interlocking.safetyViolations + 1,
          safetyScore: Math.max(40, interlocking.safetyScore - 5),
          lastInterlockEvent: `INTERLOCK REJECTED: ${msg}`,
        },
        error: msg,
      };
    }
    if (c?.lockedRouteId) {
      const msg = `Route conflict rejected: ${c.label} is already locked by another route.`;
      return {
        interlocking: {
          ...interlocking,
          safetyViolations: interlocking.safetyViolations + 1,
          safetyScore: Math.max(40, interlocking.safetyScore - 4),
          lastInterlockEvent: `INTERLOCK REJECTED: ${msg}`,
        },
        error: msg,
      };
    }
  }

  for (const [ptId] of Object.entries(route.requiredPoints)) {
    const pt = interlocking.points.find((p) => p.id === ptId);
    if (!pt) {
      const msg = `Point ${ptId} not found in station interlocking.`;
      return { interlocking, error: msg };
    }
    if (pt.faulted || pt.detectionVerified === false) {
      const msg = `Route rejected: ${pt.name} has a point detection failure. Dispatch S&T Maintenance before locking route.`;
      return {
        interlocking: {
          ...interlocking,
          lastInterlockEvent: `POINT FAULT: ${msg}`,
        },
        error: msg,
      };
    }
    if (pt.lockedByRouteId && pt.lockedByRouteId !== route.id) {
      const msg = `Point conflict rejected: ${pt.name} is locked by another active route.`;
      return {
        interlocking: {
          ...interlocking,
          safetyViolations: interlocking.safetyViolations + 1,
          safetyScore: Math.max(40, interlocking.safetyScore - 4),
          lastInterlockEvent: `INTERLOCK REJECTED: ${msg}`,
        },
        error: msg,
      };
    }
  }

  const verificationSteps = [
    `1. Track occupancy clear (${route.trackCircuits.join(', ')})`,
    '2. Zero conflicting routes or maintenance blocks',
    '3. Required railway points available & healthy',
    '4. Points aligned to target position',
    '5. Point detection verified & proved',
    `6. Route locked — Select ${sig.name} & Request Signal Clearance`,
  ];

  return {
    interlocking: {
      ...interlocking,
      points: interlocking.points.map((p) =>
        route.requiredPoints[p.id]
          ? {
              ...p,
              position: route.requiredPoints[p.id],
              lockedByRouteId: route.id,
              detectionVerified: true,
            }
          : p
      ),
      circuits: interlocking.circuits.map((c) =>
        route.trackCircuits.includes(c.id) ? { ...c, lockedRouteId: route.id } : c
      ),
      signals: interlocking.signals.map((s) =>
        s.id === sig.id
          ? {
              ...s,
              aspect: 'RED',
              activeRouteId: null,
              lockedRouteId: route.id,
              callingOnActive: false,
              clearanceStatus: s.faulted ? 'FAULTED' : 'ROUTE_LOCKED_AWAITING_CLEARANCE',
            }
          : s
      ),
      lastInterlockEvent: `Route locked: ${route.label}. Signal ${sig.name} remains at RED awaiting manual Signal Clearance.`,
    },
    signalId: sig.id,
    verificationSteps,
  };
}

// Stage 2: Manual Signal Clearance Request (Separate from Route Setting!)
export function applySignalClearanceRequest(
  interlocking: InterlockingRoomState,
  signalId: string
): {
  interlocking: InterlockingRoomState;
  error?: string;
  clearedAspect?: SignalAspect;
  verificationSteps?: string[];
} {
  const sig = interlocking.signals.find((s) => s.id === signalId);
  if (!sig) return { interlocking, error: 'Signal not found.' };

  const evalRes = evaluateSignalConditions(interlocking, signalId);
  if (!evalRes.canClear) {
    const msg = `Signal clearance rejected for ${sig.name}: ${evalRes.blockedReason}`;
    const isHardSafetyAttempt = Boolean(
      sig.lockedRouteId &&
        evalRes.checks.some((c) => (c.id === 'track' || c.id === 'points') && !c.passed)
    );
    return {
      interlocking: {
        ...interlocking,
        safetyViolations: isHardSafetyAttempt
          ? interlocking.safetyViolations + 1
          : interlocking.safetyViolations,
        safetyScore: isHardSafetyAttempt
          ? Math.max(40, interlocking.safetyScore - 3)
          : interlocking.safetyScore,
        lastInterlockEvent: `SIGNAL REJECTED: ${msg}`,
      },
      error: msg,
    };
  }

  const aspect = evalRes.permittedAspect;
  const routeId = sig.lockedRouteId!;

  // If a Starter signal cleared to GREEN on Main Line, upgrade an already-cleared Main Home Signal from DOUBLE_YELLOW/YELLOW to GREEN if applicable
  const updatedSignals = interlocking.signals.map((s) => {
    if (s.id === sig.id) {
      return {
        ...s,
        aspect,
        activeRouteId: routeId,
        callingOnActive: false,
        clearanceStatus: 'CLEARED' as const,
      };
    }
    return s;
  });

  const verificationSteps = evalRes.checks.map(
    (c, idx) => `${idx + 1}. ${c.label}: ${c.detail}`
  );
  verificationSteps.push(`6. Interlocking authorized ${sig.name} → ${aspect}`);

  return {
    interlocking: {
      ...interlocking,
      signals: updatedSignals,
      lastInterlockEvent: `Signal Cleared: ${sig.name} now displaying ${aspect.replace(/_/g, ' ')} for locked route ${routeId}.`,
    },
    clearedAspect: aspect,
    verificationSteps,
  };
}

export function applySignalDangerSet(
  interlocking: InterlockingRoomState,
  signalId: string
): { interlocking: InterlockingRoomState; error?: string } {
  const sig = interlocking.signals.find((s) => s.id === signalId);
  if (!sig) return { interlocking, error: 'Signal not found.' };
  return {
    interlocking: {
      ...interlocking,
      signals: interlocking.signals.map((s) =>
        s.id === signalId
          ? {
              ...s,
              aspect: 'RED',
              activeRouteId: null,
              callingOnActive: false,
              clearanceStatus: s.faulted
                ? 'FAULTED'
                : s.lockedRouteId
                ? 'ROUTE_LOCKED_AWAITING_CLEARANCE'
                : 'AT_DANGER',
            }
          : s
      ),
      lastInterlockEvent: `${sig.name} returned to RED (Danger).`,
    },
  };
}

export function applyCancelRoute(
  interlocking: InterlockingRoomState,
  routeId: string
): { interlocking: InterlockingRoomState; error?: string } {
  const route = KZJ_ROUTES.find((r) => r.id === routeId);
  if (!route) return { interlocking, error: 'Route not found.' };
  return {
    interlocking: {
      ...interlocking,
      signals: interlocking.signals.map((s) =>
        s.id === route.signalId
          ? {
              ...s,
              aspect: 'RED',
              activeRouteId: null,
              lockedRouteId: null,
              callingOnActive: false,
              clearanceStatus: s.faulted ? 'FAULTED' : 'AT_DANGER',
            }
          : s
      ),
      circuits: interlocking.circuits.map((c) =>
        c.lockedRouteId === route.id ? { ...c, lockedRouteId: null } : c
      ),
      points: interlocking.points.map((p) =>
        p.lockedByRouteId === route.id ? { ...p, lockedByRouteId: null } : p
      ),
      lastInterlockEvent: `Route ${route.label} cancelled. Track circuits & points unlocked.`,
    },
  };
}

// Legacy alias kept for convenience if any caller invokes single-call route lock
export const applyInterlockingRouteSet = applyRouteLockRequest;

const FRIENDLY_CIRCUIT_NAMES: Record<string, string> = {
  T_UP_APP: 'West Exit Track',
  T_DN_APP: 'West Arrival Track',
  T_THROAT_NW: 'West Track Switch Area (Line 1)',
  T_THROAT_W: 'West Track Switch Area (Line 2)',
  T_PF1: 'Platform 1',
  T_PF2: 'Platform 2',
  T_PF3: 'Platform 3',
  T_PF4: 'Platform 4',
  T_THROAT_NE: 'East Track Switch Area (Line 1)',
  T_THROAT_E: 'East Track Switch Area (Line 2)',
  T_UP_DEP: 'East Arrival Track',
  T_DN_DEP: 'East Exit Track',
};

export function getFriendlyCircuitName(circuitId: string, fallback?: string): string {
  return FRIENDLY_CIRCUIT_NAMES[circuitId] || fallback || circuitId;
}

// One-Click Relaxing Station Master Signal Authorization:
// Automatically checks track availability, aligns track direction, prepares path, and clears signal if safe.
export function applyOneClickSignal(
  interlocking: InterlockingRoomState,
  routeId: string,
  operatingMode: OperatingMode = 'BEGINNER'
): {
  interlocking: InterlockingRoomState;
  error?: string;
  signalId?: string;
  clearedAspect?: SignalAspect;
  alreadyCleared?: boolean;
  verificationSteps?: string[];
  faultedPointId?: string;
  faultedSignalId?: string;
} {
  const route = KZJ_ROUTES.find((r) => r.id === routeId);
  if (!route) return { interlocking, error: 'Train path not found.' };
  let working = interlocking;
  const sig = working.signals.find((s) => s.id === route.signalId);
  if (!sig) return { interlocking, error: 'Signal not found.' };

  if (sig.activeRouteId === route.id && sig.aspect !== 'RED') {
    return {
      interlocking: working,
      signalId: sig.id,
      clearedAspect: sig.aspect,
      alreadyCleared: true,
      verificationSteps: [
        'Track is free and train path is ready.',
        `Signal is already ${sig.aspect.replace(/_/g, ' ')} for this train.`,
      ],
    };
  }

  // If this signal had an un-cleared pending lock for another route, clear it smoothly first
  if (sig.lockedRouteId && sig.lockedRouteId !== route.id && sig.aspect === 'RED') {
    working = applyCancelRoute(working, sig.lockedRouteId).interlocking;
  }

  // Friendly safety pre-checks (no harsh safety score penalties in Beginner Mode)
  if (sig.faulted) {
    const sigName = sig.beginnerLabel || sig.name;
    return {
      interlocking: working,
      signalId: sig.id,
      faultedSignalId: sig.id,
      error:
        operatingMode === 'BEGINNER'
          ? `${sigName} has a lamp fault right now. Click "Fix Signal" or "Allow Slow Entry" to guide the train in safely.`
          : `Signal fault active on ${sig.name}: ${sig.faultReason || 'Lamp/Relay fault'}.`,
    };
  }

  for (const [ptId] of Object.entries(route.requiredPoints)) {
    const pt = working.points.find((p) => p.id === ptId);
    if (!pt) continue;
    if (pt.faulted || pt.detectionVerified === false) {
      return {
        interlocking: working,
        signalId: sig.id,
        faultedPointId: pt.id,
        error:
          operatingMode === 'BEGINNER'
            ? `${pt.beginnerLabel || pt.name} needs a quick repair before trains can use this path. Click "Fix Track Switch" to repair it.`
            : `Point detection failure on ${pt.name}. Dispatch S&T Maintenance before locking route.`,
      };
    }
    if (pt.lockedByRouteId && pt.lockedByRouteId !== route.id) {
      return {
        interlocking: working,
        signalId: sig.id,
        error:
          operatingMode === 'BEGINNER'
            ? `Another train is currently using the track switch ahead. Wait a moment for it to pass and try again.`
            : `Point conflict: ${pt.name} is locked by route ${pt.lockedByRouteId}.`,
      };
    }
  }

  for (const cid of route.trackCircuits) {
    const c = working.circuits.find((x) => x.id === cid);
    if (!c) continue;
    const friendlyTrack = getFriendlyCircuitName(c.id, c.label);
    if (c.blockedForMaintenance) {
      return {
        interlocking: working,
        signalId: sig.id,
        error:
          operatingMode === 'BEGINNER'
            ? `${friendlyTrack} is closed for track maintenance. Pick another free platform or clear the track block.`
            : `Route rejected: ${c.label} is blocked for maintenance (${c.blockReason || 'Maintenance'}).`,
      };
    }
    if (c.occupiedBy) {
      const altTip =
        route.platform === 'PF-3'
          ? ' Try assigning Platform 4 (Loop) or wait until Platform 3 is free.'
          : route.platform === 'PF-2'
          ? ' Try assigning Platform 1 (Loop) or wait until Platform 2 is free.'
          : route.platform
          ? ' Wait a moment or pick another free platform.'
          : ' Wait a few seconds for the train ahead to clear the exit track.';
      return {
        interlocking: working,
        signalId: sig.id,
        error:
          operatingMode === 'BEGINNER'
            ? `${friendlyTrack} is currently in use by Train ${c.occupiedBy}.${altTip}`
            : `Track occupied: ${c.label} is occupied by Train ${c.occupiedBy}.`,
      };
    }
    if (c.lockedRouteId && c.lockedRouteId !== route.id) {
      return {
        interlocking: working,
        signalId: sig.id,
        error:
          operatingMode === 'BEGINNER'
            ? `${friendlyTrack} is already reserved for another train. Wait a moment for that movement to finish.`
            : `Route conflict: ${c.label} is already locked by ${c.lockedRouteId}.`,
      };
    }
  }

  // Run Stage 1 (Set Path & Align Points) + Stage 2 (Clear Signal) seamlessly
  const lockRes = applyRouteLockRequest(working, route.id);
  if (lockRes.error) {
    return { interlocking: working, error: lockRes.error, signalId: sig.id };
  }

  const clearRes = applySignalClearanceRequest(lockRes.interlocking, sig.id);
  if (clearRes.error) {
    // Roll back pending lock if clearance fails so player never gets stuck with an orphaned lock
    const rolledBack = applyCancelRoute(lockRes.interlocking, route.id).interlocking;
    return { interlocking: rolledBack, error: clearRes.error, signalId: sig.id };
  }

  const friendlySteps =
    operatingMode === 'BEGINNER'
      ? [
          'Track checked and free',
          'Track direction aligned safely',
          `Train path ready (${route.beginnerLabel || route.label})`,
          `Signal cleared to ${clearRes.clearedAspect?.replace(/_/g, ' ')}`,
        ]
      : clearRes.verificationSteps;

  const friendlyEvent =
    operatingMode === 'BEGINNER'
      ? `${sig.beginnerLabel || sig.name} cleared (${clearRes.clearedAspect?.replace(/_/g, ' ')}) — ${route.beginnerLabel || route.label}.`
      : clearRes.interlocking.lastInterlockEvent;

  return {
    interlocking: {
      ...clearRes.interlocking,
      lastInterlockEvent: friendlyEvent,
    },
    signalId: sig.id,
    clearedAspect: clearRes.clearedAspect,
    verificationSteps: friendlySteps,
  };
}

export function applyCallingOnAuthorization(
  interlocking: InterlockingRoomState,
  routeId: string
): { interlocking: InterlockingRoomState; error?: string } {
  const route = KZJ_ROUTES.find((r) => r.id === routeId);
  if (!route) return { interlocking, error: 'Route not found.' };
  const sig = interlocking.signals.find((s) => s.id === route.signalId);
  if (!sig || sig.type !== 'HOME') {
    return {
      interlocking,
      error: 'Calling-On subsidiary signal can only be authorized on Home Entry signals (S-1 / S-2).',
    };
  }

  for (const [ptId] of Object.entries(route.requiredPoints)) {
    const pt = interlocking.points.find((p) => p.id === ptId);
    if (pt?.faulted || pt?.detectionVerified === false) {
      return {
        interlocking,
        error: `Cannot authorize Calling-On: ${pt.name} has an active point detection fault.`,
      };
    }
  }

  for (const cid of route.trackCircuits) {
    const c = interlocking.circuits.find((x) => x.id === cid);
    if (c?.blockedForMaintenance) {
      return {
        interlocking,
        error: `Cannot authorize Calling-On: ${c.label} has an active Maintenance Block.`,
      };
    }
    if (c?.lockedRouteId && c.lockedRouteId !== route.id) {
      return {
        interlocking,
        error: `Cannot authorize Calling-On: Conflicting route locked over ${c.label}.`,
      };
    }
  }

  return {
    interlocking: {
      ...interlocking,
      points: interlocking.points.map((p) =>
        route.requiredPoints[p.id]
          ? {
              ...p,
              position: route.requiredPoints[p.id],
              lockedByRouteId: route.id,
              detectionVerified: true,
            }
          : p
      ),
      circuits: interlocking.circuits.map((c) =>
        route.trackCircuits.includes(c.id) ? { ...c, lockedRouteId: route.id } : c
      ),
      signals: interlocking.signals.map((s) =>
        s.id === sig.id
          ? {
              ...s,
              aspect: 'CALLING_ON',
              activeRouteId: route.id,
              lockedRouteId: route.id,
              callingOnActive: true,
              clearanceStatus: 'CLEARED',
            }
          : s
      ),
      lastInterlockEvent: `Calling-On Subsidiary Signal (15 km/h Caution) authorized on ${sig.name} for ${route.platform || 'Main'}.`,
    },
  };
}

export function repairSignalFault(
  interlocking: InterlockingRoomState,
  signalId: string
): InterlockingRoomState {
  return {
    ...interlocking,
    signals: interlocking.signals.map((s) =>
      s.id === signalId
        ? {
            ...s,
            faulted: false,
            faultReason: undefined,
            clearanceStatus: s.lockedRouteId ? 'ROUTE_LOCKED_AWAITING_CLEARANCE' : 'AT_DANGER',
          }
        : s
    ),
    lastInterlockEvent: `S&T Maintenance cleared lamp/relay fault on ${signalId}. Normal interlocking restored.`,
  };
}

export function toggleCircuitMaintenanceBlock(
  interlocking: InterlockingRoomState,
  circuitId: string,
  reason = 'Station Yard Track Inspection'
): { interlocking: InterlockingRoomState; error?: string } {
  const c = interlocking.circuits.find((x) => x.id === circuitId);
  if (!c) return { interlocking, error: 'Track circuit not found.' };
  if (!c.blockedForMaintenance && c.occupiedBy) {
    return {
      interlocking,
      error: `Cannot block ${c.label} while occupied by Train ${c.occupiedBy}.`,
    };
  }
  const nextBlocked = !c.blockedForMaintenance;
  return {
    interlocking: {
      ...interlocking,
      circuits: interlocking.circuits.map((x) =>
        x.id === circuitId
          ? { ...x, blockedForMaintenance: nextBlocked, blockReason: nextBlocked ? reason : undefined }
          : x
      ),
      lastInterlockEvent: nextBlocked
        ? `Maintenance Block placed on ${c.label}: ${reason}.`
        : `Maintenance Block cancelled on ${c.label}. Track open for traffic.`,
    },
  };
}

export function computeDispatchAdvice(
  interlocking: InterlockingRoomState,
  approachingTrains: WorldTrainState[],
  stationKm: number,
  operatingMode: OperatingMode = 'BEGINNER'
): DispatchAdvice[] {
  const advice: DispatchAdvice[] = [];

  const faultedPt = interlocking.points.find((p) => p.faulted || p.detectionVerified === false);
  if (faultedPt) {
    advice.push({
      id: 'adv-pt-fault',
      severity: 'URGENT',
      title:
        operatingMode === 'BEGINNER'
          ? `Track Switch Needs Repair (${faultedPt.beginnerLabel || faultedPt.name})`
          : `Point Detection Failure on ${faultedPt.name}`,
      explanation:
        operatingMode === 'BEGINNER'
          ? 'Trains cannot cross this switch until maintenance fixes it.'
          : faultedPt.faultReason ||
            'Mechanical point detection is lost. Routes using this point cannot lock.',
      suggestedAction:
        operatingMode === 'BEGINNER'
          ? 'Open Track Direction or Incidents and click Fix Track Switch.'
          : 'Open Point Control or Incidents to dispatch S&T repair immediately.',
    });
  }

  const faultedSig = interlocking.signals.find((s) => s.faulted);
  if (faultedSig) {
    advice.push({
      id: 'adv-fault',
      severity: 'URGENT',
      title:
        operatingMode === 'BEGINNER'
          ? `Signal Repair Needed (${faultedSig.beginnerLabel || faultedSig.name})`
          : `Signal Fault on ${faultedSig.name}`,
      explanation:
        operatingMode === 'BEGINNER'
          ? 'This signal lamp has a fault. You can repair it in one click or allow slow 15 km/h entry.'
          : faultedSig.faultReason ||
            'Main signal aspect cannot clear until repaired by S&T staff.',
      suggestedAction:
        operatingMode === 'BEGINNER'
          ? 'Click Fix Signal on the diagram or Incidents tab.'
          : 'Select Signal to dispatch S&T repair or authorize Calling-On (15 km/h).',
    });
  }

  if (operatingMode === 'ADVANCED') {
    const lockedNotCleared = interlocking.signals.find(
      (s) => s.lockedRouteId && s.aspect === 'RED' && !s.faulted
    );
    if (lockedNotCleared) {
      advice.push({
        id: `adv-clear-${lockedNotCleared.id}`,
        severity: 'INFO',
        title: `Route Locked — Clear ${lockedNotCleared.name}`,
        explanation: `Path ${lockedNotCleared.lockedRouteId} is aligned and locked, but signal is still at Danger (Red).`,
        suggestedAction: `Select ${lockedNotCleared.name} and click Request Signal Clearance.`,
      });
    }
  }

  const waitingHome = approachingTrains.filter(
    (t) =>
      t.status === 'SIGNAL_WAIT' &&
      Math.abs(t.distanceKm - stationKm) < 2.2 &&
      Math.abs(t.distanceKm - stationKm) > 0.25
  );
  if (waitingHome.length > 0) {
    const tr = waitingHome[0];
    const isDown = tr.direction === 'DOWN';
    const mainPf = isDown ? 'T_PF3' : 'T_PF2';
    const mainFree =
      !interlocking.circuits.find((c) => c.id === mainPf)?.occupiedBy &&
      !interlocking.circuits.find((c) => c.id === mainPf)?.blockedForMaintenance;
    const altPf = mainFree
      ? isDown
        ? 'Platform 3'
        : 'Platform 2'
      : isDown
      ? 'Platform 4'
      : 'Platform 1';

    advice.push({
      id: `adv-wait-${tr.id}`,
      severity: 'WARNING',
      title:
        operatingMode === 'BEGINNER'
          ? `${tr.trainNumber} waiting at ${isDown ? 'West Home Signal' : 'East Home Signal'}`
          : `Train ${tr.trainNumber} waiting at ${isDown ? 'West Home Signal' : 'East Home Signal'}`,
      explanation:
        operatingMode === 'BEGINNER'
          ? `${tr.name} is ready to enter ${altPf}.`
          : `${tr.name} (${tr.category}) is stopped at Red Home Signal.`,
      suggestedAction:
        operatingMode === 'BEGINNER'
          ? `Select ${tr.trainNumber} and click Give Entry Signal.`
          : `Select ${tr.trainNumber}, lock route to ${altPf}, then clear Home Signal.`,
    });
  }

  const dnApproaching = approachingTrains
    .filter((t) => t.direction === 'DOWN' && t.distanceKm <= stationKm + 0.2)
    .sort((a, b) => b.distanceKm - a.distanceKm);
  if (dnApproaching.length >= 2) {
    const lead = dnApproaching[0];
    const behind = dnApproaching[1];
    if (lead.priority >= 4 && behind.priority <= 2) {
      advice.push({
        id: 'adv-overtake',
        severity: 'INFO',
        title:
          operatingMode === 'BEGINNER'
            ? `Fast Train Behind: Let ${behind.trainNumber} pass ${lead.trainNumber}`
            : `Overtake Opportunity: ${behind.trainNumber} behind ${lead.trainNumber}`,
        explanation: `${lead.name} is slower than ${behind.name} behind it.`,
        suggestedAction:
          operatingMode === 'BEGINNER'
            ? `Receive ${lead.trainNumber} on Platform 4 (Loop), then welcome ${behind.trainNumber} on Platform 3 (Main).`
            : `Route ${lead.trainNumber} to Platform 4 (Loop), clear signal, then route ${behind.trainNumber} to Platform 3 (Main).`,
      });
    }
  }

  const readyToDepart = interlocking.trains.find(
    (t) =>
      (t.status === 'HALTED' || t.status === 'LOOP_OVERTAKE' || t.status === 'WAITING_SIGNAL') &&
      t.guardReady
  );
  if (readyToDepart) {
    const pfReadable = readyToDepart.assignedPlatform.replace('PF-', 'Platform ');
    advice.push({
      id: `adv-dep-${readyToDepart.id}`,
      severity: 'INFO',
      title: `${readyToDepart.trainNumber} ready to leave ${pfReadable}`,
      explanation:
        operatingMode === 'BEGINNER'
          ? 'Passengers have boarded and the Guard gave the OK.'
          : 'Boarding & Guard brake continuity verified.',
      suggestedAction:
        operatingMode === 'BEGINNER'
          ? `Select ${readyToDepart.trainNumber} and click Send Train.`
          : `Lock departure route from ${readyToDepart.assignedPlatform} and clear its Starter Signal.`,
    });
  }

  if (advice.length === 0) {
    advice.push({
      id: 'adv-nominal',
      severity: 'INFO',
      title:
        operatingMode === 'BEGINNER'
          ? 'Everything Running Smoothly'
          : 'Station Interlocking Nominal',
      explanation:
        operatingMode === 'BEGINNER'
          ? 'All tracks are clear and trains are arriving safely on schedule.'
          : 'Track circuits clear. Incoming AI traffic running safely on schedule.',
    });
  }

  return advice.slice(0, 3);
}

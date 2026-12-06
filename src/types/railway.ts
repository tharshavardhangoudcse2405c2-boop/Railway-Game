export type CareerRole =
  | 'LOCO_PILOT'
  | 'ASSISTANT_LOCO_PILOT'
  | 'GUARD'
  | 'STATION_MASTER'
  | 'CONTROL_ROOM';

export type GameMode =
  | 'CAREER'
  | 'FREE_DRIVE'
  | 'STATION_MASTER'
  | 'CONTROL_ROOM'
  | 'TIMETABLE'
  | 'SCENARIO'
  | 'FREIGHT'
  | 'TRAINING';

export type SignalAspect = 'RED' | 'YELLOW' | 'DOUBLE_YELLOW' | 'GREEN';

export type WeatherMode =
  | 'CLEAR'
  | 'LIGHT_RAIN'
  | 'MONSOON'
  | 'THUNDERSTORM'
  | 'FOG'
  | 'MIST'
  | 'SUMMER_HEAT';

export type TimeOfDay = 'DAWN' | 'MORNING' | 'DAY' | 'GOLDEN' | 'NIGHT' | 'MIDNIGHT';

export type CameraMode =
  | 'CAB'
  | 'ALP_SEAT'
  | 'FRONT_LOCO'
  | 'REAR_LOCO'
  | 'CHASE'
  | 'TRACKSIDE'
  | 'FREE_CAM'
  | 'COACH_INTERIOR'
  | 'STATION_PLATFORM'
  | 'ROOF_INSPECT'
  | 'GUARD_VAN';

export type StationMasterDifficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export type GraphicsPreset = 'ULTRA' | 'HIGH' | 'MOBILE';

export type LocoDriveType = 'ELECTRIC' | 'DIESEL' | 'EMU';

export type TrackLane = 'DOWN_MAIN' | 'DOWN_LOOP' | 'UP_MAIN' | 'UP_LOOP' | 'SINGLE_LINE';

export type CoachCategory =
  | 'LHB_EOG'
  | 'LHB_AC1'
  | 'LHB_AC2'
  | 'LHB_AC3'
  | 'LHB_SL'
  | 'LHB_GS'
  | 'LHB_PANTRY'
  | 'LHB_CHAIR'
  | 'VB_CC'
  | 'VB_EC'
  | 'ICF_SL'
  | 'ICF_GS'
  | 'MEMU_COACH'
  | 'BOXN_COAL'
  | 'GUARD_SLR';

export interface CoachSpec {
  id: CoachCategory;
  code: string;
  name: string;
  family: 'LHB' | 'ICF' | 'EMU' | 'FREIGHT';
  weightTons: number;
  lengthMeters: number;
  capacity: number;
  primaryColor: string;
  stripeColor: string;
  roofColor: string;
  description: string;
  amenities: string[];
}

export interface LocomotiveSpec {
  id: string;
  name: string;
  classification: string;
  shed: string;
  driveType: LocoDriveType;
  powerHP: number;
  powerKW: number;
  maxTractiveEffortKN: number;
  maxSpeedKmh: number;
  weightTons: number;
  wheelArrangement: string;
  lengthMeters: number;
  liveryName: string;
  bodyColor: string;
  stripeColor: string;
  roofColor: string;
  cabGlassTint: string;
  description: string;
  isTwinUnit?: boolean;
}

export interface StationStop {
  code: string;
  name: string;
  hindiName: string;
  km: number;
  platforms: number;
  isJunction?: boolean;
  hasLoopLine?: boolean;
  haltMinutes: number;
  scheduledArrival?: string;
  scheduledDeparture?: string;
  speedLimitKmh: number;
  elevationM: number;
}

export interface TrackFeature {
  kmStart: number;
  kmEnd: number;
  type: 'BRIDGE' | 'TUNNEL' | 'LEVEL_CROSSING' | 'CURVE' | 'GRADIENT' | 'YARD' | 'SINGLE_LINE' | 'MAINTENANCE_BLOCK';
  label: string;
  gradientPerMille?: number;
  speedRestrictionKmh?: number;
}

export interface RouteData {
  id: string;
  name: string;
  zone: string;
  division: string;
  totalKm: number;
  electrified: boolean;
  trackType: 'Double Broad Gauge (1676 mm)' | 'Quadruple Suburban Broad Gauge' | 'Mixed Single & Double Broad Gauge';
  maxSectionSpeedKmh: number;
  terrain: 'DECCAN_PLATEAU' | 'COASTAL_RIVER' | 'WESTERN_GHATS' | 'GANGETIC_PLAINS' | 'ARAVALLI_PLAINS';
  description: string;
  stations: StationStop[];
  features: TrackFeature[];
}

export interface TrainScheduleStop {
  stationCode: string;
  stationName: string;
  km: number;
  arrivalTime: string;
  departureTime: string;
  haltMin: number;
}

export interface TrainService {
  number: string;
  name: string;
  category:
    | 'Vande Bharat'
    | 'Rajdhani'
    | 'Shatabdi'
    | 'Superfast'
    | 'Mail/Express'
    | 'Passenger'
    | 'MEMU'
    | 'Freight';
  priority: 1 | 2 | 3 | 4 | 5; // 1 = Highest (Rajdhani/VB), 5 = Freight
  originCode: string;
  destinationCode: string;
  routeId: string;
  defaultLocoId: string;
  maxPermittedSpeedKmh: number;
  composition: CoachCategory[];
  departureTime: string;
  summary: string;
  timetable: TrainScheduleStop[];
}

export interface ScenarioDef {
  id: string;
  title: string;
  mode: GameMode;
  role: CareerRole;
  trainNumber: string;
  locoId: string;
  routeId: string;
  startKm: number;
  targetKm: number;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  difficulty: 'Trainee' | 'Standard' | 'Senior' | 'Master';
  stationTierId?: string;
  briefing: string;
  objectives: string[];
}

export interface DepartureProcedureState {
  atStationCode: string | null;
  atStationName: string | null;
  scheduledHaltSec: number;
  elapsedHaltSec: number;
  boardingComplete: boolean;
  brakeContinuityConfirmed: boolean;
  guardSignal: 'RED_FLAG' | 'GREEN_FLAG' | 'GREEN_LAMP' | 'NONE';
  guardReady: boolean;
  routeVerified: boolean;
  departureSignalCleared: boolean;
}

export interface PhysicsState {
  distanceKm: number;
  speedKmh: number;
  speedMs: number;
  throttleNotch: number;
  reverser: -1 | 0 | 1;
  a9Brake: number;
  sa9Brake: number;
  emergencyBrake: boolean;
  pantographUp: boolean;
  vcbClosed: boolean;
  dieselEngineRunning: boolean;
  headlightMode: 'OFF' | 'DIM' | 'BRIGHT';
  wiperActive: boolean;
  sanderActive: boolean;
  hornActive: boolean;
  tractiveEffortKN: number;
  brakingEffortKN: number;
  gradientPerMille: number;
  bpPressure: number;
  fpPressure: number;
  bcPressure: number;
  oheVoltageKV: number;
  motorAmps: number;
  wheelSlip: boolean;
  vcdTimerSec: number;
  vcdWarning: boolean;
  permittedSpeedKmh: number;
  nextSignalAspect: SignalAspect;
  nextSignalDistanceM: number;
  nextSignalName: string;
  spadCount: number;
  overspeedSeconds: number;
  comfortScore: number;
  doorsOpen: boolean;
  stationHaltedAtCode: string | null;
  boardingProgress: number;
  activeLane: TrackLane;
  departure: DepartureProcedureState;
}

export type RadioChannel =
  | 'CH-1 Cab-Guard'
  | 'CH-2 Station Master'
  | 'CH-3 Section Control'
  | 'CH-9 Emergency';

export interface RadioMessage {
  id: string;
  timestamp: string;
  channel: RadioChannel;
  sender: string;
  role: CareerRole | 'AI_SYSTEM';
  text: string;
  priority: 'NORMAL' | 'URGENT';
}

export interface WorldTrainState {
  id: string;
  trainNumber: string;
  name: string;
  category: TrainService['category'];
  priority: 1 | 2 | 3 | 4 | 5;
  locoId: string;
  routeId: string;
  direction: 'DOWN' | 'UP';
  distanceKm: number;
  speedKmh: number;
  targetSpeedKmh: number;
  maxSpeedKmh: number;
  lane: TrackLane;
  lengthMeters: number;
  status: 'RUNNING' | 'LOOP_HOLD_OVERTAKE' | 'CROSSING_HOLD' | 'STATION_HALT' | 'SIGNAL_WAIT' | 'DIVERTED';
  delayMin: number;
  nextStationCode: string;
  assignedPlatform: string;
  currentAspect: SignalAspect;
  haltRemainingSec: number;
  isPlayerTrain?: boolean;
  overtakenBy?: string;
}

export interface MaintenanceBlock {
  id: string;
  routeId: string;
  kmStart: number;
  kmEnd: number;
  affectedLane: 'DOWN_MAIN' | 'UP_MAIN';
  reason: string;
  speedLimitKmh: number;
  active: boolean;
}

export interface TrackCircuit {
  id: string;
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  occupiedBy: string | null;
  lockedRouteId: string | null;
}

export interface InterlockingPoint {
  id: string;
  name: string;
  x: number;
  y: number;
  position: 'NORMAL' | 'REVERSE';
  lockedByRouteId: string | null;
  dependentTrackId: string;
}

export interface InterlockingSignal {
  id: string;
  name: string;
  type: 'HOME' | 'STARTER' | 'ADV_STARTER' | 'DISTANT' | 'SHUNT';
  x: number;
  y: number;
  direction: 'RIGHT' | 'LEFT';
  aspect: SignalAspect;
  activeRouteId: string | null;
}

export interface InterlockingRoute {
  id: string;
  label: string;
  signalId: string;
  targetAspect: SignalAspect;
  requiredPoints: Record<string, 'NORMAL' | 'REVERSE'>;
  trackCircuits: string[];
  platform?: string;
}

export interface StationTier {
  id: string;
  tierLevel: 1 | 2 | 3 | 4 | 5;
  tierName: string;
  stationCode: string;
  stationName: string;
  km: number;
  platforms: number;
  description: string;
  trafficDensityLabel: string;
  requiredXp: number;
}

export interface StationTrafficTrain {
  id: string;
  trainNumber: string;
  name: string;
  category: string;
  trackCircuitId: string;
  direction: 'DOWN' | 'UP';
  speedKmh: number;
  status: 'APPROACHING' | 'HALTED' | 'CLEARED' | 'DEPARTING' | 'LOOP_OVERTAKE';
  assignedPlatform: string;
  delayMin: number;
  distanceKm: number;
  priority: number;
  isPlayerTrain?: boolean;
}

export interface InterlockingRoomState {
  stationCode: string;
  stationName: string;
  divisionCode: string;
  tierLevel: number;
  circuits: TrackCircuit[];
  points: InterlockingPoint[];
  signals: InterlockingSignal[];
  trains: StationTrafficTrain[];
  lastInterlockEvent: string;
}

export interface CareerProfile {
  callsign: string;
  rank: string;
  smRank: string;
  xp: number;
  kmDriven: number;
  stationsManaged: number;
  overtakesManaged: number;
  perfectStops: number;
  spadIncidents: number;
  completedScenarios: string[];
}

export type CareerRole = 'STATION_MASTER';

export type StaffVoiceRole =
  | 'STATION_MASTER'
  | 'CONTROL_ROOM'
  | 'ADJACENT_SM'
  | 'LOCO_PILOT'
  | 'ASSISTANT_LOCO_PILOT'
  | 'GUARD'
  | 'MAINTENANCE'
  | 'AI_SYSTEM';

export type GameMode =
  | 'CAREER'
  | 'FREE_OPERATIONS'
  | 'TIMETABLE'
  | 'SCENARIO'
  | 'TRAINING';

export type SignalAspect =
  | 'RED'
  | 'YELLOW'
  | 'DOUBLE_YELLOW'
  | 'GREEN'
  | 'CALLING_ON'
  | 'SHUNT_PROCEED';

export type SignallingSystemType = 'MACL_4_ASPECT' | 'ABSOLUTE_BLOCK';

export type OperatingMode = 'BEGINNER' | 'ADVANCED';

export type WeatherMode =
  | 'CLEAR'
  | 'LIGHT_RAIN'
  | 'MONSOON'
  | 'THUNDERSTORM'
  | 'FOG'
  | 'MIST'
  | 'SUMMER_HEAT';

export type TimeOfDay = 'DAWN' | 'MORNING' | 'DAY' | 'GOLDEN' | 'NIGHT' | 'MIDNIGHT';

export type StationCameraView = 'DESK' | 'WINDOW' | 'PLATFORM' | 'SIGNAL_YARD';

export type StationMasterDifficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export type GraphicsPreset = 'ULTRA' | 'HIGH' | 'MOBILE';

export type LocoDriveType = 'ELECTRIC' | 'DIESEL' | 'EMU';

export type TrackLane = 'DOWN_MAIN' | 'DOWN_LOOP' | 'UP_MAIN' | 'UP_LOOP' | 'SINGLE_LINE';

export type ControlRoomSection =
  | 'LIVE_OPERATIONS'
  | 'LIVE_DIAGRAM'
  | 'SIGNAL_CONTROL'
  | 'POINT_CONTROL'
  | 'TRAIN_MANAGEMENT'
  | 'PLATFORM_MANAGEMENT'
  | 'TIMETABLE'
  | 'WALKIE_TALKIE'
  | 'INCIDENTS'
  | 'REPORTS';

export type CoachCategory =
  | 'LHB_EOG'
  | 'LHB_AC1'
  | 'LHB_AC2'
  | 'LHB_AC3'
  | 'LHB_SL'
  | 'LHB_GS'
  | 'LHB_PANTRY'
  | 'LHB_PARCEL'
  | 'LHB_CHAIR'
  | 'VB_CC'
  | 'VB_EC'
  | 'ICF_SL'
  | 'ICF_GS'
  | 'MEMU_COACH'
  | 'DEMU_COACH'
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
  dynamicBrakeType?: 'REGENERATIVE' | 'RHEOSTATIC' | 'NONE';
  soundProfile?:
    | 'IGBT_3PHASE'
    | 'TAP_CHANGER'
    | 'ALCO_DIESEL'
    | 'EMD_DIESEL'
    | 'GE_DIESEL'
    | 'EMU_3PHASE'
    | 'DEMU_DIESEL';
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
  type:
    | 'BRIDGE'
    | 'TUNNEL'
    | 'LEVEL_CROSSING'
    | 'CURVE'
    | 'GRADIENT'
    | 'YARD'
    | 'SINGLE_LINE'
    | 'MAINTENANCE_BLOCK';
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
  trackType:
    | 'Double Broad Gauge (1676 mm)'
    | 'Quadruple Suburban Broad Gauge'
    | 'Mixed Single & Double Broad Gauge';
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
    | 'DEMU'
    | 'Freight';
  priority: 1 | 2 | 3 | 4 | 5;
  originCode: string;
  destinationCode: string;
  routeId: string;
  defaultLocoId: string;
  maxPermittedSpeedKmh: number;
  composition: CoachCategory[];
  departureTime: string;
  summary: string;
  isVerifiedRealData?: boolean;
  timetable: TrainScheduleStop[];
}

export interface ScenarioDef {
  id: string;
  title: string;
  mode: GameMode;
  routeId: string;
  stationTierId: string;
  weather: WeatherMode;
  timeOfDay: TimeOfDay;
  signallingSystem: SignallingSystemType;
  difficulty: 'Trainee' | 'Standard' | 'Senior' | 'Master';
  briefing: string;
  objectives: string[];
  targetTrainsHandled: number;
  targetOvertakes: number;
  initialFaultSignalId?: string;
  initialFaultPointId?: string;
  initialBlockedCircuitId?: string;
}

export type RadioChannel =
  | 'CH-1 Platform-Guard'
  | 'CH-2 Loco Pilot VHF'
  | 'CH-3 Section Control'
  | 'CH-9 Emergency';

export interface RadioMessage {
  id: string;
  timestamp: string;
  channel: RadioChannel;
  sender: string;
  role: StaffVoiceRole;
  text: string;
  priority: 'NORMAL' | 'URGENT';
  trainNumber?: string;
  trainName?: string;
  callerIdentity?: string;
  locationLabel?: string;
  directionLabel?: 'DOWN' | 'UP';
  purpose?: string;
  voiceSeed?: number;
}

export interface IncomingRadioCall {
  id: string;
  trainNumber: string;
  trainName: string;
  callerName: string;
  callerRole: StaffVoiceRole;
  callerRoleLabel: string;
  locoPilotIdentity: string;
  locationLabel: string;
  direction: 'DOWN' | 'UP';
  purpose: string;
  channel: RadioChannel;
  previewText: string;
  fullText: string;
  timestamp: string;
  voiceSeed: number;
}

export interface WorldTrainState {
  id: string;
  trainNumber: string;
  name: string;
  category: TrainService['category'];
  priority: 1 | 2 | 3 | 4 | 5;
  locoId: string;
  routeId: string;
  originCode: string;
  originName: string;
  destinationCode: string;
  destinationName: string;
  scheduledArrival: string;
  scheduledDeparture: string;
  locoPilotName: string;
  locoPilotShed: string;
  guardName: string;
  voiceSeed: number;
  isVerifiedRealData: boolean;
  direction: 'DOWN' | 'UP';
  distanceKm: number;
  speedKmh: number;
  targetSpeedKmh: number;
  maxSpeedKmh: number;
  lane: TrackLane;
  lengthMeters: number;
  status:
    | 'RUNNING'
    | 'LOOP_HOLD_OVERTAKE'
    | 'CROSSING_HOLD'
    | 'STATION_HALT'
    | 'SIGNAL_WAIT'
    | 'DIVERTED';
  delayMin: number;
  nextStationCode: string;
  assignedPlatform: string;
  currentAspect: SignalAspect;
  currentSignalId?: string;
  currentRouteId?: string | null;
  currentCircuitId?: string;
  haltRemainingSec: number;
  overtakenBy?: string;
  doesStopAtStation?: boolean;
  announcedAtStation?: boolean;
  guardReadyForDeparture?: boolean;
  requestedEntryCall?: boolean;
  handledByStation?: boolean;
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
  blockedForMaintenance?: boolean;
  blockReason?: string;
}

export interface InterlockingPoint {
  id: string;
  name: string;
  beginnerLabel?: string;
  x: number;
  y: number;
  position: 'NORMAL' | 'REVERSE';
  lockedByRouteId: string | null;
  dependentTrackId: string;
  detectionVerified?: boolean;
  faulted?: boolean;
  faultReason?: string;
}

export interface InterlockingSignal {
  id: string;
  name: string;
  beginnerLabel?: string;
  locationLabel?: string;
  type: 'HOME' | 'STARTER' | 'ADV_STARTER' | 'DISTANT' | 'SHUNT';
  x: number;
  y: number;
  direction: 'RIGHT' | 'LEFT';
  aspect: SignalAspect;
  activeRouteId: string | null;
  lockedRouteId?: string | null;
  clearanceStatus?: 'AT_DANGER' | 'ROUTE_LOCKED_AWAITING_CLEARANCE' | 'CLEARED' | 'FAULTED';
  aheadCircuits?: string[];
  faulted?: boolean;
  faultReason?: string;
  callingOnActive?: boolean;
  routeIndicator?: string;
}

export interface InterlockingRoute {
  id: string;
  label: string;
  beginnerLabel?: string;
  signalId: string;
  targetAspect: SignalAspect;
  requiredPoints: Record<string, 'NORMAL' | 'REVERSE'>;
  trackCircuits: string[];
  platform?: string;
  direction: 'DOWN' | 'UP';
  isShunt?: boolean;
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
  locoId: string;
  trackCircuitId: string;
  direction: 'DOWN' | 'UP';
  speedKmh: number;
  status: 'APPROACHING' | 'HALTED' | 'CLEARED' | 'DEPARTING' | 'LOOP_OVERTAKE' | 'WAITING_SIGNAL';
  assignedPlatform: string;
  delayMin: number;
  distanceKm: number;
  priority: number;
  haltRemainingSec: number;
  guardReady?: boolean;
}

export interface DispatchAdvice {
  id: string;
  severity: 'INFO' | 'WARNING' | 'URGENT';
  title: string;
  explanation: string;
  suggestedAction?: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  category: 'CALL' | 'ARRIVAL' | 'DEPARTURE' | 'SIGNAL' | 'PLATFORM' | 'TRAIN' | 'RADIO' | 'WARNING';
  text: string;
  trainNumber?: string;
}

export interface InterlockingRoomState {
  stationCode: string;
  stationName: string;
  divisionCode: string;
  tierLevel: number;
  signallingSystem: SignallingSystemType;
  circuits: TrackCircuit[];
  points: InterlockingPoint[];
  signals: InterlockingSignal[];
  trains: StationTrafficTrain[];
  lastInterlockEvent: string;
  safetyScore: number;
  punctualityScore: number;
  trainsHandled: number;
  overtakesCompleted: number;
  crossingsManaged: number;
  safetyViolations: number;
}

export interface CareerProfile {
  callsign: string;
  smRank: string;
  xp: number;
  stationsManaged: number;
  trainsHandled: number;
  overtakesManaged: number;
  crossingsManaged: number;
  safetyViolations: number;
  completedScenarios: string[];
}
